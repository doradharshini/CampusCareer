package com.campuscareer.resume;

import com.campuscareer.ai.AiDtos.ParsedResume;

import java.time.Instant;

public record ResumeResponse(Long id, String originalFilename, long sizeBytes, ResumeStatus status, ParsedResume parsed,
                             String errorMessage, Instant uploadedAt, Instant parsedAt) {

    static ResumeResponse from(Resume r, ParsedResume parsed) {
        return new ResumeResponse(r.getId(), r.getOriginalFilename(), r.getSizeBytes(), r.getStatus(), parsed,
                r.getErrorMessage(), r.getUploadedAt(), r.getParsedAt());
    }
}
