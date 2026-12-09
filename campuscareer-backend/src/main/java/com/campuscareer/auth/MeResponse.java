package com.campuscareer.auth;

import com.campuscareer.user.UserRole;

/** "Who am I?", read straight from the token. No database call needed. */
public record MeResponse(Long id, String email, UserRole role) {
}
