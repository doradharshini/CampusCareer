package com.campuscareer.knowledge;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class KnowledgeDtos {

    private KnowledgeDtos() {
    }

    public record CreateDocumentRequest(
            @NotBlank @Size(max = 200) String title,
            @Size(max = 255) String source,
            @NotBlank @Size(min = 50, max = 200_000) String content) {}

    public record DocumentResponse(Long id, String title, String source, long chunkCount, boolean indexed, Instant createdAt) {}

    public record ReindexResponse(int documents, int chunks) {}

    public record AskRequest(@NotBlank @Size(min = 5, max = 500) String question) {}

    public record Source(int index, Long documentId, String title, Long chunkId, String snippet, double score) {}

    public record AskResponse(String answer, String mode, List<Source> sources) {}
}
