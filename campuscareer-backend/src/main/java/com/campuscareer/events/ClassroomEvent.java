package com.campuscareer.events;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Our OWN copy of the message that classroom-prep-service publishes. Services do not share Java classes:
 * the JSON is the contract. "Tolerant reader": unknown fields are ignored and the type is a String, so a
 * newer producer that adds a field or a new event type cannot break this consumer.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ClassroomEvent(
        UUID eventId,
        String type,
        Instant occurredAt,
        Long classId,
        String className,
        List<Long> recipientIds,
        String title,
        String link) {
}
