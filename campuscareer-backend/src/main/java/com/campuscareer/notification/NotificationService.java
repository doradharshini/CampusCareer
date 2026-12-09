package com.campuscareer.notification;

import com.campuscareer.common.NotFoundException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class NotificationService {

    private static final PageRequest LATEST_50 = PageRequest.of(0, 50);

    private final NotificationRepository repository;

    public NotificationService(NotificationRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void notify(Long userId, String type, String message, String link) {
        repository.save(new Notification(userId, type, message, link));
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> list(Long userId, boolean unreadOnly) {
        List<Notification> rows = unreadOnly
                ? repository.findByUserIdAndReadAtIsNullOrderByCreatedAtDesc(userId, LATEST_50)
                : repository.findByUserIdOrderByCreatedAtDesc(userId, LATEST_50);
        return rows.stream().map(NotificationResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return repository.countByUserIdAndReadAtIsNull(userId);
    }

    /** Looking up by id AND owner means you can never mark someone else's notification. */
    @Transactional
    public void markRead(Long userId, Long notificationId) {
        repository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new NotFoundException("Notification " + notificationId + " not found"))
                .markRead(Instant.now());
    }

    @Transactional
    public void markAllRead(Long userId) {
        repository.markAllRead(userId, Instant.now());
    }
}
