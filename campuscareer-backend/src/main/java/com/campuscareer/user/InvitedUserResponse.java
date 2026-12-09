package com.campuscareer.user;

import java.time.Instant;

/**
 * Reply to "invite a user". The raw activation token appears here once and is never stored.
 * Later (Base 5) the app emails it as a link instead of returning it.
 */
public record InvitedUserResponse(UserResponse user, String activationToken, Instant activationExpiresAt) {
}
