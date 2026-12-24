package com.resolvex;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resolvex.auth.UserPrincipal;
import com.resolvex.categories.Category;
import com.resolvex.categories.CategoryRepository;
import com.resolvex.tickets.Ticket;
import com.resolvex.tickets.TicketRepository;
import com.resolvex.users.User;
import com.resolvex.users.UserRepository;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class EmployeeWorkflowTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Test
    void employeeDashboardSummaryReflectsOwnTicketsOnly() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();

        mockMvc.perform(get("/api/tickets/summary").with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCount").value(2))
                .andExpect(jsonPath("$.inProgressCount").value(1))
                .andExpect(jsonPath("$.resolvedCount").value(1));
    }

    @Test
    void employeeCreatesTicketWithGeneratedNumberAndValidationChecks() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        Category vpnCat = categoryRepository.findByActiveTrueOrderByNameAsc().stream()
                .filter(c -> c.getName().contains("VPN"))
                .findFirst()
                .orElseThrow();

        // Invalid short title/description rejected with 400 and fieldErrors
        mockMvc.perform(post("/api/tickets")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Bad",
                                "description", "Short",
                                "categoryId", vpnCat.getId(),
                                "impact", "HIGH",
                                "urgency", "CRITICAL"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.title").exists())
                .andExpect(jsonPath("$.fieldErrors.description").exists());

        MvcResult result = mockMvc.perform(post("/api/tickets")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Unable to reach build artifact registry over VPN",
                                "description", "Connections to internal package mirror time out when split-tunnel is active.",
                                "categoryId", vpnCat.getId(),
                                "impact", "HIGH",
                                "urgency", "CRITICAL"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ticketNumber").value(org.hamcrest.Matchers.matchesPattern("RX-\\d{4}-\\d{6}")))
                .andExpect(jsonPath("$.priority").value("CRITICAL"))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.teamName").value("Network & VPN"))
                .andReturn();

        JsonNode created = objectMapper.readTree(result.getResponse().getContentAsString());
        long ticketId = created.get("id").asLong();

        mockMvc.perform(get("/api/tickets/" + ticketId).with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statusHistory.length()").value(1))
                .andExpect(jsonPath("$.statusHistory[0].newStatus").value("OPEN"));
    }

    @Test
    void employeeNeverSeesInternalNotesWhileAgentSeesThem() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        User agent = userRepository.findByEmailIgnoreCase("agent.liam@resolvex.demo").orElseThrow();
        Ticket ticket1 = ticketRepository.findByTicketNumber("RX-2026-000001").orElseThrow();

        // Ticket 1 has 1 PUBLIC and 1 INTERNAL seeded comment
        mockMvc.perform(get("/api/tickets/" + ticket1.getId()).with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.comments.length()").value(1))
                .andExpect(jsonPath("$.comments[0].visibility").value("PUBLIC"));

        mockMvc.perform(get("/api/tickets/" + ticket1.getId()).with(user(new UserPrincipal(agent))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.comments.length()").value(2));

        // Employee cannot post an INTERNAL note
        mockMvc.perform(post("/api/tickets/" + ticket1.getId() + "/comments")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Trying internal note\",\"visibility\":\"INTERNAL\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void employeeOwnershipIsolationSearchAndFiltersWork() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        Ticket noahsTicket = ticketRepository.findByTicketNumber("RX-2026-000002").orElseThrow();

        mockMvc.perform(get("/api/tickets/" + noahsTicket.getId()).with(user(new UserPrincipal(asha))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/tickets/" + noahsTicket.getId() + "/comments")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Cross-user reply attempt\",\"visibility\":\"PUBLIC\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/tickets")
                        .with(user(new UserPrincipal(asha)))
                        .param("q", "VPN")
                        .param("status", "IN_PROGRESS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].ticketNumber").value("RX-2026-000001"));
    }

    @Test
    void employeeCanConfirmResolutionReopenWithReasonAndSubmitFeedbackOnce() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        Ticket resolvedTicket = ticketRepository.findByTicketNumber("RX-2026-000004").orElseThrow();

        mockMvc.perform(post("/api/tickets/" + resolvedTicket.getId() + "/confirm-resolution")
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CLOSED"))
                .andExpect(jsonPath("$.closedAt").isNotEmpty());

        mockMvc.perform(post("/api/tickets/" + resolvedTicket.getId() + "/feedback")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"comment\":\"Fast MFA recovery\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rating").value(5));

        // Duplicate feedback rejected
        mockMvc.perform(post("/api/tickets/" + resolvedTicket.getId() + "/feedback")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":4,\"comment\":\"Duplicate\"}"))
                .andExpect(status().isConflict());

        // Reopen without valid reason rejected
        mockMvc.perform(post("/api/tickets/" + resolvedTicket.getId() + "/reopen")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"\"}"))
                .andExpect(status().isBadRequest());

        // Reopen with reason succeeds
        mockMvc.perform(post("/api/tickets/" + resolvedTicket.getId() + "/reopen")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Push prompt still fails on desktop browser\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OPEN"));
    }

    @Test
    void attachmentValidationAllowsSafeFilesAndRejectsUnsafeOrOversizedFiles() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        Ticket ashaTicket = ticketRepository.findByTicketNumber("RX-2026-000001").orElseThrow();

        MockMultipartFile exeFile = new MockMultipartFile(
                "file", "malware.exe", "application/octet-stream", "MZ".getBytes(StandardCharsets.UTF_8));

        mockMvc.perform(multipart("/api/tickets/" + ashaTicket.getId() + "/attachments")
                        .file(exeFile)
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isBadRequest());

        byte[] oversized = new byte[5 * 1024 * 1024 + 10];
        MockMultipartFile bigLog = new MockMultipartFile(
                "file", "huge.log", "text/plain", oversized);

        mockMvc.perform(multipart("/api/tickets/" + ashaTicket.getId() + "/attachments")
                        .file(bigLog)
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isBadRequest());

        MockMultipartFile validLog = new MockMultipartFile(
                "file", "vpn-client.log", "text/plain", "Timeout error 412".getBytes(StandardCharsets.UTF_8));

        MvcResult uploadResult = mockMvc.perform(multipart("/api/tickets/" + ashaTicket.getId() + "/attachments")
                        .file(validLog)
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.originalName").value("vpn-client.log"))
                .andReturn();

        long attachmentId = objectMapper.readTree(uploadResult.getResponse().getContentAsString())
                .get("id")
                .asLong();

        MvcResult dlResult = mockMvc.perform(
                        get("/api/tickets/" + ashaTicket.getId() + "/attachments/" + attachmentId)
                                .with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("vpn-client.log")))
                .andReturn();

        assertThat(dlResult.getResponse().getContentAsString()).isEqualTo("Timeout error 412");
    }
}
