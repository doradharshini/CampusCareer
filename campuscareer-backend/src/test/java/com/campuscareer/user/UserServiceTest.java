package com.campuscareer.user;

import com.campuscareer.common.BadRequestException;
import com.campuscareer.common.ConflictException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Plain unit test: no Spring, no database. Checks the business rules only. */
@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    UserRepository users;

    @Mock
    PasswordEncoder passwordEncoder;

    @InjectMocks
    UserService service;

    @Test
    void inviteNormalisesEmailStartsInvitedAndStoresOnlyTheTokenHash() {
        when(users.existsByEmail("asha@example.com")).thenReturn(false);
        when(users.saveAndFlush(any(User.class))).thenAnswer(call -> call.getArgument(0));

        InvitedUserResponse result = service.invite(new CreateUserRequest("  Asha@Example.COM ", UserRole.ALUMNI));

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(users).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getEmail()).isEqualTo("asha@example.com");
        assertThat(saved.getValue().getStatus()).isEqualTo(UserStatus.INVITED);
        assertThat(result.activationToken()).isNotBlank();
        assertThat(saved.getValue().canActivate(Instant.now())).isTrue();
    }

    @Test
    void inviteRejectsDuplicateEmail() {
        when(users.existsByEmail("asha@example.com")).thenReturn(true);

        assertThatThrownBy(() -> service.invite(new CreateUserRequest("asha@example.com", UserRole.STUDENT)))
                .isInstanceOf(ConflictException.class);
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void activateSetsHashedPasswordAndBurnsTheToken() {
        ActivationToken token = ActivationToken.create(Duration.ofHours(1));
        User user = User.invite("asha@example.com", UserRole.STUDENT, token);
        when(users.findByActivationTokenHash(token.hash())).thenReturn(Optional.of(user));
        when(passwordEncoder.encode("a-strong-password")).thenReturn("hashed");

        service.activate(new ActivateRequest(token.raw(), "a-strong-password"));

        assertThat(user.getStatus()).isEqualTo(UserStatus.ACTIVE);
        assertThat(user.getPasswordHash()).isEqualTo("hashed");
        assertThat(user.canActivate(Instant.now())).isFalse(); // token cannot be used a second time
    }

    @Test
    void activateRejectsExpiredToken() {
        ActivationToken expired = new ActivationToken("raw", ActivationToken.hash("raw"), Instant.now().minusSeconds(60));
        when(users.findByActivationTokenHash(expired.hash()))
                .thenReturn(Optional.of(User.invite("asha@example.com", UserRole.STUDENT, expired)));

        assertThatThrownBy(() -> service.activate(new ActivateRequest("raw", "a-strong-password")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void activateRejectsUnknownToken() {
        when(users.findByActivationTokenHash(any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.activate(new ActivateRequest("nope", "a-strong-password")))
                .isInstanceOf(BadRequestException.class);
    }
}
