package com.campuscareer.events;

/** The message can never be handled, however often we retry (missing id, no recipients...). Goes straight to the DLT. */
public class InvalidEventException extends RuntimeException {
    public InvalidEventException(String message) {
        super(message);
    }
}
