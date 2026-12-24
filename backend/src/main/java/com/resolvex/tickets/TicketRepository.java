package com.resolvex.tickets;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface TicketRepository extends JpaRepository<Ticket, Long>, JpaSpecificationExecutor<Ticket> {

    @Override
    @EntityGraph(attributePaths = {"category", "createdBy", "assignedTo", "team"})
    Page<Ticket> findAll(Specification<Ticket> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"category", "createdBy", "assignedTo", "team"})
    Page<Ticket> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @EntityGraph(attributePaths = {"category", "createdBy", "assignedTo", "team"})
    Page<Ticket> findByCreatedByIdOrderByCreatedAtDesc(Long createdById, Pageable pageable);

    @EntityGraph(attributePaths = {"category", "createdBy", "assignedTo", "team"})
    Optional<Ticket> findWithDetailsById(Long id);

    Optional<Ticket> findByTicketNumber(String ticketNumber);

    Optional<Ticket> findTopByTicketNumberStartingWithOrderByTicketNumberDesc(String prefix);

    boolean existsByTicketNumber(String ticketNumber);

    long countByStatus(TicketStatus status);

    long countByCreatedById(Long createdById);

    long countByCreatedByIdAndStatus(Long createdById, TicketStatus status);
}
