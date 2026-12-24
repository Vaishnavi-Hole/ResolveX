package com.resolvex;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.resolvex.auth.UserPrincipal;
import com.resolvex.tickets.Ticket;
import com.resolvex.tickets.TicketRepository;
import com.resolvex.users.User;
import com.resolvex.users.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SlaIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Test
    void ticketDetailAndListIncludeSlaEvaluationAndAdminOverviewIncludesSlaCounts() throws Exception {
        User admin = userRepository.findByEmailIgnoreCase("admin@resolvex.demo").orElseThrow();
        Ticket resolvedTicket = ticketRepository.findByTicketNumber("RX-2026-000004").orElseThrow();

        // Seeded ticket 4 was created 2026-12-15 07:10 UTC, responded 07:30 UTC, resolved 08:25 UTC -> MET
        mockMvc.perform(get("/api/tickets/" + resolvedTicket.getId()).with(user(new UserPrincipal(admin))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ticket.sla.policyActive").value(true))
                .andExpect(jsonPath("$.ticket.sla.responseTargetMinutes").value(60))
                .andExpect(jsonPath("$.ticket.sla.resolutionTargetMinutes").value(240))
                .andExpect(jsonPath("$.ticket.sla.responseState").value("MET"))
                .andExpect(jsonPath("$.ticket.sla.resolutionState").value("MET"));

        mockMvc.perform(get("/api/admin/overview").with(user(new UserPrincipal(admin))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.overdueTickets").isNumber())
                .andExpect(jsonPath("$.approachingTickets").isNumber());
    }
}
