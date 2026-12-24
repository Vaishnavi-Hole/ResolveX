package com.resolvex.tickets;

import com.resolvex.sla.TicketPriority;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class TicketDtos {

    private TicketDtos() {
    }

    public record AssignTicketRequest(
            Long assigneeId,
            Long teamId) {
    }

    public record UpdateTicketStatusRequest(
            @NotNull(message = "Target status is required.")
            TicketStatus status,

            @Size(max = 500, message = "Status reason cannot exceed 500 characters.")
            String reason,

            @Size(max = 4000, message = "Resolution summary cannot exceed 4000 characters.")
            String resolutionSummary) {
    }

    public record UpdateTicketTriageRequest(
            TicketPriority priority,
            Long categoryId,
            TicketImpact impact,
            TicketUrgency urgency) {
    }

    public record CreateTicketRequest(
            @NotBlank(message = "Title is required.")
            @Size(min = 5, max = 180, message = "Title must be between 5 and 180 characters.")
            String title,

            @NotBlank(message = "Description is required.")
            @Size(min = 10, max = 4000, message = "Description must be between 10 and 4000 characters.")
            String description,

            @NotNull(message = "Category is required.")
            Long categoryId,

            @NotNull(message = "Impact is required.")
            TicketImpact impact,

            @NotNull(message = "Urgency is required.")
            TicketUrgency urgency) {
    }

    public record AddCommentRequest(
            @NotBlank(message = "Comment body is required.")
            @Size(min = 2, max = 3000, message = "Comment must be between 2 and 3000 characters.")
            String body,

            CommentVisibility visibility) {
    }

    public record ReopenTicketRequest(
            @NotBlank(message = "A reason is required to reopen a ticket.")
            @Size(min = 5, max = 500, message = "Reason must be between 5 and 500 characters.")
            String reason) {
    }

    public record SubmitFeedbackRequest(
            @Min(value = 1, message = "Rating must be between 1 and 5.")
            @Max(value = 5, message = "Rating must be between 1 and 5.")
            int rating,

            @Size(max = 1000, message = "Feedback comment cannot exceed 1000 characters.")
            String comment) {
    }

    public record TicketCommentDto(
            Long id,
            Long authorId,
            String authorName,
            String authorRole,
            String body,
            CommentVisibility visibility,
            Instant createdAt) {

        public static TicketCommentDto from(TicketComment comment) {
            return new TicketCommentDto(
                    comment.getId(),
                    comment.getAuthor().getId(),
                    comment.getAuthor().getFullName(),
                    comment.getAuthor().getRole().name(),
                    comment.getBody(),
                    comment.getVisibility(),
                    comment.getCreatedAt());
        }
    }

    public record TicketAttachmentDto(
            Long id,
            String originalName,
            String mimeType,
            long sizeBytes,
            Long uploadedById,
            String uploadedByName,
            Instant createdAt) {

        public static TicketAttachmentDto from(TicketAttachment attachment) {
            return new TicketAttachmentDto(
                    attachment.getId(),
                    attachment.getOriginalName(),
                    attachment.getMimeType(),
                    attachment.getSizeBytes(),
                    attachment.getUploadedBy().getId(),
                    attachment.getUploadedBy().getFullName(),
                    attachment.getCreatedAt());
        }
    }

    public record TicketStatusHistoryDto(
            Long id,
            TicketStatus oldStatus,
            TicketStatus newStatus,
            Long changedById,
            String changedByName,
            String reason,
            Instant createdAt) {

        public static TicketStatusHistoryDto from(TicketStatusHistory history) {
            return new TicketStatusHistoryDto(
                    history.getId(),
                    history.getOldStatus(),
                    history.getNewStatus(),
                    history.getChangedBy().getId(),
                    history.getChangedBy().getFullName(),
                    history.getReason(),
                    history.getCreatedAt());
        }
    }

    public record TicketAssignmentHistoryDto(
            Long id,
            Long oldAssigneeId,
            String oldAssigneeName,
            Long newAssigneeId,
            String newAssigneeName,
            Long changedById,
            String changedByName,
            Instant createdAt) {

        public static TicketAssignmentHistoryDto from(TicketAssignmentHistory history) {
            return new TicketAssignmentHistoryDto(
                    history.getId(),
                    history.getOldAssignee() != null ? history.getOldAssignee().getId() : null,
                    history.getOldAssignee() != null ? history.getOldAssignee().getFullName() : null,
                    history.getNewAssignee() != null ? history.getNewAssignee().getId() : null,
                    history.getNewAssignee() != null ? history.getNewAssignee().getFullName() : null,
                    history.getChangedBy().getId(),
                    history.getChangedBy().getFullName(),
                    history.getCreatedAt());
        }
    }

    public record TicketFeedbackDto(
            Long id,
            int rating,
            String comment,
            Instant createdAt) {

        public static TicketFeedbackDto from(TicketFeedback feedback) {
            return new TicketFeedbackDto(
                    feedback.getId(),
                    feedback.getRating(),
                    feedback.getComment(),
                    feedback.getCreatedAt());
        }
    }

    public record TicketDetailDto(
            TicketSummaryDto ticket,
            List<TicketCommentDto> comments,
            List<TicketAttachmentDto> attachments,
            List<TicketStatusHistoryDto> statusHistory,
            List<TicketAssignmentHistoryDto> assignmentHistory,
            TicketFeedbackDto feedback) {
    }

    public record TicketHistoryDto(
            Long ticketId,
            String ticketNumber,
            List<TicketStatusHistoryDto> statusHistory,
            List<TicketAssignmentHistoryDto> assignmentHistory) {
    }

    public record TicketDashboardSummaryDto(
            long openCount,
            long inProgressCount,
            long waitingForEmployeeCount,
            long resolvedCount,
            long closedCount,
            long totalCount) {
    }
}
