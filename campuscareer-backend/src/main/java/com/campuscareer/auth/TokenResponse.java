package com.campuscareer.auth;

/** What login returns. The client sends it back as "Authorization: Bearer <accessToken>". */
public record TokenResponse(String accessToken, String tokenType, long expiresInSeconds) {
}
