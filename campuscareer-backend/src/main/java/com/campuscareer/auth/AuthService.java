package com.campuscareer.auth;

import com.campuscareer.user.User;
import com.campuscareer.user.UserRepository;
import com.campuscareer.user.UserService;
import com.campuscareer.user.UserStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;
    /** A real hash of a throw-away password, used so a missing user takes as long as a wrong password. */
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, TokenService tokens) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokens = tokens;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional(readOnly = true)
    public TokenResponse login(LoginRequest request) {
        User user = users.findByEmail(UserService.normalise(request.email())).orElse(null);

        // Always run the slow password check, even for an unknown email. Otherwise a fast "no such user"
        // reply lets an attacker discover which emails have accounts by timing the answers.
        String hashToCheck = (user != null && user.getPasswordHash() != null) ? user.getPasswordHash() : dummyHash;
        boolean passwordMatches = passwordEncoder.matches(request.password(), hashToCheck);

        if (user == null || !passwordMatches || user.getStatus() != UserStatus.ACTIVE) {
            throw new BadCredentialsException("Invalid email or password"); // same words for every failure
        }
        return tokens.issue(user);
    }
}
