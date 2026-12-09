package com.campuscareer.common;

/** Thrown when a row the caller asked for does not exist. Becomes HTTP 404. */
public class NotFoundException extends RuntimeException {
    public NotFoundException(String message) {
        super(message);
    }
}
