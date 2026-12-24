package com.resolvex.tickets;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketCommentRepository extends JpaRepository<TicketComment, Long> {
    List<TicketComment> findByTicketIdOrderByCreatedAtAsc(Long ticketId);
    List<TicketComment> findByTicketIdAndVisibilityOrderByCreatedAtAsc(
            Long ticketId, CommentVisibility visibility);
}
