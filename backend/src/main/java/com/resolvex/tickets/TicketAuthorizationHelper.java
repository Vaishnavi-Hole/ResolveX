package com.resolvex.tickets;

import com.resolvex.auth.UserPrincipal;
import com.resolvex.common.ForbiddenOperationException;
import com.resolvex.common.ResourceNotFoundException;
import com.resolvex.teams.SupportTeam;
import com.resolvex.teams.SupportTeamRepository;
import com.resolvex.users.UserRole;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class TicketAuthorizationHelper {

    private final TicketRepository ticketRepository;
    private final SupportTeamRepository supportTeamRepository;

    public TicketAuthorizationHelper(
            TicketRepository ticketRepository,
            SupportTeamRepository supportTeamRepository) {
        this.ticketRepository = ticketRepository;
        this.supportTeamRepository = supportTeamRepository;
    }

    public Ticket loadAuthorizedForRead(UserPrincipal caller, Long ticketId) {
        Ticket ticket = ticketRepository.findWithDetailsById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Ticket not found with id: " + ticketId));

        if (caller.getRole() == UserRole.EMPLOYEE) {
            if (!ticket.getCreatedBy().getId().equals(caller.getId())) {
                throw new ForbiddenOperationException("Employees can only view their own tickets.");
            }
            return ticket;
        }

        if (caller.getRole() == UserRole.AGENT && !isAgentPermitted(caller.getId(), ticket)) {
            throw new ForbiddenOperationException(
                    "Agents can only access tickets assigned to them or within their support teams.");
        }

        return ticket;
    }

    public Ticket loadAuthorizedForAgentAction(UserPrincipal caller, Long ticketId) {
        if (caller.getRole() == UserRole.EMPLOYEE) {
            throw new ForbiddenOperationException(
                    "Employees are not permitted to perform support agent ticket actions.");
        }
        Ticket ticket = ticketRepository.findWithDetailsById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Ticket not found with id: " + ticketId));

        if (caller.getRole() == UserRole.AGENT && !isAgentPermitted(caller.getId(), ticket)) {
            throw new ForbiddenOperationException(
                    "You are not assigned to this ticket or a member of its support team.");
        }
        return ticket;
    }

    public Ticket loadOwnedByCaller(UserPrincipal caller, Long ticketId) {
        Ticket ticket = ticketRepository.findWithDetailsById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Ticket not found with id: " + ticketId));

        if (!ticket.getCreatedBy().getId().equals(caller.getId())) {
            throw new ForbiddenOperationException(
                    "Only the ticket requester can perform this action.");
        }
        return ticket;
    }

    public List<Long> getPermittedTeamIds(Long agentUserId) {
        return supportTeamRepository.findActiveTeamsByMemberId(agentUserId)
                .stream()
                .map(SupportTeam::getId)
                .toList();
    }

    private boolean isAgentPermitted(Long agentId, Ticket ticket) {
        if (ticket.getAssignedTo() != null && ticket.getAssignedTo().getId().equals(agentId)) {
            return true;
        }
        if (ticket.getCreatedBy().getId().equals(agentId)) {
            return true;
        }
        if (ticket.getTeam() == null) {
            return true;
        }
        return getPermittedTeamIds(agentId).contains(ticket.getTeam().getId());
    }
}
