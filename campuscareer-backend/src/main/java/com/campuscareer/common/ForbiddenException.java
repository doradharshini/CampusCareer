package com.campuscareer.common;

/** Logged in, but not allowed to touch this particular thing (for example someone else's resume). Becomes 403. */
public class ForbiddenException extends RuntimeException {
    public ForbiddenException(String message) {
        super(message);
    }
}
