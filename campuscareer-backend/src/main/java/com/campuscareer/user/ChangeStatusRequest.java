package com.campuscareer.user;

import jakarta.validation.constraints.NotNull;

public record ChangeStatusRequest(@NotNull UserStatus status) {
}
