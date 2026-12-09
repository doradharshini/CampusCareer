package com.campuscareer.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body of POST /api/auth/activate. Max 72: BCrypt only reads the first 72 bytes of a password. */
public record ActivateRequest(
        @NotBlank @Size(max = 100) String token,
        @NotBlank @Size(min = 10, max = 72) String password
) {
}
