package com.resolvex.kb;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface KnowledgeArticleRepository
        extends JpaRepository<KnowledgeArticle, Long>, JpaSpecificationExecutor<KnowledgeArticle> {

    @Override
    @EntityGraph(attributePaths = {"category", "createdBy"})
    Page<KnowledgeArticle> findAll(Specification<KnowledgeArticle> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"category", "createdBy"})
    Optional<KnowledgeArticle> findWithDetailsById(Long id);

    List<KnowledgeArticle> findByStatusOrderByUpdatedAtDesc(ArticleStatus status);
}
