package com.campuscareer.knowledge;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface KnowledgeChunkRepository extends JpaRepository<KnowledgeChunk, Long> {

    List<KnowledgeChunk> findByDocumentIdOrderByChunkIndex(Long documentId);

    List<KnowledgeChunk> findByEmbeddingIsNotNull();

    List<KnowledgeChunk> findByEmbeddingIsNull();

    long countByDocumentId(Long documentId);

    long countByDocumentIdAndEmbeddingIsNull(Long documentId);

    @Modifying
    @Query("delete from KnowledgeChunk c where c.documentId = :documentId")
    void deleteByDocumentId(Long documentId);
}
