package com.resolvex.tickets;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketAssignmentHistoryRepository extends JpaRepository<TicketAssignmentHistory, Long> {
    List<TicketAssignmentHistory> findByTicketIdOrderByCreatedAtAsc(Long ticketId);
}
