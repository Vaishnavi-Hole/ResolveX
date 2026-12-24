package com.resolvex;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.resolvex.auth.UserPrincipal;
import com.resolvex.tickets.Ticket;
import com.resolvex.tickets.TicketRepository;
import com.resolvex.users.User;
import com.resolvex.users.UserRepository;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AgentWorkflowTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Test
    void agentSeesOnlyPermittedTeamQueueAndAssignedTickets() throws Exception {
        User maya = userRepository.findByEmailIgnoreCase("agent.maya@resolvex.demo").orElseThrow();
        Ticket vpnTicket = ticketRepository.findByTicketNumber("RX-2026-000001").orElseThrow();
        Ticket licenseTicket = ticketRepository.findByTicketNumber("RX-2026-000003").orElseThrow();

        // Maya belongs to Service Desk Tier 1 & Endpoint/Hardware (tickets 2 & 3)
        mockMvc.perform(get("/api/tickets").with(user(new UserPrincipal(maya))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));

        // Maya can access ticket 3 (in her Service Desk Tier 1 team)
        mockMvc.perform(get("/api/tickets/" + licenseTicket.getId()).with(user(new UserPrincipal(maya))))
                .andExpect(status().isOk());

        // Maya cannot access Liam's Network & VPN ticket 1
        mockMvc.perform(get("/api/tickets/" + vpnTicket.getId()).with(user(new UserPrincipal(maya))))
                .andExpect(status().isForbidden());
    }

    @Test
    void employeesCannotAssignUpdateStatusOrPatchTickets() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        Ticket ashaTicket = ticketRepository.findByTicketNumber("RX-2026-000001").orElseThrow();

        mockMvc.perform(post("/api/tickets/" + ashaTicket.getId() + "/assign")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/tickets/" + ashaTicket.getId() + "/status")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/tickets/" + ashaTicket.getId())
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"priority\":\"CRITICAL\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void agentCanAssignUpdateStatusWithResolutionSummaryAndPostInternalNotes() throws Exception {
        User maya = userRepository.findByEmailIgnoreCase("agent.maya@resolvex.demo").orElseThrow();
        User employeeNoah = userRepository.findByEmailIgnoreCase("employee.noah@resolvex.demo").orElseThrow();
        Ticket openTicket = ticketRepository.findByTicketNumber("RX-2026-000003").orElseThrow();

        // Assign open ticket to Maya
        mockMvc.perform(post("/api/tickets/" + openTicket.getId() + "/assign")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("assigneeId", maya.getId()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedToName").value("Maya Lin"));

        // Invalid transition OPEN -> OPEN rejected
        mockMvc.perform(post("/api/tickets/" + openTicket.getId() + "/status")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"OPEN\"}"))
                .andExpect(status().isBadRequest());

        // Transition OPEN -> IN_PROGRESS succeeds
        mockMvc.perform(post("/api/tickets/" + openTicket.getId() + "/status")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\",\"reason\":\"Checking JetBrains license pool\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.firstResponseAt").isNotEmpty());

        // Agent adds internal note + public reply
        mockMvc.perform(post("/api/tickets/" + openTicket.getId() + "/comments")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Internal note: verified 3 seats remaining in pool.\",\"visibility\":\"INTERNAL\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.visibility").value("INTERNAL"));

        mockMvc.perform(post("/api/tickets/" + openTicket.getId() + "/comments")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Assigned your IntelliJ license seat; please sign in again.\",\"visibility\":\"PUBLIC\"}"))
                .andExpect(status().isCreated());

        // Resolving without resolutionSummary is rejected
        mockMvc.perform(post("/api/tickets/" + openTicket.getId() + "/status")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\",\"resolutionSummary\":\"Too short\"}"))
                .andExpect(status().isBadRequest());

        // Resolving with valid resolutionSummary succeeds
        mockMvc.perform(post("/api/tickets/" + openTicket.getId() + "/status")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "RESOLVED",
                                "resolutionSummary", "Provisioned JetBrains Enterprise license to employee account and confirmed activation."))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"))
                .andExpect(jsonPath("$.resolvedAt").isNotEmpty());

        // Ticket owner Noah sees only PUBLIC comment and sees assignment + status history
        mockMvc.perform(get("/api/tickets/" + openTicket.getId()).with(user(new UserPrincipal(employeeNoah))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.comments.length()").value(1))
                .andExpect(jsonPath("$.comments[0].visibility").value("PUBLIC"))
                .andExpect(jsonPath("$.assignmentHistory.length()").value(1))
                .andExpect(jsonPath("$.statusHistory.length()").value(3));
    }

    @Test
    void agentCanUpdateTriagePriorityAndClosedTicketsCannotTransitionViaAgentEndpoint() throws Exception {
        User maya = userRepository.findByEmailIgnoreCase("agent.maya@resolvex.demo").orElseThrow();
        Ticket ticket = ticketRepository.findByTicketNumber("RX-2026-000002").orElseThrow();

        mockMvc.perform(patch("/api/tickets/" + ticket.getId())
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"priority\":\"HIGH\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.priority").value("HIGH"));

        // Resolve and close
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/status")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\",\"resolutionSummary\":\"Updated dock firmware and verified dual display stability.\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/status")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CLOSED\"}"))
                .andExpect(status().isOk());

        // Transitioning out of CLOSED via agent endpoint is rejected
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/status")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isBadRequest());
    }
}
