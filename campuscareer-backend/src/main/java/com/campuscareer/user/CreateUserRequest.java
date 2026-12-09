package com.campuscareer.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** JSON the caller sends to POST /api/users. Validation runs before our code sees it. */
public record CreateUserRequest(
        @NotBlank @Email @Size(max = 255) String email,
        @NotNull UserRole role
) {
}
