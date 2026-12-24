package com.resolvex.ai;

import com.resolvex.ai.AiDtos.AiStatusDto;
import com.resolvex.ai.AiDtos.ClassificationSuggestionDto;
import com.resolvex.ai.AiDtos.KbRecommendationDto;
import com.resolvex.ai.AiDtos.RagAskRequest;
import com.resolvex.ai.AiDtos.RagAskResponse;
import com.resolvex.ai.AiDtos.RagCitationDto;
import com.resolvex.ai.AiDtos.SimilarTicketDto;
import com.resolvex.ai.AiDtos.TicketAssistRequest;
import com.resolvex.ai.AiDtos.TicketAssistResponse;
import com.resolvex.auth.UserPrincipal;
import com.resolvex.categories.Category;
import com.resolvex.categories.CategoryRepository;
import com.resolvex.kb.ArticleStatus;
import com.resolvex.kb.KnowledgeArticle;
import com.resolvex.kb.KnowledgeArticleRepository;
import com.resolvex.sla.TicketPriority;
import com.resolvex.tickets.Ticket;
import com.resolvex.tickets.TicketAuthorizationHelper;
import com.resolvex.tickets.TicketRepository;
import com.resolvex.tickets.TicketSpecifications;
import com.resolvex.users.UserRole;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Provides optional, human-reviewed classification suggestions, similar-ticket lookup,
 * KB article recommendations, and source-grounded RAG troubleshooting strictly scoped
 * to caller-authorized records.
 */
@Service
public class AiAssistanceService {

    private static final double MIN_MATCH_SCORE = 0.08;

    private final CategoryRepository categoryRepository;
    private final KnowledgeArticleRepository articleRepository;
    private final TicketRepository ticketRepository;
    private final TicketAuthorizationHelper ticketAuthorizationHelper;
    private final TextSimilarityEngine similarityEngine;
    private final AiProviderGateway aiProviderGateway;

    public AiAssistanceService(
            CategoryRepository categoryRepository,
            KnowledgeArticleRepository articleRepository,
            TicketRepository ticketRepository,
            TicketAuthorizationHelper ticketAuthorizationHelper,
            TextSimilarityEngine similarityEngine,
            AiProviderGateway aiProviderGateway) {
        this.categoryRepository = categoryRepository;
        this.articleRepository = articleRepository;
        this.ticketRepository = ticketRepository;
        this.ticketAuthorizationHelper = ticketAuthorizationHelper;
        this.similarityEngine = similarityEngine;
        this.aiProviderGateway = aiProviderGateway;
    }

    public AiStatusDto getStatus() {
        boolean configured = aiProviderGateway.isConfigured();
        return new AiStatusDto(
                configured,
                configured ? "LLM_AND_LOCAL_RETRIEVAL" : "LOCAL_RETRIEVAL_ONLY",
                "All AI outputs are advisory suggestions grounded in authorized ResolveX data and require human review.");
    }

    @Transactional(readOnly = true)
    public TicketAssistResponse assistTicketDraft(UserPrincipal caller, TicketAssistRequest request) {
        String combined = request.title() + " " + (request.description() != null ? request.description() : "");
        ClassificationSuggestionDto classification = classifyLocally(combined);
        List<KbRecommendationDto> articles = recommendArticles(combined, 3);
        List<SimilarTicketDto> similar = findSimilarTickets(caller, combined, null, 3);
        return new TicketAssistResponse(classification, articles, similar);
    }

    @Transactional(readOnly = true)
    public List<SimilarTicketDto> findSimilarToExistingTicket(UserPrincipal caller, Long ticketId) {
        Ticket ticket = ticketAuthorizationHelper.loadAuthorizedForRead(caller, ticketId);
        String queryText = ticket.getTitle() + " " + ticket.getDescription();
        return findSimilarTickets(caller, queryText, ticket.getId(), 5);
    }

    @Transactional(readOnly = true)
    public RagAskResponse askAssistant(UserPrincipal caller, RagAskRequest request) {
        StringBuilder queryBuilder = new StringBuilder(request.question().trim());
        if (request.ticketId() != null) {
            Ticket ticket = ticketAuthorizationHelper.loadAuthorizedForRead(caller, request.ticketId());
            queryBuilder.append(' ').append(ticket.getTitle()).append(' ').append(ticket.getDescription());
        }
        String queryText = queryBuilder.toString();

        List<RagCitationDto> citations = gatherGroundedCitations(caller, queryText);
        if (citations.isEmpty()) {
            return new RagAskResponse(
                    false,
                    "Insufficient evidence in approved Knowledge Base articles or tickets you are authorized to access. Please consult a support team member or submit a new ticket with error logs.",
                    List.of(),
                    aiProviderGateway.isConfigured() ? "LLM_WITH_RETRIEVAL" : "LOCAL_RETRIEVAL",
                    "No matching authorized sources met the relevance threshold.");
        }

        if (aiProviderGateway.isConfigured()) {
            String systemPrompt = "You are ResolveX IT Troubleshooting Assistant. Answer strictly using ONLY the provided context snippets. Cite source labels (e.g. KB #1 or RX-2026-000001). If the context is insufficient, state that clearly.";
            StringBuilder prompt = new StringBuilder("Question: ").append(request.question()).append("\n\nSources:\n");
            for (RagCitationDto c : citations) {
                prompt.append("- [").append(c.label()).append("] ").append(c.snippet()).append("\n");
            }
            Optional<String> llmAnswer = aiProviderGateway.generateGroundedAnswer(systemPrompt, prompt.toString());
            if (llmAnswer.isPresent()) {
                return new RagAskResponse(
                        true,
                        llmAnswer.get(),
                        citations,
                        "LLM_WITH_RETRIEVAL",
                        "Response synthesized from authorized ResolveX sources. Verify before applying.");
            }
        }

        StringBuilder localSummary = new StringBuilder("Grounded guidance from authorized ResolveX sources:\n");
        for (int i = 0; i < citations.size(); i++) {
            RagCitationDto c = citations.get(i);
            localSummary.append(i + 1).append(". [").append(c.label()).append("] ")
                    .append(c.snippet()).append("\n");
        }

        return new RagAskResponse(
                true,
                localSummary.toString().trim(),
                citations,
                "LOCAL_RETRIEVAL",
                aiProviderGateway.isConfigured()
                        ? "External AI provider unavailable; showing local source-grounded retrieval."
                        : "AI_PROVIDER_API_KEY not configured; showing local source-grounded retrieval.");
    }

    private ClassificationSuggestionDto classifyLocally(String text) {
        String lower = text.toLowerCase(Locale.ROOT);
        List<Category> activeCategories = categoryRepository.findByActiveTrueOrderByNameAsc();

        Category bestCategory = null;
        double bestScore = 0.0;
        for (Category cat : activeCategories) {
            String catText = cat.getName() + " " + (cat.getDescription() != null ? cat.getDescription() : "");
            double score = similarityEngine.cosineSimilarity(text, catText);
            if (lower.contains("vpn") && cat.getName().toLowerCase(Locale.ROOT).contains("vpn")) {
                score += 0.35;
            } else if ((lower.contains("mfa") || lower.contains("sso") || lower.contains("password") || lower.contains("login"))
                    && cat.getName().toLowerCase(Locale.ROOT).contains("account")) {
                score += 0.35;
            } else if ((lower.contains("wifi") || lower.contains("wi-fi") || lower.contains("network") || lower.contains("dns"))
                    && cat.getName().toLowerCase(Locale.ROOT).contains("network")) {
                score += 0.35;
            } else if ((lower.contains("laptop") || lower.contains("monitor") || lower.contains("dock") || lower.contains("keyboard"))
                    && cat.getName().toLowerCase(Locale.ROOT).contains("hardware")) {
                score += 0.35;
            } else if ((lower.contains("license") || lower.contains("intellij") || lower.contains("software") || lower.contains("crash"))
                    && cat.getName().toLowerCase(Locale.ROOT).contains("software")) {
                score += 0.35;
            }

            if (score > bestScore) {
                bestScore = score;
                bestCategory = cat;
            }
        }

        if (bestCategory == null && !activeCategories.isEmpty()) {
            bestCategory = activeCategories.get(0);
        }

        TicketPriority suggestedPriority = TicketPriority.MEDIUM;
        String priorityReason = "Standard work degradation keywords";
        if (containsAny(lower, "outage", "down", "locked out", "cannot sign in", "mfa", "production", "urgent", "blocked")) {
            suggestedPriority = TicketPriority.HIGH;
            priorityReason = "High-urgency access or blocking keywords detected";
            if (containsAny(lower, "outage", "critical", "company-wide", "locked out")) {
                suggestedPriority = TicketPriority.CRITICAL;
                priorityReason = "Critical blocking/outage keywords detected";
            }
        } else if (containsAny(lower, "request", "license", "new", "minor", "question")) {
            suggestedPriority = TicketPriority.LOW;
            priorityReason = "Standard request or minor non-blocking keywords detected";
        }

        double confidence = Math.min(0.95, Math.max(0.35, Math.round((0.45 + bestScore) * 100.0) / 100.0));
        String explanation = bestCategory != null
                ? "Matched category '" + bestCategory.getName() + "' and " + priorityReason.toLowerCase(Locale.ROOT) + "."
                : priorityReason + ".";

        return new ClassificationSuggestionDto(
                bestCategory != null ? bestCategory.getId() : null,
                bestCategory != null ? bestCategory.getName() : null,
                suggestedPriority,
                confidence,
                explanation,
                true,
                "LOCAL_HEURISTIC");
    }

    private List<KbRecommendationDto> recommendArticles(String queryText, int limit) {
        List<KnowledgeArticle> published = articleRepository.findByStatusOrderByUpdatedAtDesc(
                ArticleStatus.PUBLISHED);
        List<KbRecommendationDto> matches = new ArrayList<>();
        for (KnowledgeArticle article : published) {
            String corpus = article.getTitle() + " " + article.getSymptoms() + " " + article.getProblem() + " " + article.getSolution();
            double score = similarityEngine.cosineSimilarity(queryText, corpus);
            if (score >= MIN_MATCH_SCORE) {
                matches.add(new KbRecommendationDto(
                        article.getId(),
                        article.getTitle(),
                        article.getCategory().getName(),
                        truncate(article.getSolution(), 180),
                        score));
            }
        }
        return matches.stream()
                .sorted(Comparator.comparingDouble(KbRecommendationDto::score).reversed())
                .limit(limit)
                .toList();
    }

    private List<SimilarTicketDto> findSimilarTickets(
            UserPrincipal caller, String queryText, Long excludeTicketId, int limit) {
        List<Ticket> accessible = loadAccessibleTickets(caller);
        List<SimilarTicketDto> matches = new ArrayList<>();
        for (Ticket ticket : accessible) {
            if (excludeTicketId != null && ticket.getId().equals(excludeTicketId)) {
                continue;
            }
            String corpus = ticket.getTitle() + " " + ticket.getDescription()
                    + (ticket.getResolutionSummary() != null ? " " + ticket.getResolutionSummary() : "");
            double score = similarityEngine.cosineSimilarity(queryText, corpus);
            if (score >= MIN_MATCH_SCORE) {
                matches.add(new SimilarTicketDto(
                        ticket.getId(),
                        ticket.getTicketNumber(),
                        ticket.getTitle(),
                        ticket.getStatus(),
                        ticket.getPriority(),
                        score));
            }
        }
        return matches.stream()
                .sorted(Comparator.comparingDouble(SimilarTicketDto::score).reversed())
                .limit(limit)
                .toList();
    }

    private List<RagCitationDto> gatherGroundedCitations(UserPrincipal caller, String queryText) {
        List<RagCitationDto> citations = new ArrayList<>();

        for (KnowledgeArticle article : articleRepository.findByStatusOrderByUpdatedAtDesc(ArticleStatus.PUBLISHED)) {
            String corpus = article.getTitle() + " " + article.getSymptoms() + " " + article.getProblem() + " " + article.getSolution();
            double score = similarityEngine.cosineSimilarity(queryText, corpus);
            if (score >= MIN_MATCH_SCORE) {
                citations.add(new RagCitationDto(
                        "KB_ARTICLE",
                        article.getId(),
                        "KB #" + article.getId() + ": " + article.getTitle(),
                        truncate(article.getSolution(), 260),
                        score));
            }
        }

        for (Ticket ticket : loadAccessibleTickets(caller)) {
            // Never retrieve internal notes; only public ticket summary & documented resolution summary
            String corpus = ticket.getTitle() + " " + ticket.getDescription()
                    + (ticket.getResolutionSummary() != null ? " " + ticket.getResolutionSummary() : "");
            double score = similarityEngine.cosineSimilarity(queryText, corpus);
            if (score >= MIN_MATCH_SCORE) {
                String snippet = ticket.getResolutionSummary() != null && !ticket.getResolutionSummary().isBlank()
                        ? "Resolution: " + truncate(ticket.getResolutionSummary(), 240)
                        : truncate(ticket.getDescription(), 220);
                citations.add(new RagCitationDto(
                        "TICKET",
                        ticket.getId(),
                        ticket.getTicketNumber() + " (" + ticket.getStatus() + ")",
                        snippet,
                        score));
            }
        }

        return citations.stream()
                .sorted(Comparator.comparingDouble(RagCitationDto::score).reversed())
                .limit(4)
                .toList();
    }

    private List<Ticket> loadAccessibleTickets(UserPrincipal caller) {
        Long employeeOwnerId = caller.getRole() == UserRole.EMPLOYEE ? caller.getId() : null;
        Long agentUserId = caller.getRole() == UserRole.AGENT ? caller.getId() : null;
        List<Long> agentTeamIds = agentUserId != null
                ? ticketAuthorizationHelper.getPermittedTeamIds(agentUserId)
                : null;

        Specification<Ticket> spec = TicketSpecifications.filterBy(
                employeeOwnerId, agentUserId, agentTeamIds, null, null, null, null, null);
        return ticketRepository.findAll(
                spec, PageRequest.of(0, 50, Sort.by(Sort.Direction.DESC, "updatedAt"))).getContent();
    }

    private boolean containsAny(String text, String... keywords) {
        for (String kw : keywords) {
            if (text.contains(kw)) {
                return true;
            }
        }
        return false;
    }

    private String truncate(String value, int maxLen) {
        if (value == null) return "";
        String trimmed = value.trim().replaceAll("\\s+", " ");
        return trimmed.length() <= maxLen ? trimmed : trimmed.substring(0, maxLen) + "...";
    }
}
