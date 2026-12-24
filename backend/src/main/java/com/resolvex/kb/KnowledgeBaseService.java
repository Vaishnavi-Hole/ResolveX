package com.resolvex.kb;

import com.resolvex.admin.AuditService;
import com.resolvex.auth.UserPrincipal;
import com.resolvex.categories.Category;
import com.resolvex.categories.CategoryRepository;
import com.resolvex.common.BusinessRuleException;
import com.resolvex.common.ForbiddenOperationException;
import com.resolvex.common.PageResponse;
import com.resolvex.common.ResourceNotFoundException;
import com.resolvex.kb.KnowledgeDtos.KnowledgeArticleDto;
import com.resolvex.kb.KnowledgeDtos.UpsertArticleRequest;
import com.resolvex.users.User;
import com.resolvex.users.UserRepository;
import com.resolvex.users.UserRole;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class KnowledgeBaseService {

    private final KnowledgeArticleRepository articleRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public KnowledgeBaseService(
            KnowledgeArticleRepository articleRepository,
            CategoryRepository categoryRepository,
            UserRepository userRepository,
            AuditService auditService) {
        this.articleRepository = articleRepository;
        this.categoryRepository = categoryRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<KnowledgeArticleDto> searchArticles(
            UserPrincipal caller,
            String query,
            Long categoryId,
            ArticleStatus statusFilter,
            int page,
            int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        PageRequest pageable = PageRequest.of(
                safePage, safeSize, Sort.by(Sort.Direction.DESC, "updatedAt"));

        ArticleStatus effectiveStatus = caller.getRole() == UserRole.EMPLOYEE
                ? ArticleStatus.PUBLISHED
                : statusFilter;

        Specification<KnowledgeArticle> spec = (root, criteriaQuery, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (effectiveStatus != null) {
                predicates.add(cb.equal(root.get("status"), effectiveStatus));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(root.get("symptoms")), pattern),
                        cb.like(cb.lower(root.get("problem")), pattern),
                        cb.like(cb.lower(root.get("solution")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<KnowledgeArticle> result = articleRepository.findAll(spec, pageable);
        return PageResponse.from(result, KnowledgeArticleDto::from);
    }

    @Transactional(readOnly = true)
    public KnowledgeArticleDto getArticle(UserPrincipal caller, Long id) {
        KnowledgeArticle article = articleRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Knowledge article not found."));

        if (caller.getRole() == UserRole.EMPLOYEE
                && article.getStatus() != ArticleStatus.PUBLISHED) {
            throw new ForbiddenOperationException(
                    "Employees can only view published knowledge articles.");
        }
        return KnowledgeArticleDto.from(article);
    }

    @Transactional
    public KnowledgeArticleDto createArticle(UserPrincipal caller, UpsertArticleRequest request) {
        User author = userRepository.findById(caller.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Author user not found."));
        Category category = categoryRepository.findById(request.categoryId())
                .filter(Category::isActive)
                .orElseThrow(() -> new BusinessRuleException("Category does not exist or is inactive."));

        KnowledgeArticle article = new KnowledgeArticle();
        article.setTitle(request.title().trim());
        article.setSymptoms(request.symptoms().trim());
        article.setProblem(request.problem().trim());
        article.setSolution(request.solution().trim());
        article.setCategory(category);
        article.setStatus(request.status() != null ? request.status() : ArticleStatus.PUBLISHED);
        article.setCreatedBy(author);

        KnowledgeArticle saved = articleRepository.save(article);
        auditService.record(
                author,
                "KNOWLEDGE_ARTICLE",
                saved.getId(),
                "CREATED",
                "status=" + saved.getStatus());
        return KnowledgeArticleDto.from(saved);
    }

    @Transactional
    public KnowledgeArticleDto updateArticle(
            UserPrincipal caller, Long articleId, UpsertArticleRequest request) {
        User actor = userRepository.findById(caller.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Actor user not found."));
        KnowledgeArticle article = articleRepository.findWithDetailsById(articleId)
                .orElseThrow(() -> new ResourceNotFoundException("Knowledge article not found."));
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new BusinessRuleException("Category does not exist."));

        article.setTitle(request.title().trim());
        article.setSymptoms(request.symptoms().trim());
        article.setProblem(request.problem().trim());
        article.setSolution(request.solution().trim());
        article.setCategory(category);
        if (request.status() != null) {
            article.setStatus(request.status());
        }

        KnowledgeArticle saved = articleRepository.save(article);
        auditService.record(
                actor,
                "KNOWLEDGE_ARTICLE",
                saved.getId(),
                "UPDATED",
                "status=" + saved.getStatus());
        return KnowledgeArticleDto.from(saved);
    }
}
