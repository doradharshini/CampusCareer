package com.campuscareer.resume;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

@Entity
@Table(name = "resumes")
public class Resume {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "original_filename", nullable = false)
    private String originalFilename;

    @Column(name = "content_type", nullable = false, length = 100)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    /** File name on disk. A random UUID, never the user's file name (which could contain "../"). */
    @Column(name = "storage_key", nullable = false, unique = true)
    private String storageKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ResumeStatus status;

    /** JSONB column. We keep the JSON text in Java and let Postgres store it as real JSON. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "parsed_json", columnDefinition = "jsonb")
    private String parsedJson;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @CreationTimestamp
    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private Instant uploadedAt;

    @Column(name = "parsed_at")
    private Instant parsedAt;

    protected Resume() {
    }

    public Resume(Long userId, String originalFilename, String contentType, long sizeBytes, String storageKey) {
        this.userId = userId;
        this.originalFilename = originalFilename;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
        this.storageKey = storageKey;
        this.status = ResumeStatus.UPLOADED;
    }

    void markParsed(String json, Instant now) {
        this.status = ResumeStatus.PARSED;
        this.parsedJson = json;
        this.errorMessage = null;
        this.parsedAt = now;
    }

    void markFailed(String message, Instant now) {
        this.status = ResumeStatus.FAILED;
        this.errorMessage = message.length() <= 500 ? message : message.substring(0, 500);
        this.parsedAt = now;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getOriginalFilename() { return originalFilename; }
    public String getContentType() { return contentType; }
    public long getSizeBytes() { return sizeBytes; }
    public String getStorageKey() { return storageKey; }
    public ResumeStatus getStatus() { return status; }
    public String getParsedJson() { return parsedJson; }
    public String getErrorMessage() { return errorMessage; }
    public Instant getUploadedAt() { return uploadedAt; }
    public Instant getParsedAt() { return parsedAt; }
}
