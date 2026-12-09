package com.campuscareer.events;

import com.campuscareer.notification.NotificationService;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** The idempotent consumer: the same event twice must create notifications only once. */
class ClassroomEventHandlerTest {

    final ProcessedEventRepository processed = mock(ProcessedEventRepository.class);
    final NotificationService notifications = mock(NotificationService.class);
    final ClassroomEventHandler handler = new ClassroomEventHandler(processed, notifications);

    private static ClassroomEvent lesson(UUID id) {
        return new ClassroomEvent(id, "LESSON_POSTED", Instant.parse("2026-12-06T10:00:00Z"), 5L, "Database Systems",
                List.of(20L, 21L), "Unit 1", "/classroom/5");
    }

    @Test
    void newEventNotifiesEveryRecipientAndRemembersTheId() {
        UUID id = UUID.randomUUID();
        when(processed.existsById(id)).thenReturn(false);

        assertThat(handler.handle(lesson(id))).isTrue();

        verify(processed).saveAndFlush(any(ProcessedEvent.class));
        verify(notifications).notify(20L, "LESSON_POSTED", "New lesson in Database Systems: Unit 1", "/classroom/5");
        verify(notifications).notify(21L, "LESSON_POSTED", "New lesson in Database Systems: Unit 1", "/classroom/5");
    }

    @Test
    void duplicateEventIsSkipped() {
        UUID id = UUID.randomUUID();
        when(processed.existsById(id)).thenReturn(true);

        assertThat(handler.handle(lesson(id))).isFalse();

        verify(notifications, never()).notify(anyLong(), anyString(), anyString(), anyString());
        verify(processed, never()).saveAndFlush(any());
    }

    @Test
    void brokenEventIsRejectedWithoutRetry() {
        ClassroomEvent noId = new ClassroomEvent(null, "LESSON_POSTED", null, 5L, "X", List.of(1L), "t", "/");
        assertThatThrownBy(() -> handler.handle(noId)).isInstanceOf(InvalidEventException.class);
    }

    @Test
    void unknownTypeIsRememberedButNotifiesNobody() {
        UUID id = UUID.randomUUID();
        ClassroomEvent future = new ClassroomEvent(id, "CLASS_ARCHIVED", null, 5L, "X", List.of(20L), "t", "/");

        assertThat(handler.handle(future)).isTrue();
        verify(processed).saveAndFlush(any(ProcessedEvent.class));
        verify(notifications, never()).notify(anyLong(), anyString(), anyString(), anyString());
    }

    @Test
    void messagesReadNaturally() {
        ClassroomEvent graded = new ClassroomEvent(UUID.randomUUID(), "SUBMISSION_GRADED", null, 5L, "DBMS",
                List.of(20L), "ER diagram: 9/10", "/classroom/assignments/1");
        assertThat(ClassroomEventHandler.message(graded)).isEqualTo("Your work was graded: ER diagram: 9/10");
    }
}
