package com.musickh.notification.service;

import com.musickh.notification.entity.NotificationEntity;
import com.musickh.notification.repository.NotificationRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

@Service
public class NotificationDispatchService {
    private final NotificationRepository repository;
    private final String smtpHost;

    public NotificationDispatchService(
            NotificationRepository repository,
            @Value("${SMTP_HOST:}") String smtpHost
    ) {
        this.repository = repository;
        this.smtpHost = smtpHost == null ? "" : smtpHost.trim();
    }

    @Transactional
    public Map<String, Object> dispatch(UUID userId, String title, String message, String category, boolean includeEmail) {
        NotificationEntity entity = new NotificationEntity();
        entity.setUserId(userId);
        entity.setTitle(title);
        entity.setMessage(message);
        entity.setCategory(category == null ? "system" : category);
        repository.save(entity);

        String emailStatus = !includeEmail ? "NOT_REQUESTED" : (smtpHost.isEmpty() ? "NOT_CONFIGURED" : "QUEUED");
        return Map.of(
                "notificationId", entity.getId(),
                "inAppStatus", "STORED",
                "emailStatus", emailStatus
        );
    }
}
