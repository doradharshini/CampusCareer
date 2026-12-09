package com.campuscareer.common;

/** The Python AI service is down, slow or returned an error. Becomes 503 so the UI can say "try again later". */
public class AiUnavailableException extends RuntimeException {
    public AiUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
