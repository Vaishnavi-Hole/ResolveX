package com.resolvex.tickets;

import com.resolvex.sla.SlaStatusDto;
import com.resolvex.sla.TicketPriority;
import java.time.Instant;

public record TicketSummaryDto(
        Long id,
        String ticketNumber,
        String title,
        String description,
        Long categoryId,
        String categoryName,
        TicketImpact impact,
        TicketUrgency urgency,
        TicketPriority priority,
        TicketStatus status,
        String resolutionSummary,
        Long createdById,
        String createdByName,
        Long assignedToId,
        String assignedToName,
        Long teamId,
        String teamName,
        Instant createdAt,
        Instant updatedAt,
        Instant firstResponseAt,
        Instant resolvedAt,
        Instant closedAt,
        SlaStatusDto sla) {

    public static TicketSummaryDto from(Ticket ticket) {
        return from(ticket, null);
    }

    public static TicketSummaryDto from(Ticket ticket, SlaStatusDto sla) {
        return new TicketSummaryDto(
                ticket.getId(),
                ticket.getTicketNumber(),
                ticket.getTitle(),
                ticket.getDescription(),
                ticket.getCategory().getId(),
                ticket.getCategory().getName(),
                ticket.getImpact(),
                ticket.getUrgency(),
                ticket.getPriority(),
                ticket.getStatus(),
                ticket.getResolutionSummary(),
                ticket.getCreatedBy().getId(),
                ticket.getCreatedBy().getFullName(),
                ticket.getAssignedTo() != null ? ticket.getAssignedTo().getId() : null,
                ticket.getAssignedTo() != null ? ticket.getAssignedTo().getFullName() : null,
                ticket.getTeam() != null ? ticket.getTeam().getId() : null,
                ticket.getTeam() != null ? ticket.getTeam().getName() : null,
                ticket.getCreatedAt(),
                ticket.getUpdatedAt(),
                ticket.getFirstResponseAt(),
                ticket.getResolvedAt(),
                ticket.getClosedAt(),
                sla);
    }
}
