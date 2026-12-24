package com.resolvex.tickets;

import com.resolvex.sla.TicketPriority;

/**
 * Derives an initial ITIL-aligned ticket priority from impact and urgency.
 */
public final class PriorityMatrix {

    private PriorityMatrix() {
    }

    public static TicketPriority calculate(TicketImpact impact, TicketUrgency urgency) {
        int score = rank(impact.name()) + rank(urgency.name());
        if (impact == TicketImpact.CRITICAL && urgency == TicketUrgency.CRITICAL) {
            return TicketPriority.CRITICAL;
        }
        if (score >= 7) {
            return TicketPriority.CRITICAL;
        }
        if (score >= 5) {
            return TicketPriority.HIGH;
        }
        if (score >= 3) {
            return TicketPriority.MEDIUM;
        }
        return TicketPriority.LOW;
    }

    private static int rank(String level) {
        return switch (level) {
            case "CRITICAL" -> 4;
            case "HIGH" -> 3;
            case "MEDIUM" -> 2;
            default -> 1;
        };
    }
}
