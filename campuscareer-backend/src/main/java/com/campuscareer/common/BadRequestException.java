package com.campuscareer.common;

/** Thrown when the caller's request cannot be accepted (for example an expired token). Becomes HTTP 400. */
public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) {
        super(message);
    }
}
