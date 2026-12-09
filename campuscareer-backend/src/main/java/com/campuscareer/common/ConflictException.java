package com.campuscareer.common;

/** Thrown when the request clashes with existing data (for example a duplicate email). Becomes HTTP 409. */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
