package com.campuscareer.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/** campuscareer.ai.* in application.yml. */
@ConfigurationProperties(prefix = "campuscareer.ai")
public record AiProperties(String baseUrl, String internalToken, Duration connectTimeout, Duration readTimeout) {
}
