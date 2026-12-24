package com.resolvex.notifications;

import com.resolvex.auth.UserPrincipal;
import com.resolvex.common.ForbiddenOperationException;
import com.resolvex.common.PageResponse;
import com.resolvex.common.ResourceNotFoundException;
import com.resolvex.tickets.Ticket;
import com.resolvex.users.User;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public void notifyUser(User recipient, String type, String message, Ticket ticket) {
        if (recipient == null || !recipient.isActive()) {
            return;
        }
        Notification notification = new Notification();
        notification.setRecipient(recipient);
        notification.setType(type);
        notification.setMessage(message);
        notification.setRelatedTicket(ticket);
        notificationRepository.save(notification);
    }

    @Transactional
    public void notifyUsers(
            Collection<User> recipients, Long excludeUserId, String type, String message, Ticket ticket) {
        if (recipients == null || recipients.isEmpty()) {
            return;
        }
        Set<Long> seenIds = new HashSet<>();
        for (User recipient : recipients) {
            if (recipient == null || !recipient.isActive()) {
                continue;
            }
            if (excludeUserId != null && recipient.getId().equals(excludeUserId)) {
                continue;
            }
            if (seenIds.add(recipient.getId())) {
                notifyUser(recipient, type, message, ticket);
            }
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> listMyNotifications(
            UserPrincipal caller, boolean unreadOnly, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        PageRequest pageable = PageRequest.of(safePage, safeSize);

        Page<Notification> result = unreadOnly
                ? notificationRepository.findByRecipientIdAndReadAtIsNullOrderByCreatedAtDesc(
                        caller.getId(), pageable)
                : notificationRepository.findByRecipientIdOrderByCreatedAtDesc(
                        caller.getId(), pageable);

        return PageResponse.from(result, NotificationDto::from);
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(UserPrincipal caller) {
        return notificationRepository.countByRecipientIdAndReadAtIsNull(caller.getId());
    }

    @Transactional
    public NotificationDto markAsRead(UserPrincipal caller, Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));

        if (!notification.getRecipient().getId().equals(caller.getId())) {
            throw new ForbiddenOperationException(
                    "You can only modify your own notifications.");
        }

        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
            notification = notificationRepository.save(notification);
        }
        return NotificationDto.from(notification);
    }

    @Transactional
    public int markAllAsRead(UserPrincipal caller) {
        return notificationRepository.markAllReadForRecipient(caller.getId(), Instant.now());
    }
}
