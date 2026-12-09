package com.campuscareer.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/** Settings under campuscareer.jwt in application.yml. */
@ConfigurationProperties("campuscareer.jwt")
public record JwtProperties(String secret, Duration accessTokenTtl) {
}
