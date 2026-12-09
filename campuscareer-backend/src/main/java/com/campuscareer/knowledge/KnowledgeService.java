package com.campuscareer.knowledge;

import com.campuscareer.ai.AiClient;
import com.campuscareer.audit.AuditService;
import com.campuscareer.common.AiUnavailableException;
import com.campuscareer.common.NotFoundException;
import com.campuscareer.knowledge.KnowledgeDtos.CreateDocumentRequest;
import com.campuscareer.knowledge.KnowledgeDtos.DocumentResponse;
import com.campuscareer.knowledge.KnowledgeDtos.ReindexResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;

/**
 * The "indexing" half of RAG: document -> chunks -> embeddings -> stored.
 * Saving the document never depends on the AI: if embedding fails, the document is kept as "not indexed"
 * and an admin can press Reindex later.
 */
@Service
public class KnowledgeService {

    private static final Logger log = LoggerFactory.getLogger(KnowledgeService.class);
    private static final int EMBED_BATCH = 64;

    private final KnowledgeDocumentRepository documents;
    private final KnowledgeChunkRepository chunks;
    private final AiClient ai;
    private final AuditService audit;
    private final TransactionTemplate transactions;

    public KnowledgeService(KnowledgeDocumentRepository documents, KnowledgeChunkRepository chunks, AiClient ai,
                            AuditService audit, TransactionTemplate transactions) {
        this.documents = documents;
        this.chunks = chunks;
        this.ai = ai;
        this.audit = audit;
        this.transactions = transactions;
    }

    @Transactional(readOnly = true)
    public List<DocumentResponse> list() {
        return documents.findAllByOrderByCreatedAtDesc().stream().map(this::toResponse).toList();
    }

    public DocumentResponse create(Long actorId, CreateDocumentRequest request) {
        KnowledgeDocument doc = transactions.execute(status -> {
            KnowledgeDocument saved = documents.save(new KnowledgeDocument(request.title().strip(),
                    request.source() == null || request.source().isBlank() ? null : request.source().strip(),
                    request.content().strip(), actorId));
            List<String> pieces = TextChunker.chunk(saved.getContent());
            for (int i = 0; i < pieces.size(); i++) {
                chunks.save(new KnowledgeChunk(saved.getId(), i, pieces.get(i)));
            }
            if (actorId != null) {
                audit.record(actorId, "KNOWLEDGE_DOC_ADDED", "KNOWLEDGE_DOCUMENT", saved.getId(), saved.getTitle());
            }
            return saved;
        });
        try {
            embedChunks(chunks.findByDocumentIdOrderByChunkIndex(doc.getId()));
        } catch (AiUnavailableException e) {
            log.warn("Document {} saved but not indexed: {}", doc.getId(), e.getMessage());
        }
        return transactions.execute(status -> toResponse(documents.findById(doc.getId()).orElseThrow()));
    }

    @Transactional
    public void delete(Long actorId, Long id) {
        KnowledgeDocument doc = documents.findById(id).orElseThrow(() -> new NotFoundException("Document " + id + " not found"));
        chunks.deleteByDocumentId(id);
        documents.delete(doc);
        audit.record(actorId, "KNOWLEDGE_DOC_DELETED", "KNOWLEDGE_DOCUMENT", id, doc.getTitle());
    }

    /** Re-embed every chunk (for example after switching the embedding model). Throws 503 if the AI is down. */
    public ReindexResponse reindex() {
        List<KnowledgeChunk> all = chunks.findAll();
        embedChunks(all);
        return new ReindexResponse((int) documents.count(), all.size());
    }

    /** Embeds in batches of 64 and saves each batch in its own short transaction. */
    private void embedChunks(List<KnowledgeChunk> toEmbed) {
        for (int from = 0; from < toEmbed.size(); from += EMBED_BATCH) {
            List<KnowledgeChunk> batch = toEmbed.subList(from, Math.min(toEmbed.size(), from + EMBED_BATCH));
            List<float[]> vectors = ai.embed(batch.stream().map(KnowledgeChunk::getContent).toList());
            transactions.executeWithoutResult(status -> {
                for (int i = 0; i < batch.size(); i++) {
                    batch.get(i).setEmbedding(vectors.get(i));
                    chunks.save(batch.get(i));
                }
            });
        }
    }

    private DocumentResponse toResponse(KnowledgeDocument d) {
        long count = chunks.countByDocumentId(d.getId());
        boolean indexed = count > 0 && chunks.countByDocumentIdAndEmbeddingIsNull(d.getId()) == 0;
        return new DocumentResponse(d.getId(), d.getTitle(), d.getSource(), count, indexed, d.getCreatedAt());
    }
}
