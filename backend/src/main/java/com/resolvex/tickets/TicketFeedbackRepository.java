package com.resolvex.tickets;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketFeedbackRepository extends JpaRepository<TicketFeedback, Long> {
    Optional<TicketFeedback> findByTicketId(Long ticketId);
}
