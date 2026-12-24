package com.resolvex.ai;

import com.resolvex.ai.AiDtos.AiStatusDto;
import com.resolvex.ai.AiDtos.RagAskRequest;
import com.resolvex.ai.AiDtos.RagAskResponse;
import com.resolvex.ai.AiDtos.SimilarTicketDto;
import com.resolvex.ai.AiDtos.TicketAssistRequest;
import com.resolvex.ai.AiDtos.TicketAssistResponse;
import com.resolvex.auth.UserPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
public class AiAssistanceController {

    private final AiAssistanceService aiAssistanceService;

    public AiAssistanceController(AiAssistanceService aiAssistanceService) {
        this.aiAssistanceService = aiAssistanceService;
    }

    @GetMapping("/status")
    public AiStatusDto getStatus() {
        return aiAssistanceService.getStatus();
    }

    @PostMapping("/ticket-assist")
    public TicketAssistResponse assistTicketDraft(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody TicketAssistRequest request) {
        return aiAssistanceService.assistTicketDraft(principal, request);
    }

    @GetMapping("/tickets/{id}/similar")
    public List<SimilarTicketDto> getSimilarTickets(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id) {
        return aiAssistanceService.findSimilarToExistingTicket(principal, id);
    }

    @PostMapping("/rag/ask")
    public RagAskResponse askAssistant(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody RagAskRequest request) {
        return aiAssistanceService.askAssistant(principal, request);
    }
}
