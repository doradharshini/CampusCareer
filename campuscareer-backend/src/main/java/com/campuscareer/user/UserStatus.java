package com.campuscareer.user;

/** Account life cycle. Must match the CHECK list on users.status in V1. */
public enum UserStatus {
    INVITED,
    ACTIVE,
    DISABLED
}
