package com.campuscareer.events;

import com.campuscareer.notification.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Turns one classroom event into notifications (the bell in the top bar).
 *
 * Everything happens in ONE database transaction: "remember the event id" + "create the notifications".
 * If anything fails, both roll back, the listener throws, and Kafka delivers the message again.
 */
@Service
public class ClassroomEventHandler {

    private static final Logger log = LoggerFactory.getLogger(ClassroomEventHandler.class);

    private final ProcessedEventRepository processed;
    private final NotificationService notifications;

    public ClassroomEventHandler(ProcessedEventRepository processed, NotificationService notifications) {
        this.processed = processed;
        this.notifications = notifications;
    }

    /** @return true if handled now, false if it was a duplicate we had already handled */
    @Transactional
    public boolean handle(ClassroomEvent event) {
        if (event.eventId() == null || event.type() == null || event.recipientIds() == null) {
            throw new InvalidEventException("Event is missing eventId, type or recipientIds");
        }
        if (processed.existsById(event.eventId())) {
            log.info("Skipping duplicate event {}", event.eventId());
            return false;
        }
        // Claim the id FIRST. If two consumers race on the same event, the second INSERT hits the
        // primary key, its transaction rolls back, and on retry it sees "already processed".
        processed.saveAndFlush(new ProcessedEvent(event.eventId(), event.type()));

        String message = message(event);
        if (message == null) {
            log.info("Ignoring event type {} (not one we notify about)", event.type());
            return true;
        }
        for (Long userId : event.recipientIds()) {
            notifications.notify(userId, event.type(), message, event.link());
        }
        return true;
    }

    /** The sentence shown in the notification list. null = a type we do not notify about (yet). */
    static String message(ClassroomEvent e) {
        String klass = e.className() == null ? "your class" : e.className();
        String title = e.title() == null ? "" : e.title();
        return switch (e.type()) {
            case "LESSON_POSTED" -> "New lesson in " + klass + ": " + title;
            case "ANNOUNCEMENT_POSTED" -> klass + ": " + shorten(title, 200);
            case "ASSIGNMENT_CREATED" -> "New assignment in " + klass + ": " + title;
            case "SUBMISSION_GRADED" -> "Your work was graded: " + title;
            case "QUIZ_PUBLISHED" -> "New quiz in " + klass + ": " + title;
            default -> null;
        };
    }

    private static String shorten(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max - 3) + "...";
    }
}
