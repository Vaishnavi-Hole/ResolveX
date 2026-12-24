package com.resolvex.tickets;

import com.resolvex.auth.UserPrincipal;
import com.resolvex.common.PageResponse;
import com.resolvex.sla.SlaEvaluationService;
import com.resolvex.sla.SlaPolicy;
import com.resolvex.sla.TicketPriority;
import com.resolvex.tickets.TicketDtos.TicketAssignmentHistoryDto;
import com.resolvex.tickets.TicketDtos.TicketAttachmentDto;
import com.resolvex.tickets.TicketDtos.TicketCommentDto;
import com.resolvex.tickets.TicketDtos.TicketDashboardSummaryDto;
import com.resolvex.tickets.TicketDtos.TicketDetailDto;
import com.resolvex.tickets.TicketDtos.TicketFeedbackDto;
import com.resolvex.tickets.TicketDtos.TicketHistoryDto;
import com.resolvex.tickets.TicketDtos.TicketStatusHistoryDto;
import com.resolvex.users.UserRole;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TicketQueryService {

    private final TicketRepository ticketRepository;
    private final TicketCommentRepository commentRepository;
    private final TicketAttachmentRepository attachmentRepository;
    private final TicketStatusHistoryRepository statusHistoryRepository;
    private final TicketAssignmentHistoryRepository assignmentHistoryRepository;
    private final TicketFeedbackRepository feedbackRepository;
    private final TicketAuthorizationHelper authorizationHelper;
    private final SlaEvaluationService slaEvaluationService;

    public TicketQueryService(
            TicketRepository ticketRepository,
            TicketCommentRepository commentRepository,
            TicketAttachmentRepository attachmentRepository,
            TicketStatusHistoryRepository statusHistoryRepository,
            TicketAssignmentHistoryRepository assignmentHistoryRepository,
            TicketFeedbackRepository feedbackRepository,
            TicketAuthorizationHelper authorizationHelper,
            SlaEvaluationService slaEvaluationService) {
        this.ticketRepository = ticketRepository;
        this.commentRepository = commentRepository;
        this.attachmentRepository = attachmentRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.assignmentHistoryRepository = assignmentHistoryRepository;
        this.feedbackRepository = feedbackRepository;
        this.authorizationHelper = authorizationHelper;
        this.slaEvaluationService = slaEvaluationService;
    }

    @Transactional(readOnly = true)
    public PageResponse<TicketSummaryDto> listTickets(
            UserPrincipal caller,
            TicketStatus status,
            TicketPriority priority,
            Long categoryId,
            String queueMode,
            String query,
            String sortBy,
            int page,
            int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Sort sort = resolveSort(sortBy);
        PageRequest pageable = PageRequest.of(safePage, safeSize, sort);

        Specification<Ticket> spec = buildRoleScopedSpec(
                caller, status, priority, categoryId, queueMode, query);

        Page<Ticket> result = ticketRepository.findAll(spec, pageable);
        Map<TicketPriority, SlaPolicy> policyMap = slaEvaluationService.loadPoliciesMap();
        return PageResponse.from(
                result,
                ticket -> TicketSummaryDto.from(ticket, slaEvaluationService.evaluate(ticket, policyMap)));
    }

    @Transactional(readOnly = true)
    public TicketDetailDto getTicketDetail(UserPrincipal caller, Long id) {
        Ticket ticket = authorizationHelper.loadAuthorizedForRead(caller, id);

        List<TicketComment> comments = caller.getRole() == UserRole.EMPLOYEE
                ? commentRepository.findByTicketIdAndVisibilityOrderByCreatedAtAsc(
                        ticket.getId(), CommentVisibility.PUBLIC)
                : commentRepository.findByTicketIdOrderByCreatedAtAsc(ticket.getId());

        List<TicketAttachmentDto> attachments = attachmentRepository
                .findByTicketIdOrderByCreatedAtAsc(ticket.getId())
                .stream()
                .map(TicketAttachmentDto::from)
                .toList();

        List<TicketStatusHistoryDto> statusHistory = statusHistoryRepository
                .findByTicketIdOrderByCreatedAtAsc(ticket.getId())
                .stream()
                .map(TicketStatusHistoryDto::from)
                .toList();

        List<TicketAssignmentHistoryDto> assignmentHistory = assignmentHistoryRepository
                .findByTicketIdOrderByCreatedAtAsc(ticket.getId())
                .stream()
                .map(TicketAssignmentHistoryDto::from)
                .toList();

        TicketFeedbackDto feedback = feedbackRepository.findByTicketId(ticket.getId())
                .map(TicketFeedbackDto::from)
                .orElse(null);

        return new TicketDetailDto(
                TicketSummaryDto.from(ticket, slaEvaluationService.evaluate(ticket)),
                comments.stream().map(TicketCommentDto::from).toList(),
                attachments,
                statusHistory,
                assignmentHistory,
                feedback);
    }

    @Transactional(readOnly = true)
    public TicketHistoryDto getTicketHistory(UserPrincipal caller, Long id) {
        Ticket ticket = authorizationHelper.loadAuthorizedForRead(caller, id);

        List<TicketStatusHistoryDto> statusHistory = statusHistoryRepository
                .findByTicketIdOrderByCreatedAtAsc(ticket.getId())
                .stream()
                .map(TicketStatusHistoryDto::from)
                .toList();

        List<TicketAssignmentHistoryDto> assignmentHistory = assignmentHistoryRepository
                .findByTicketIdOrderByCreatedAtAsc(ticket.getId())
                .stream()
                .map(TicketAssignmentHistoryDto::from)
                .toList();

        return new TicketHistoryDto(
                ticket.getId(),
                ticket.getTicketNumber(),
                statusHistory,
                assignmentHistory);
    }

    @Transactional(readOnly = true)
    public TicketDashboardSummaryDto getDashboardSummary(UserPrincipal caller) {
        long open = countScopedByStatus(caller, TicketStatus.OPEN);
        long inProgress = countScopedByStatus(caller, TicketStatus.IN_PROGRESS);
        long waiting = countScopedByStatus(caller, TicketStatus.WAITING_FOR_EMPLOYEE);
        long resolved = countScopedByStatus(caller, TicketStatus.RESOLVED);
        long closed = countScopedByStatus(caller, TicketStatus.CLOSED);
        long total = open + inProgress + waiting + resolved + closed;
        return new TicketDashboardSummaryDto(open, inProgress, waiting, resolved, closed, total);
    }

    private long countScopedByStatus(UserPrincipal caller, TicketStatus status) {
        if (caller.getRole() == UserRole.EMPLOYEE) {
            return ticketRepository.countByCreatedByIdAndStatus(caller.getId(), status);
        }
        if (caller.getRole() == UserRole.ADMIN) {
            return ticketRepository.countByStatus(status);
        }
        Specification<Ticket> spec = buildRoleScopedSpec(
                caller, status, null, null, null, null);
        return ticketRepository.count(spec);
    }

    private Specification<Ticket> buildRoleScopedSpec(
            UserPrincipal caller,
            TicketStatus status,
            TicketPriority priority,
            Long categoryId,
            String queueMode,
            String query) {
        Long employeeOwnerId = caller.getRole() == UserRole.EMPLOYEE ? caller.getId() : null;
        Long agentUserId = caller.getRole() == UserRole.AGENT ? caller.getId() : null;
        List<Long> agentTeamIds = agentUserId != null
                ? authorizationHelper.getPermittedTeamIds(agentUserId)
                : null;

        return TicketSpecifications.filterBy(
                employeeOwnerId, agentUserId, agentTeamIds, queueMode, status, priority, categoryId, query);
    }

    private Sort resolveSort(String sortBy) {
        if ("oldest".equalsIgnoreCase(sortBy)) {
            return Sort.by(Sort.Direction.ASC, "createdAt");
        }
        if ("updated".equalsIgnoreCase(sortBy)) {
            return Sort.by(Sort.Direction.DESC, "updatedAt");
        }
        return Sort.by(Sort.Direction.DESC, "createdAt");
    }
}
