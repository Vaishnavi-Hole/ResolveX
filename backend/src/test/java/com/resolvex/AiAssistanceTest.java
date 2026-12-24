package com.resolvex;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AiAssistanceTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Test
    void aiWorksWithoutApiKeyAndSuggestsClassificationAndKbArticles() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();

        mockMvc.perform(get("/api/ai/status").with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.externalLlmConfigured").value(false))
                .andExpect(jsonPath("$.mode").value("LOCAL_RETRIEVAL_ONLY"));

        mockMvc.perform(post("/api/ai/ticket-assist")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Corporate VPN disconnects on macOS",
                                "description", "VPN tunnel drops every 10 minutes during video calls"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.classification.suggestedCategoryName").value("VPN & Remote Access"))
                .andExpect(jsonPath("$.classification.requiresHumanReview").value(true))
                .andExpect(jsonPath("$.recommendedArticles[0].title")
                        .value("Fix Frequent Corporate VPN Disconnects on macOS"));
    }

    @Test
    void ragAssistantRespectsAuthorizationAndReportsInsufficientEvidenceHonestly() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        Ticket noahsTicket = ticketRepository.findByTicketNumber("RX-2026-000002").orElseThrow();

        // Employee cannot retrieve similar tickets for another employee's ticket
        mockMvc.perform(get("/api/ai/tickets/" + noahsTicket.getId() + "/similar")
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isForbidden());

        // Grounded answer cites published KB / authorized ticket and never leaks internal notes
        mockMvc.perform(post("/api/ai/rag/ask")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "question", "How do I fix macOS VPN disconnects?"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.grounded").value(true))
                .andExpect(jsonPath("$.citations.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.answer").value(org.hamcrest.Matchers.not(
                        org.hamcrest.Matchers.containsString("gw-west-02"))));

        // Unrelated query triggers honest insufficient-evidence response
        mockMvc.perform(post("/api/ai/rag/ask")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "question", "What is the cafeteria lunch menu for Mars orbit?"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.grounded").value(false))
                .andExpect(jsonPath("$.citations.length()").value(0))
                .andExpect(jsonPath("$.answer").value(
                        org.hamcrest.Matchers.containsString("Insufficient evidence")));
    }
}
