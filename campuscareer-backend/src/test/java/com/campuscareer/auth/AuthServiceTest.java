package com.campuscareer.auth;

import com.campuscareer.user.ActivationToken;
import com.campuscareer.user.User;
import com.campuscareer.user.UserRepository;
import com.campuscareer.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Duration;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/** Uses a real BCrypt encoder (cheap setting) so password checking is genuinely tested. */
@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    UserRepository users;

    @Mock
    TokenService tokens;

    PasswordEncoder encoder = new BCryptPasswordEncoder(4);
    AuthService service;

    @BeforeEach
    void setUp() {
        service = new AuthService(users, encoder, tokens);
    }

    private User activeUser() {
        User user = User.invite("asha@example.com", UserRole.STUDENT, ActivationToken.create(Duration.ofHours(1)));
        user.activate(encoder.encode("correct-password"));
        return user;
    }

    @Test
    void correctPasswordIssuesToken() {
        User user = activeUser();
        TokenResponse expected = new TokenResponse("jwt", "Bearer", 900);
        when(users.findByEmail("asha@example.com")).thenReturn(Optional.of(user));
        when(tokens.issue(user)).thenReturn(expected);

        assertThat(service.login(new LoginRequest("  Asha@Example.com", "correct-password"))).isSameAs(expected);
    }

    @Test
    void wrongPasswordIsRejected() {
        when(users.findByEmail("asha@example.com")).thenReturn(Optional.of(activeUser()));

        assertThatThrownBy(() -> service.login(new LoginRequest("asha@example.com", "wrong-password")))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessage("Invalid email or password");
    }

    @Test
    void unknownEmailGivesTheSameError() {
        when(users.findByEmail("ghost@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.login(new LoginRequest("ghost@example.com", "whatever-123")))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessage("Invalid email or password");
    }

    @Test
    void invitedUserWhoNeverActivatedCannotLogIn() {
        User invited = User.invite("asha@example.com", UserRole.STUDENT, ActivationToken.create(Duration.ofHours(1)));
        when(users.findByEmail("asha@example.com")).thenReturn(Optional.of(invited));

        assertThatThrownBy(() -> service.login(new LoginRequest("asha@example.com", "anything-1234")))
                .isInstanceOf(BadCredentialsException.class);
    }
}
