package com.resolvex.tickets;

import com.resolvex.sla.TicketPriority;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

public final class TicketSpecifications {

    private TicketSpecifications() {
    }

    public static Specification<Ticket> filterBy(
            Long employeeOwnerId,
            Long agentUserId,
            List<Long> agentTeamIds,
            String queueMode,
            TicketStatus status,
            TicketPriority priority,
            Long categoryId,
            String searchText) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (employeeOwnerId != null) {
                predicates.add(cb.equal(root.get("createdBy").get("id"), employeeOwnerId));
            } else if (agentUserId != null) {
                Predicate assignedToMe = cb.equal(root.get("assignedTo").get("id"), agentUserId);
                Predicate createdByMe = cb.equal(root.get("createdBy").get("id"), agentUserId);
                Predicate noTeam = cb.isNull(root.get("team"));
                Predicate inPermittedTeam = (agentTeamIds != null && !agentTeamIds.isEmpty())
                        ? root.get("team").get("id").in(agentTeamIds)
                        : cb.disjunction();

                predicates.add(cb.or(assignedToMe, createdByMe, inPermittedTeam, noTeam));

                if ("mine".equalsIgnoreCase(queueMode)) {
                    predicates.add(assignedToMe);
                } else if ("unassigned".equalsIgnoreCase(queueMode)) {
                    predicates.add(cb.isNull(root.get("assignedTo")));
                } else if ("team".equalsIgnoreCase(queueMode)) {
                    predicates.add(cb.or(inPermittedTeam, noTeam));
                }
            } else {
                // Admin queue filter options
                if ("unassigned".equalsIgnoreCase(queueMode)) {
                    predicates.add(cb.isNull(root.get("assignedTo")));
                }
            }

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (priority != null) {
                predicates.add(cb.equal(root.get("priority"), priority));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (searchText != null && !searchText.isBlank()) {
                String pattern = "%" + searchText.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("ticketNumber")), pattern),
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(root.get("description")), pattern)));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}
