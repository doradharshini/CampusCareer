package com.campuscareer.ai;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AiCallLogRepository extends JpaRepository<AiCallLog, Long> {

    long countBySuccessFalse();

    @Query("select coalesce(avg(l.latencyMs), 0) from AiCallLog l")
    double averageLatencyMs();
}
