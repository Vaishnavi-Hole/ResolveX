package com.resolvex.notifications;

import java.time.Instant;

public record NotificationDto(
        Long id,
        String type,
        String message,
        Long relatedTicketId,
        String relatedTicketNumber,
        boolean read,
        Instant readAt,
        Instant createdAt) {

    public static NotificationDto from(Notification notification) {
        return new NotificationDto(
                notification.getId(),
                notification.getType(),
                notification.getMessage(),
                notification.getRelatedTicket() != null ? notification.getRelatedTicket().getId() : null,
                notification.getRelatedTicket() != null
                        ? notification.getRelatedTicket().getTicketNumber()
                        : null,
                notification.getReadAt() != null,
                notification.getReadAt(),
                notification.getCreatedAt());
    }
}
