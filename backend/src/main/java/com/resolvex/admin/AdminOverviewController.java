package com.resolvex.admin;

import com.resolvex.sla.SlaEvaluationService;
import com.resolvex.sla.SlaHealthState;
import com.resolvex.sla.SlaPolicy;
import com.resolvex.sla.SlaStatusDto;
import com.resolvex.sla.TicketPriority;
import com.resolvex.tickets.Ticket;
import com.resolvex.tickets.TicketRepository;
import com.resolvex.tickets.TicketStatus;
import com.resolvex.users.UserRepository;
import java.util.List;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminOverviewController {

    private final UserRepository userRepository;
    private final TicketRepository ticketRepository;
    private final SlaEvaluationService slaEvaluationService;

    public AdminOverviewController(
            UserRepository userRepository,
            TicketRepository ticketRepository,
            SlaEvaluationService slaEvaluationService) {
        this.userRepository = userRepository;
        this.ticketRepository = ticketRepository;
        this.slaEvaluationService = slaEvaluationService;
    }

    @GetMapping("/overview")
    @Transactional(readOnly = true)
    public AdminOverviewDto getOverview() {
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.findAll().stream().filter(u -> u.isActive()).count();
        List<Ticket> allTickets = ticketRepository.findAll();
        long totalTickets = allTickets.size();
        long openTickets = ticketRepository.countByStatus(TicketStatus.OPEN);
        long inProgressTickets = ticketRepository.countByStatus(TicketStatus.IN_PROGRESS);

        Map<TicketPriority, SlaPolicy> policyMap = slaEvaluationService.loadPoliciesMap();
        long overdueTickets = 0;
        long approachingTickets = 0;
        for (Ticket ticket : allTickets) {
            if (ticket.getStatus() == TicketStatus.RESOLVED || ticket.getStatus() == TicketStatus.CLOSED) {
                continue;
            }
            SlaStatusDto sla = slaEvaluationService.evaluate(ticket, policyMap);
            if (sla.responseState() == SlaHealthState.OVERDUE
                    || sla.resolutionState() == SlaHealthState.OVERDUE) {
                overdueTickets++;
            } else if (sla.responseState() == SlaHealthState.APPROACHING
                    || sla.resolutionState() == SlaHealthState.APPROACHING) {
                approachingTickets++;
            }
        }

        return new AdminOverviewDto(
                totalUsers,
                activeUsers,
                totalTickets,
                openTickets,
                inProgressTickets,
                overdueTickets,
                approachingTickets);
    }

    public record AdminOverviewDto(
            long totalUsers,
            long activeUsers,
            long totalTickets,
            long openTickets,
            long inProgressTickets,
            long overdueTickets,
            long approachingTickets) {
    }
}
