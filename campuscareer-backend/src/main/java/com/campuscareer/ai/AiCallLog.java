package com.campuscareer.ai;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "ai_call_log")
public class AiCallLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Column(nullable = false, length = 40)
    private String feature;

    @Column(length = 20)
    private String mode;

    @Column(nullable = false)
    private boolean success;

    @Column(name = "latency_ms", nullable = false)
    private int latencyMs;

    @Column(length = 500)
    private String error;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected AiCallLog() {
    }

    public AiCallLog(Long userId, String feature, String mode, boolean success, int latencyMs, String error) {
        this.userId = userId;
        this.feature = feature;
        this.mode = mode;
        this.success = success;
        this.latencyMs = latencyMs;
        this.error = error == null || error.length() <= 500 ? error : error.substring(0, 500);
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getFeature() { return feature; }
    public String getMode() { return mode; }
    public boolean isSuccess() { return success; }
    public int getLatencyMs() { return latencyMs; }
    public String getError() { return error; }
    public Instant getCreatedAt() { return createdAt; }
}
