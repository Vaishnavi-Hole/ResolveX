package com.resolvex.kb;

import com.resolvex.auth.UserPrincipal;
import com.resolvex.common.PageResponse;
import com.resolvex.kb.KnowledgeDtos.KnowledgeArticleDto;
import com.resolvex.kb.KnowledgeDtos.UpsertArticleRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/knowledge-articles")
public class KnowledgeArticleController {

    private final KnowledgeBaseService knowledgeBaseService;

    public KnowledgeArticleController(KnowledgeBaseService knowledgeBaseService) {
        this.knowledgeBaseService = knowledgeBaseService;
    }

    @GetMapping
    public PageResponse<KnowledgeArticleDto> listArticles(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) ArticleStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return knowledgeBaseService.searchArticles(principal, q, categoryId, status, page, size);
    }

    @GetMapping("/{id}")
    public KnowledgeArticleDto getArticle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id) {
        return knowledgeBaseService.getArticle(principal, id);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('AGENT', 'ADMIN')")
    public ResponseEntity<KnowledgeArticleDto> createArticle(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpsertArticleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(knowledgeBaseService.createArticle(principal, request));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('AGENT', 'ADMIN')")
    public KnowledgeArticleDto updateArticle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpsertArticleRequest request) {
        return knowledgeBaseService.updateArticle(principal, id, request);
    }
}
