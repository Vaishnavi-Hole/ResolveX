package com.resolvex.tickets;

import com.resolvex.admin.AuditService;
import com.resolvex.auth.UserPrincipal;
import com.resolvex.categories.Category;
import com.resolvex.categories.CategoryRepository;
import com.resolvex.common.BusinessRuleException;
import com.resolvex.common.ConflictException;
import com.resolvex.common.ForbiddenOperationException;
import com.resolvex.common.ResourceNotFoundException;
import com.resolvex.notifications.NotificationService;
import com.resolvex.sla.SlaEvaluationService;
import com.resolvex.sla.TicketPriority;
import com.resolvex.teams.SupportTeam;
import com.resolvex.teams.SupportTeamRepository;
import com.resolvex.tickets.AttachmentStorageService.StoredAttachment;
import com.resolvex.tickets.TicketDtos.AddCommentRequest;
import com.resolvex.tickets.TicketDtos.AssignTicketRequest;
import com.resolvex.tickets.TicketDtos.CreateTicketRequest;
import com.resolvex.tickets.TicketDtos.ReopenTicketRequest;
import com.resolvex.tickets.TicketDtos.SubmitFeedbackRequest;
import com.resolvex.tickets.TicketDtos.TicketAttachmentDto;
import com.resolvex.tickets.TicketDtos.TicketCommentDto;
import com.resolvex.tickets.TicketDtos.TicketFeedbackDto;
import com.resolvex.tickets.TicketDtos.UpdateTicketStatusRequest;
import com.resolvex.tickets.TicketDtos.UpdateTicketTriageRequest;
import com.resolvex.users.User;
import com.resolvex.users.UserRepository;
import com.resolvex.users.UserRole;
import java.time.Instant;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class TicketCommandService {

    private static final Map<TicketStatus, Set<TicketStatus>> ALLOWED_AGENT_TRANSITIONS =
            new EnumMap<>(TicketStatus.class);

    static {
        ALLOWED_AGENT_TRANSITIONS.put(
                TicketStatus.OPEN,
                EnumSet.of(TicketStatus.IN_PROGRESS, TicketStatus.WAITING_FOR_EMPLOYEE, TicketStatus.RESOLVED));
        ALLOWED_AGENT_TRANSITIONS.put(
                TicketStatus.IN_PROGRESS,
                EnumSet.of(TicketStatus.WAITING_FOR_EMPLOYEE, TicketStatus.RESOLVED, TicketStatus.OPEN));
        ALLOWED_AGENT_TRANSITIONS.put(
                TicketStatus.WAITING_FOR_EMPLOYEE,
                EnumSet.of(TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED));
        ALLOWED_AGENT_TRANSITIONS.put(
                TicketStatus.RESOLVED,
                EnumSet.of(TicketStatus.IN_PROGRESS, TicketStatus.CLOSED));
        ALLOWED_AGENT_TRANSITIONS.put(
                TicketStatus.CLOSED,
                EnumSet.noneOf(TicketStatus.class));
    }

    private final TicketRepository ticketRepository;
    private final CategoryRepository categoryRepository;
    private final SupportTeamRepository supportTeamRepository;
    private final UserRepository userRepository;
    private final TicketCommentRepository commentRepository;
    private final TicketAttachmentRepository attachmentRepository;
    private final TicketStatusHistoryRepository statusHistoryRepository;
    private final TicketAssignmentHistoryRepository assignmentHistoryRepository;
    private final TicketFeedbackRepository feedbackRepository;
    private final TicketNumberGenerator ticketNumberGenerator;
    private final AttachmentStorageService attachmentStorageService;
    private final TicketAuthorizationHelper authorizationHelper;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final SlaEvaluationService slaEvaluationService;

    public TicketCommandService(
            TicketRepository ticketRepository,
            CategoryRepository categoryRepository,
            SupportTeamRepository supportTeamRepository,
            UserRepository userRepository,
            TicketCommentRepository commentRepository,
            TicketAttachmentRepository attachmentRepository,
            TicketStatusHistoryRepository statusHistoryRepository,
            TicketAssignmentHistoryRepository assignmentHistoryRepository,
            TicketFeedbackRepository feedbackRepository,
            TicketNumberGenerator ticketNumberGenerator,
            AttachmentStorageService attachmentStorageService,
            TicketAuthorizationHelper authorizationHelper,
            AuditService auditService,
            NotificationService notificationService,
            SlaEvaluationService slaEvaluationService) {
        this.ticketRepository = ticketRepository;
        this.categoryRepository = categoryRepository;
        this.supportTeamRepository = supportTeamRepository;
        this.userRepository = userRepository;
        this.commentRepository = commentRepository;
        this.attachmentRepository = attachmentRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.assignmentHistoryRepository = assignmentHistoryRepository;
        this.feedbackRepository = feedbackRepository;
        this.ticketNumberGenerator = ticketNumberGenerator;
        this.attachmentStorageService = attachmentStorageService;
        this.authorizationHelper = authorizationHelper;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.slaEvaluationService = slaEvaluationService;
    }

    @Transactional
    public TicketSummaryDto createTicket(UserPrincipal caller, CreateTicketRequest request) {
        User creator = loadUser(caller.getId());

        Category category = categoryRepository.findById(request.categoryId())
                .filter(Category::isActive)
                .orElseThrow(() -> new BusinessRuleException(
                        "Selected category does not exist or is inactive."));

        TicketPriority derivedPriority = PriorityMatrix.calculate(request.impact(), request.urgency());

        Ticket ticket = new Ticket();
        ticket.setTicketNumber(ticketNumberGenerator.nextTicketNumber());
        ticket.setTitle(request.title().trim());
        ticket.setDescription(request.description().trim());
        ticket.setCategory(category);
        ticket.setImpact(request.impact());
        ticket.setUrgency(request.urgency());
        ticket.setPriority(derivedPriority);
        ticket.setStatus(TicketStatus.OPEN);
        ticket.setCreatedBy(creator);
        ticket.setTeam(category.getDefaultTeam());

        Ticket saved = ticketRepository.save(ticket);

        recordStatusHistory(saved, null, TicketStatus.OPEN, creator, "Ticket created by requester");
        auditService.record(
                creator,
                "TICKET",
                saved.getId(),
                "CREATED",
                "ticketNumber=" + saved.getTicketNumber() + ",priority=" + derivedPriority);

        if (saved.getTeam() != null) {
            notificationService.notifyUsers(
                    saved.getTeam().getMembers(),
                    creator.getId(),
                    "TICKET_CREATED",
                    "New ticket " + saved.getTicketNumber() + " (" + saved.getPriority() + "): " + saved.getTitle(),
                    saved);
        }

        return TicketSummaryDto.from(saved, slaEvaluationService.evaluate(saved));
    }

    @Transactional
    public TicketSummaryDto assignTicket(
            UserPrincipal caller, Long ticketId, AssignTicketRequest request) {
        Ticket ticket = authorizationHelper.loadAuthorizedForAgentAction(caller, ticketId);
        User actor = loadUser(caller.getId());

        User previousAssignee = ticket.getAssignedTo();
        User nextAssignee = null;
        if (request.assigneeId() != null) {
            nextAssignee = userRepository.findById(request.assigneeId())
                    .filter(User::isActive)
                    .orElseThrow(() -> new BusinessRuleException(
                            "Selected assignee does not exist or is inactive."));
            if (nextAssignee.getRole() == UserRole.EMPLOYEE) {
                throw new BusinessRuleException("Tickets can only be assigned to support agents or admins.");
            }
        }

        if (request.teamId() != null) {
            SupportTeam team = supportTeamRepository.findById(request.teamId())
                    .filter(SupportTeam::isActive)
                    .orElseThrow(() -> new BusinessRuleException(
                            "Selected support team does not exist or is inactive."));
            ticket.setTeam(team);
        }

        ticket.setAssignedTo(nextAssignee);
        Ticket saved = ticketRepository.save(ticket);

        Long oldId = previousAssignee != null ? previousAssignee.getId() : null;
        Long newId = nextAssignee != null ? nextAssignee.getId() : null;
        if (!Objects.equals(oldId, newId)) {
            TicketAssignmentHistory history = new TicketAssignmentHistory();
            history.setTicket(saved);
            history.setOldAssignee(previousAssignee);
            history.setNewAssignee(nextAssignee);
            history.setChangedBy(actor);
            assignmentHistoryRepository.save(history);

            auditService.record(
                    actor,
                    "TICKET",
                    saved.getId(),
                    "ASSIGNED",
                    "oldAssignee=" + oldId + ",newAssignee=" + newId);

            if (nextAssignee != null && !nextAssignee.getId().equals(actor.getId())) {
                notificationService.notifyUser(
                        nextAssignee,
                        "TICKET_ASSIGNED",
                        "You were assigned ticket " + saved.getTicketNumber() + ": " + saved.getTitle(),
                        saved);
            }
        }

        return TicketSummaryDto.from(saved, slaEvaluationService.evaluate(saved));
    }

    @Transactional
    public TicketSummaryDto updateStatus(
            UserPrincipal caller, Long ticketId, UpdateTicketStatusRequest request) {
        Ticket ticket = authorizationHelper.loadAuthorizedForAgentAction(caller, ticketId);
        User actor = loadUser(caller.getId());

        TicketStatus current = ticket.getStatus();
        TicketStatus target = request.status();

        if (current == target) {
            throw new BusinessRuleException("Ticket is already in status " + current + ".");
        }

        Set<TicketStatus> allowed = ALLOWED_AGENT_TRANSITIONS.getOrDefault(
                current, EnumSet.noneOf(TicketStatus.class));
        if (!allowed.contains(target)) {
            throw new BusinessRuleException(
                    "Invalid status transition from " + current + " to " + target + ".");
        }

        Instant now = Instant.now();
        String reason = request.reason() != null && !request.reason().isBlank()
                ? request.reason().trim()
                : null;

        if (target == TicketStatus.RESOLVED) {
            String summary = request.resolutionSummary() != null
                    ? request.resolutionSummary().trim()
                    : "";
            if (summary.length() < 10) {
                throw new BusinessRuleException(
                        "A resolution summary of at least 10 characters is required to resolve a ticket.");
            }
            ticket.setResolutionSummary(summary);
            ticket.setResolvedAt(now);
            if (reason == null) {
                reason = summary.length() > 250 ? summary.substring(0, 250) : summary;
            }
        } else if (target == TicketStatus.CLOSED) {
            ticket.setClosedAt(now);
        } else if (target == TicketStatus.IN_PROGRESS && current == TicketStatus.RESOLVED) {
            ticket.setResolvedAt(null);
        }

        if (ticket.getFirstResponseAt() == null && target != TicketStatus.OPEN) {
            ticket.setFirstResponseAt(now);
        }

        ticket.setStatus(target);
        Ticket saved = ticketRepository.save(ticket);

        recordStatusHistory(saved, current, target, actor, reason != null ? reason : "Updated by support agent");
        auditService.record(
                actor,
                "TICKET",
                saved.getId(),
                "STATUS_CHANGED",
                "from=" + current + ",to=" + target);

        if (!saved.getCreatedBy().getId().equals(actor.getId())) {
            if (target == TicketStatus.WAITING_FOR_EMPLOYEE) {
                notificationService.notifyUser(
                        saved.getCreatedBy(),
                        "INFO_REQUESTED",
                        "Support requested more information on " + saved.getTicketNumber(),
                        saved);
            } else if (target == TicketStatus.RESOLVED) {
                notificationService.notifyUser(
                        saved.getCreatedBy(),
                        "TICKET_RESOLVED",
                        "Your ticket " + saved.getTicketNumber() + " has been resolved. Please review and confirm.",
                        saved);
            } else if (target == TicketStatus.IN_PROGRESS && current == TicketStatus.OPEN) {
                notificationService.notifyUser(
                        saved.getCreatedBy(),
                        "STATUS_UPDATED",
                        "Ticket " + saved.getTicketNumber() + " is now In Progress.",
                        saved);
            }
        }

        return TicketSummaryDto.from(saved, slaEvaluationService.evaluate(saved));
    }

    @Transactional
    public TicketSummaryDto updateTriageFields(
            UserPrincipal caller, Long ticketId, UpdateTicketTriageRequest request) {
        Ticket ticket = authorizationHelper.loadAuthorizedForAgentAction(caller, ticketId);
        User actor = loadUser(caller.getId());

        if (request.categoryId() != null) {
            Category category = categoryRepository.findById(request.categoryId())
                    .filter(Category::isActive)
                    .orElseThrow(() -> new BusinessRuleException("Category does not exist or is inactive."));
            ticket.setCategory(category);
        }
        if (request.impact() != null) {
            ticket.setImpact(request.impact());
        }
        if (request.urgency() != null) {
            ticket.setUrgency(request.urgency());
        }
        if (request.priority() != null) {
            ticket.setPriority(request.priority());
        }

        Ticket saved = ticketRepository.save(ticket);
        auditService.record(
                actor,
                "TICKET",
                saved.getId(),
                "TRIAGE_UPDATED",
                "priority=" + saved.getPriority() + ",categoryId=" + saved.getCategory().getId());

        return TicketSummaryDto.from(saved, slaEvaluationService.evaluate(saved));
    }

    @Transactional
    public TicketCommentDto addComment(
            UserPrincipal caller, Long ticketId, AddCommentRequest request) {
        Ticket ticket = authorizationHelper.loadAuthorizedForRead(caller, ticketId);
        User author = loadUser(caller.getId());

        CommentVisibility visibility = request.visibility() != null
                ? request.visibility()
                : CommentVisibility.PUBLIC;

        if (caller.getRole() == UserRole.EMPLOYEE && visibility == CommentVisibility.INTERNAL) {
            throw new ForbiddenOperationException(
                    "Employees cannot create internal support notes.");
        }

        TicketComment comment = new TicketComment();
        comment.setTicket(ticket);
        comment.setAuthor(author);
        comment.setBody(request.body().trim());
        comment.setVisibility(visibility);

        TicketComment saved = commentRepository.save(comment);

        if (caller.getRole() != UserRole.EMPLOYEE && ticket.getFirstResponseAt() == null
                && visibility == CommentVisibility.PUBLIC) {
            ticket.setFirstResponseAt(Instant.now());
            ticketRepository.save(ticket);
        }

        if (visibility == CommentVisibility.PUBLIC) {
            if (!ticket.getCreatedBy().getId().equals(author.getId())) {
                notificationService.notifyUser(
                        ticket.getCreatedBy(),
                        "PUBLIC_COMMENT",
                        author.getFullName() + " replied on " + ticket.getTicketNumber(),
                        ticket);
            } else if (ticket.getAssignedTo() != null
                    && !ticket.getAssignedTo().getId().equals(author.getId())) {
                notificationService.notifyUser(
                        ticket.getAssignedTo(),
                        "PUBLIC_COMMENT",
                        author.getFullName() + " replied on " + ticket.getTicketNumber(),
                        ticket);
            } else if (ticket.getTeam() != null) {
                notificationService.notifyUsers(
                        ticket.getTeam().getMembers(),
                        author.getId(),
                        "PUBLIC_COMMENT",
                        author.getFullName() + " replied on " + ticket.getTicketNumber(),
                        ticket);
            }
        }

        return TicketCommentDto.from(saved);
    }

    @Transactional
    public TicketSummaryDto confirmResolution(UserPrincipal caller, Long ticketId) {
        Ticket ticket = authorizationHelper.loadOwnedByCaller(caller, ticketId);
        if (ticket.getStatus() != TicketStatus.RESOLVED) {
            throw new BusinessRuleException(
                    "Only resolved tickets can be confirmed and closed.");
        }

        User actor = loadUser(caller.getId());

        TicketStatus oldStatus = ticket.getStatus();
        ticket.setStatus(TicketStatus.CLOSED);
        ticket.setClosedAt(Instant.now());
        Ticket saved = ticketRepository.save(ticket);

        recordStatusHistory(saved, oldStatus, TicketStatus.CLOSED, actor, "Resolution confirmed by requester");
        auditService.record(actor, "TICKET", saved.getId(), "CONFIRMED_CLOSURE", "status=CLOSED");

        if (saved.getAssignedTo() != null && !saved.getAssignedTo().getId().equals(actor.getId())) {
            notificationService.notifyUser(
                    saved.getAssignedTo(),
                    "TICKET_CLOSED",
                    "Requester confirmed resolution and closed " + saved.getTicketNumber(),
                    saved);
        }

        return TicketSummaryDto.from(saved, slaEvaluationService.evaluate(saved));
    }

    @Transactional
    public TicketSummaryDto reopenTicket(
            UserPrincipal caller, Long ticketId, ReopenTicketRequest request) {
        Ticket ticket = authorizationHelper.loadOwnedByCaller(caller, ticketId);
        if (ticket.getStatus() != TicketStatus.RESOLVED && ticket.getStatus() != TicketStatus.CLOSED) {
            throw new BusinessRuleException(
                    "Only resolved or closed tickets can be reopened.");
        }

        User actor = loadUser(caller.getId());

        TicketStatus oldStatus = ticket.getStatus();
        ticket.setStatus(TicketStatus.OPEN);
        ticket.setResolvedAt(null);
        ticket.setClosedAt(null);
        Ticket saved = ticketRepository.save(ticket);

        recordStatusHistory(saved, oldStatus, TicketStatus.OPEN, actor, request.reason().trim());
        auditService.record(actor, "TICKET", saved.getId(), "REOPENED", "from=" + oldStatus);

        if (saved.getAssignedTo() != null && !saved.getAssignedTo().getId().equals(actor.getId())) {
            notificationService.notifyUser(
                    saved.getAssignedTo(),
                    "TICKET_REOPENED",
                    "Ticket " + saved.getTicketNumber() + " was reopened by requester.",
                    saved);
        } else if (saved.getTeam() != null) {
            notificationService.notifyUsers(
                    saved.getTeam().getMembers(),
                    actor.getId(),
                    "TICKET_REOPENED",
                    "Ticket " + saved.getTicketNumber() + " was reopened by requester.",
                    saved);
        }

        return TicketSummaryDto.from(saved, slaEvaluationService.evaluate(saved));
    }

    @Transactional
    public TicketFeedbackDto submitFeedback(
            UserPrincipal caller, Long ticketId, SubmitFeedbackRequest request) {
        Ticket ticket = authorizationHelper.loadOwnedByCaller(caller, ticketId);
        if (ticket.getStatus() != TicketStatus.RESOLVED && ticket.getStatus() != TicketStatus.CLOSED) {
            throw new BusinessRuleException(
                    "Feedback can only be submitted after a ticket is resolved or closed.");
        }
        if (feedbackRepository.findByTicketId(ticketId).isPresent()) {
            throw new ConflictException("Feedback has already been submitted for this ticket.");
        }

        User employee = loadUser(caller.getId());

        TicketFeedback feedback = new TicketFeedback();
        feedback.setTicket(ticket);
        feedback.setEmployee(employee);
        feedback.setRating(request.rating());
        feedback.setComment(request.comment() != null && !request.comment().isBlank()
                ? request.comment().trim()
                : null);

        TicketFeedback saved = feedbackRepository.save(feedback);
        auditService.record(
                employee, "TICKET_FEEDBACK", saved.getId(), "SUBMITTED", "rating=" + saved.getRating());

        return TicketFeedbackDto.from(saved);
    }

    @Transactional
    public TicketAttachmentDto uploadAttachment(
            UserPrincipal caller, Long ticketId, MultipartFile file) {
        Ticket ticket = authorizationHelper.loadAuthorizedForRead(caller, ticketId);
        User uploader = loadUser(caller.getId());

        StoredAttachment stored = attachmentStorageService.store(file);

        TicketAttachment attachment = new TicketAttachment();
        attachment.setTicket(ticket);
        attachment.setUploadedBy(uploader);
        attachment.setOriginalName(stored.originalName());
        attachment.setStorageKey(stored.storageKey());
        attachment.setMimeType(stored.mimeType());
        attachment.setSizeBytes(stored.sizeBytes());

        TicketAttachment saved = attachmentRepository.save(attachment);
        auditService.record(
                uploader,
                "TICKET_ATTACHMENT",
                saved.getId(),
                "UPLOADED",
                "ticketId=" + ticketId + ",mime=" + saved.getMimeType());

        return TicketAttachmentDto.from(saved);
    }

    @Transactional(readOnly = true)
    public AttachmentDownload loadAttachment(
            UserPrincipal caller, Long ticketId, Long attachmentId) {
        authorizationHelper.loadAuthorizedForRead(caller, ticketId);

        TicketAttachment attachment = attachmentRepository.findById(attachmentId)
                .filter(a -> a.getTicket().getId().equals(ticketId))
                .orElseThrow(() -> new ResourceNotFoundException("Attachment not found."));

        Resource resource = attachmentStorageService.loadAsResource(attachment.getStorageKey());
        return new AttachmentDownload(attachment, resource);
    }

    private User loadUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
    }

    private void recordStatusHistory(
            Ticket ticket, TicketStatus oldStatus, TicketStatus newStatus, User actor, String reason) {
        TicketStatusHistory history = new TicketStatusHistory();
        history.setTicket(ticket);
        history.setOldStatus(oldStatus);
        history.setNewStatus(newStatus);
        history.setChangedBy(actor);
        history.setReason(reason);
        statusHistoryRepository.save(history);
    }

    public record AttachmentDownload(TicketAttachment metadata, Resource resource) {
    }
}
