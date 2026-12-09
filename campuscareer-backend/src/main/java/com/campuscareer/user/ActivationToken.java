package com.campuscareer.user;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

/**
 * A one-time "prove you own this email" token.
 * raw  = what we hand to the user (shown once, never stored).
 * hash = what we store in the database (SHA-256 of raw).
 */
public record ActivationToken(String raw, String hash, Instant expiresAt) {

    private static final SecureRandom RANDOM = new SecureRandom();

    public static ActivationToken create(Duration validFor) {
        byte[] bytes = new byte[32];                       // 256 random bits: impossible to guess
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        return new ActivationToken(raw, hash(raw), Instant.now().plus(validFor));
    }

    public static String hash(String raw) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);       // 64 hex characters
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is always available in Java", e);
        }
    }
}
