package com.campuscareer.user;

import java.time.Instant;

/** JSON we send back. No passwordHash here: the entity never leaves the server. */
public record UserResponse(Long id, String email, UserRole role, UserStatus status, Instant createdAt) {

    static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getRole(), user.getStatus(), user.getCreatedAt());
    }
}
