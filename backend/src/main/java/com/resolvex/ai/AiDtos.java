package com.resolvex.ai;

import com.resolvex.sla.TicketPriority;
import com.resolvex.tickets.TicketStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class AiDtos {

    private AiDtos() {
    }

    public record AiStatusDto(
            boolean externalLlmConfigured,
            String mode,
            String disclaimer) {
    }

    public record TicketAssistRequest(
            @NotBlank(message = "Provide a draft title or summary.")
            @Size(min = 3, max = 180, message = "Title must be between 3 and 180 characters.")
            String title,

            @Size(max = 4000, message = "Description cannot exceed 4000 characters.")
            String description) {
    }

    public record ClassificationSuggestionDto(
            Long suggestedCategoryId,
            String suggestedCategoryName,
            TicketPriority suggestedPriority,
            double confidence,
            String explanation,
            boolean requiresHumanReview,
            String providerMode) {
    }

    public record KbRecommendationDto(
            Long id,
            String title,
            String categoryName,
            String snippet,
            double score) {
    }

    public record SimilarTicketDto(
            Long id,
            String ticketNumber,
            String title,
            TicketStatus status,
            TicketPriority priority,
            double score) {
    }

    public record TicketAssistResponse(
            ClassificationSuggestionDto classification,
            List<KbRecommendationDto> recommendedArticles,
            List<SimilarTicketDto> similarTickets) {
    }

    public record RagAskRequest(
            @NotBlank(message = "Enter a troubleshooting question.")
            @Size(min = 3, max = 1000, message = "Question must be between 3 and 1000 characters.")
            String question,

            Long ticketId) {
    }

    public record RagCitationDto(
            String sourceType,
            Long sourceId,
            String label,
            String snippet,
            double score) {
    }

    public record RagAskResponse(
            boolean grounded,
            String answer,
            List<RagCitationDto> citations,
            String providerMode,
            String notice) {
    }
}
