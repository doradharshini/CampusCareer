package com.campuscareer.auth;

import com.campuscareer.user.ActivationToken;
import com.campuscareer.user.User;
import com.campuscareer.user.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;

import javax.crypto.SecretKey;
import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Builds the real signing and checking beans by hand: a token we sign must be accepted by our own decoder. */
class TokenServiceTest {

    private static final String SECRET = "unit-test-secret-at-least-32-bytes-long!!";
    private final SecurityConfig config = new SecurityConfig();

    private TokenService tokenServiceWith(String secret, Duration ttl) {
        JwtProperties props = new JwtProperties(secret, ttl);
        SecretKey key = config.jwtSigningKey(props);
        return new TokenService(config.jwtEncoder(key), props);
    }

    private JwtDecoder decoderWith(String secret) {
        return config.jwtDecoder(config.jwtSigningKey(new JwtProperties(secret, Duration.ofMinutes(15))));
    }

    private User user() {
        return User.invite("asha@example.com", UserRole.ALUMNI, ActivationToken.create(Duration.ofHours(1)));
    }

    @Test
    void tokenRoundTripsWithRoleAndEmail() {
        TokenResponse response = tokenServiceWith(SECRET, Duration.ofMinutes(15)).issue(user());

        Jwt jwt = decoderWith(SECRET).decode(response.accessToken());

        assertThat(jwt.getClaimAsString("role")).isEqualTo("ALUMNI");
        assertThat(jwt.getClaimAsString("email")).isEqualTo("asha@example.com");
        assertThat(jwt.getIssuer().toString()).isEqualTo(SecurityConfig.ISSUER);
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.expiresInSeconds()).isEqualTo(900);
    }

    @Test
    void tokenSignedWithAnotherSecretIsRejected() {
        String forged = tokenServiceWith("some-other-secret-that-is-also-32-bytes!!", Duration.ofMinutes(15)).issue(user()).accessToken();

        assertThatThrownBy(() -> decoderWith(SECRET).decode(forged)).isInstanceOf(JwtException.class);
    }

    @Test
    void expiredTokenIsRejected() {
        // A token cannot be created already expired, so build one issued 10 minutes ago that ended 5 minutes ago.
        JwtEncoder encoder = config.jwtEncoder(config.jwtSigningKey(new JwtProperties(SECRET, Duration.ofMinutes(15))));
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(SecurityConfig.ISSUER).subject("1")
                .issuedAt(now.minus(Duration.ofMinutes(10))).expiresAt(now.minus(Duration.ofMinutes(5)))
                .claim("role", "STUDENT").build();
        String expired = encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();

        assertThatThrownBy(() -> decoderWith(SECRET).decode(expired)).isInstanceOf(JwtException.class);
    }

    @Test
    void shortSecretStopsTheApp() {
        assertThatThrownBy(() -> config.jwtSigningKey(new JwtProperties("too-short", Duration.ofMinutes(15))))
                .isInstanceOf(IllegalStateException.class);
    }
}
