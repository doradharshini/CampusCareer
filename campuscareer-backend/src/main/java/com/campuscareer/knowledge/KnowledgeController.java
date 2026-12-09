package com.campuscareer.knowledge;

import com.campuscareer.common.Caller;
import com.campuscareer.knowledge.KnowledgeDtos.AskRequest;
import com.campuscareer.knowledge.KnowledgeDtos.AskResponse;
import com.campuscareer.knowledge.KnowledgeDtos.CreateDocumentRequest;
import com.campuscareer.knowledge.KnowledgeDtos.DocumentResponse;
import com.campuscareer.knowledge.KnowledgeDtos.ReindexResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class KnowledgeController {

    private final KnowledgeService knowledge;
    private final QaService qa;

    public KnowledgeController(KnowledgeService knowledge, QaService qa) {
        this.knowledge = knowledge;
        this.qa = qa;
    }

    /** Any logged-in user can ask. */
    @PostMapping("/api/qa/ask")
    public AskResponse ask(@Valid @RequestBody AskRequest request) {
        return qa.ask(request.question());
    }

    @GetMapping("/api/knowledge/documents")
    @PreAuthorize("hasRole('ADMIN')")
    public List<DocumentResponse> list() {
        return knowledge.list();
    }

    @PostMapping("/api/knowledge/documents")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<DocumentResponse> create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateDocumentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(knowledge.create(Caller.from(jwt).id(), request));
    }

    @DeleteMapping("/api/knowledge/documents/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        knowledge.delete(Caller.from(jwt).id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/knowledge/reindex")
    @PreAuthorize("hasRole('ADMIN')")
    public ReindexResponse reindex() {
        return knowledge.reindex();
    }
}
