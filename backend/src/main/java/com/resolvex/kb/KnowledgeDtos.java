package com.resolvex.kb;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class KnowledgeDtos {

    private KnowledgeDtos() {
    }

    public record KnowledgeArticleDto(
            Long id,
            String title,
            String symptoms,
            String problem,
            String solution,
            Long categoryId,
            String categoryName,
            ArticleStatus status,
            Long createdById,
            String createdByName,
            Instant updatedAt) {

        public static KnowledgeArticleDto from(KnowledgeArticle article) {
            return new KnowledgeArticleDto(
                    article.getId(),
                    article.getTitle(),
                    article.getSymptoms(),
                    article.getProblem(),
                    article.getSolution(),
                    article.getCategory().getId(),
                    article.getCategory().getName(),
                    article.getStatus(),
                    article.getCreatedBy().getId(),
                    article.getCreatedBy().getFullName(),
                    article.getUpdatedAt());
        }
    }

    public record UpsertArticleRequest(
            @NotBlank(message = "Article title is required.")
            @Size(min = 5, max = 200, message = "Title must be between 5 and 200 characters.")
            String title,

            @NotBlank(message = "Symptoms are required.")
            @Size(min = 10, max = 4000, message = "Symptoms must be between 10 and 4000 characters.")
            String symptoms,

            @NotBlank(message = "Problem summary is required.")
            @Size(min = 10, max = 4000, message = "Problem summary must be between 10 and 4000 characters.")
            String problem,

            @NotBlank(message = "Solution steps are required.")
            @Size(min = 10, max = 6000, message = "Solution must be between 10 and 6000 characters.")
            String solution,

            @NotNull(message = "Category is required.")
            Long categoryId,

            ArticleStatus status) {
    }
}
