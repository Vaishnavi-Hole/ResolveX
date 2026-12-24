package com.resolvex.tickets;

import com.resolvex.auth.UserPrincipal;
import com.resolvex.common.PageResponse;
import com.resolvex.sla.TicketPriority;
import com.resolvex.tickets.TicketCommandService.AttachmentDownload;
import com.resolvex.tickets.TicketDtos.AddCommentRequest;
import com.resolvex.tickets.TicketDtos.AssignTicketRequest;
import com.resolvex.tickets.TicketDtos.CreateTicketRequest;
import com.resolvex.tickets.TicketDtos.ReopenTicketRequest;
import com.resolvex.tickets.TicketDtos.SubmitFeedbackRequest;
import com.resolvex.tickets.TicketDtos.TicketAttachmentDto;
import com.resolvex.tickets.TicketDtos.TicketCommentDto;
import com.resolvex.tickets.TicketDtos.TicketDashboardSummaryDto;
import com.resolvex.tickets.TicketDtos.TicketDetailDto;
import com.resolvex.tickets.TicketDtos.TicketFeedbackDto;
import com.resolvex.tickets.TicketDtos.TicketHistoryDto;
import com.resolvex.tickets.TicketDtos.UpdateTicketStatusRequest;
import com.resolvex.tickets.TicketDtos.UpdateTicketTriageRequest;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {

    private final TicketQueryService ticketQueryService;
    private final TicketCommandService ticketCommandService;

    public TicketController(
            TicketQueryService ticketQueryService,
            TicketCommandService ticketCommandService) {
        this.ticketQueryService = ticketQueryService;
        this.ticketCommandService = ticketCommandService;
    }

    @GetMapping("/summary")
    public TicketDashboardSummaryDto getSummary(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ticketQueryService.getDashboardSummary(principal);
    }

    @GetMapping
    public PageResponse<TicketSummaryDto> listTickets(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) TicketStatus status,
            @RequestParam(required = false) TicketPriority priority,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String queue,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ticketQueryService.listTickets(
                principal, status, priority, categoryId, queue, q, sort, page, size);
    }

    @PostMapping
    public ResponseEntity<TicketSummaryDto> createTicket(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateTicketRequest request) {
        TicketSummaryDto created = ticketCommandService.createTicket(principal, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/{id}")
    public TicketDetailDto getTicket(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id) {
        return ticketQueryService.getTicketDetail(principal, id);
    }

    @GetMapping("/{id}/history")
    public TicketHistoryDto getTicketHistory(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id) {
        return ticketQueryService.getTicketHistory(principal, id);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('AGENT', 'ADMIN')")
    public TicketSummaryDto updateTriageFields(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateTicketTriageRequest request) {
        return ticketCommandService.updateTriageFields(principal, id, request);
    }

    @PostMapping("/{id}/assign")
    @PreAuthorize("hasAnyRole('AGENT', 'ADMIN')")
    public TicketSummaryDto assignTicket(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody AssignTicketRequest request) {
        return ticketCommandService.assignTicket(principal, id, request);
    }

    @PostMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('AGENT', 'ADMIN')")
    public TicketSummaryDto updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateTicketStatusRequest request) {
        return ticketCommandService.updateStatus(principal, id, request);
    }

    @PostMapping("/{id}/comments")
    public ResponseEntity<TicketCommentDto> addComment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody AddCommentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ticketCommandService.addComment(principal, id, request));
    }

    @PostMapping("/{id}/confirm-resolution")
    public TicketSummaryDto confirmResolution(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id) {
        return ticketCommandService.confirmResolution(principal, id);
    }

    @PostMapping("/{id}/reopen")
    public TicketSummaryDto reopenTicket(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody ReopenTicketRequest request) {
        return ticketCommandService.reopenTicket(principal, id, request);
    }

    @PostMapping("/{id}/feedback")
    public ResponseEntity<TicketFeedbackDto> submitFeedback(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody SubmitFeedbackRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ticketCommandService.submitFeedback(principal, id, request));
    }

    @PostMapping(value = "/{id}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<TicketAttachmentDto> uploadAttachment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ticketCommandService.uploadAttachment(principal, id, file));
    }

    @GetMapping("/{id}/attachments/{attachmentId}")
    public ResponseEntity<Resource> downloadAttachment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @PathVariable Long attachmentId) {
        AttachmentDownload download = ticketCommandService.loadAttachment(
                principal, id, attachmentId);

        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(download.metadata().getOriginalName())
                .build();

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentType(MediaType.parseMediaType(download.metadata().getMimeType()))
                .contentLength(download.metadata().getSizeBytes())
                .body(download.resource());
    }
}
