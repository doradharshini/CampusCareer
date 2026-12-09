package com.campuscareer.user;

import com.campuscareer.common.BadRequestException;
import com.campuscareer.common.ConflictException;
import com.campuscareer.common.NotFoundException;
import com.campuscareer.common.PageResponse;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Locale;

/** Business rules for users. The controller only handles HTTP; the rules live here. */
@Service
public class UserService {

    private static final Duration ACTIVATION_VALID_FOR = Duration.ofHours(72);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public InvitedUserResponse invite(CreateUserRequest request) {
        String email = normalise(request.email()); // "Asha@X.com " and "asha@x.com" are the same person
        if (users.existsByEmail(email)) {
            throw new ConflictException("A user with this email already exists");
        }
        ActivationToken token = ActivationToken.create(ACTIVATION_VALID_FOR);
        try {
            User saved = users.saveAndFlush(User.invite(email, request.role(), token));
            return new InvitedUserResponse(UserResponse.from(saved), token.raw(), token.expiresAt());
        } catch (DataIntegrityViolationException e) {
            // Two requests at the same moment can both pass the check above;
            // the UNIQUE rule in the database is the real guard.
            throw new ConflictException("A user with this email already exists");
        }
    }

    /** The invited user sets a password with the one-time token. Wrong, used or expired: same message. */
    @Transactional
    public void activate(ActivateRequest request) {
        User user = users.findByActivationTokenHash(ActivationToken.hash(request.token()))
                .filter(candidate -> candidate.canActivate(Instant.now()))
                .orElseThrow(() -> new BadRequestException("Activation link is invalid or has expired"));
        user.activate(passwordEncoder.encode(request.password())); // saved when the transaction commits
    }

    /** New one-time link for a user who has not activated yet. */
    @Transactional
    public InvitedUserResponse reinvite(Long id) {
        User user = users.findById(id).orElseThrow(() -> new NotFoundException("User " + id + " not found"));
        if (user.getStatus() != UserStatus.INVITED) {
            throw new ConflictException("Only invited users can get a new activation link");
        }
        ActivationToken token = ActivationToken.create(ACTIVATION_VALID_FOR);
        user.reissueActivation(token);
        return new InvitedUserResponse(UserResponse.from(user), token.raw(), token.expiresAt());
    }

    /** Enable or disable an account. An admin cannot disable themselves (no locking yourself out). */
    @Transactional
    public UserResponse changeStatus(Long actorId, Long id, UserStatus status) {
        if (actorId.equals(id) && status == UserStatus.DISABLED) {
            throw new BadRequestException("You cannot disable your own account");
        }
        User user = users.findById(id).orElseThrow(() -> new NotFoundException("User " + id + " not found"));
        try {
            user.changeStatus(status);
        } catch (IllegalArgumentException | IllegalStateException e) {
            throw new BadRequestException(e.getMessage());
        }
        return UserResponse.from(user);
    }

    @Transactional(readOnly = true)
    public UserResponse get(Long id) {
        return users.findById(id)
                .map(UserResponse::from)
                .orElseThrow(() -> new NotFoundException("User " + id + " not found"));
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> list(UserRole role, Pageable pageable) {
        Page<User> page = (role == null) ? users.findAll(pageable) : users.findByRole(role, pageable);
        return PageResponse.of(page, UserResponse::from);
    }

    public static String normalise(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
