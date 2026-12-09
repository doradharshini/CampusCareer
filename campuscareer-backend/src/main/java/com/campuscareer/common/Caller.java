package com.campuscareer.common;

import com.campuscareer.user.UserRole;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * Who is calling this request, read from the verified JWT.
 * Controllers turn the token into a Caller and pass it to services, so services never touch HTTP or tokens.
 */
public record Caller(Long id, UserRole role) {

    public static Caller from(Jwt jwt) {
        return new Caller(Long.valueOf(jwt.getSubject()), UserRole.valueOf(jwt.getClaimAsString("role")));
    }

    public boolean isAdmin() {
        return role == UserRole.ADMIN;
    }
}
