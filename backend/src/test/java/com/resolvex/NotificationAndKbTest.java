package com.resolvex;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resolvex.auth.UserPrincipal;
import com.resolvex.categories.Category;
import com.resolvex.categories.CategoryRepository;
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
class NotificationAndKbTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Test
    void notificationsReachTargetedRecipientsAndIgnoreInternalNotes() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        User noah = userRepository.findByEmailIgnoreCase("employee.noah@resolvex.demo").orElseThrow();
        User liam = userRepository.findByEmailIgnoreCase("agent.liam@resolvex.demo").orElseThrow();
        User maya = userRepository.findByEmailIgnoreCase("agent.maya@resolvex.demo").orElseThrow();

        Category vpnCategory = categoryRepository.findByActiveTrueOrderByNameAsc().stream()
                .filter(c -> c.getName().contains("VPN"))
                .findFirst()
                .orElseThrow();

        String createdJson = mockMvc.perform(post("/api/tickets")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "VPN gateway timeout when connecting from home",
                                "description", "Tunnel fails after authentication handshake.",
                                "categoryId", vpnCategory.getId(),
                                "impact", "MEDIUM",
                                "urgency", "HIGH"))))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        long ticketId = objectMapper.readTree(createdJson).get("id").asLong();

        // Liam (Network & VPN team) got TICKET_CREATED; Maya & Noah did not
        mockMvc.perform(get("/api/notifications/unread-count").with(user(new UserPrincipal(liam))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(1));
        mockMvc.perform(get("/api/notifications/unread-count").with(user(new UserPrincipal(maya))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));
        mockMvc.perform(get("/api/notifications/unread-count").with(user(new UserPrincipal(noah))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));

        // Internal note by Liam must NOT notify Asha
        mockMvc.perform(post("/api/tickets/" + ticketId + "/comments")
                        .with(user(new UserPrincipal(liam)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Internal check on radius\",\"visibility\":\"INTERNAL\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/notifications/unread-count").with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));

        // Public reply & WAITING_FOR_EMPLOYEE transition DO notify Asha
        mockMvc.perform(post("/api/tickets/" + ticketId + "/comments")
                        .with(user(new UserPrincipal(liam)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Please share your VPN client version\",\"visibility\":\"PUBLIC\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/tickets/" + ticketId + "/status")
                        .with(user(new UserPrincipal(liam)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"WAITING_FOR_EMPLOYEE\"}"))
                .andExpect(status().isOk());

        String ashaNotifsBody = mockMvc.perform(get("/api/notifications")
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andReturn()
                .getResponse()
                .getContentAsString();
        JsonNode ashaNotifs = objectMapper.readTree(ashaNotifsBody).get("content");
        long notifId = ashaNotifs.get(0).get("id").asLong();

        // Noah cannot mark Asha's notification as read
        mockMvc.perform(patch("/api/notifications/" + notifId + "/read")
                        .with(user(new UserPrincipal(noah))))
                .andExpect(status().isForbidden());

        // Asha marks one read, then marks all read
        mockMvc.perform(patch("/api/notifications/" + notifId + "/read")
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true));

        mockMvc.perform(get("/api/notifications/unread-count").with(user(new UserPrincipal(asha))))
                .andExpect(jsonPath("$.unreadCount").value(1));

        mockMvc.perform(patch("/api/notifications/read-all")
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.updatedCount").value(1));

        mockMvc.perform(get("/api/notifications/unread-count").with(user(new UserPrincipal(asha))))
                .andExpect(jsonPath("$.unreadCount").value(0));
    }

    @Test
    void knowledgeBaseEnforcesSearchAndDraftVisibilityByRole() throws Exception {
        User asha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        User maya = userRepository.findByEmailIgnoreCase("agent.maya@resolvex.demo").orElseThrow();
        Category cat = categoryRepository.findByActiveTrueOrderByNameAsc().get(0);

        // Employee cannot create KB article
        mockMvc.perform(post("/api/knowledge-articles")
                        .with(user(new UserPrincipal(asha)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Unauthorized article",
                                "symptoms", "Symptoms text long enough",
                                "problem", "Problem text long enough",
                                "solution", "Solution text long enough",
                                "categoryId", cat.getId()))))
                .andExpect(status().isForbidden());

        // Agent creates a DRAFT article
        String draftBody = mockMvc.perform(post("/api/knowledge-articles")
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Internal Draft Dock Troubleshooting",
                                "symptoms", "Monitor flickers on USB-C dock",
                                "problem", "Old firmware v2.1 drops DisplayPort signal",
                                "solution", "Run approved dock firmware updater v3.2",
                                "categoryId", cat.getId(),
                                "status", "DRAFT"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        long draftId = objectMapper.readTree(draftBody).get("id").asLong();

        // Employee cannot see DRAFT article in search or by direct ID
        mockMvc.perform(get("/api/knowledge-articles")
                        .with(user(new UserPrincipal(asha)))
                        .param("q", "Dock"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(get("/api/knowledge-articles/" + draftId)
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isForbidden());

        // Agent sees DRAFT article and publishes it
        mockMvc.perform(get("/api/knowledge-articles")
                        .with(user(new UserPrincipal(maya)))
                        .param("q", "Dock"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));

        mockMvc.perform(patch("/api/knowledge-articles/" + draftId)
                        .with(user(new UserPrincipal(maya)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Published Dock Troubleshooting",
                                "symptoms", "Monitor flickers on USB-C dock",
                                "problem", "Old firmware v2.1 drops DisplayPort signal",
                                "solution", "Run approved dock firmware updater v3.2",
                                "categoryId", cat.getId(),
                                "status", "PUBLISHED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        mockMvc.perform(get("/api/knowledge-articles/" + draftId)
                        .with(user(new UserPrincipal(asha))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Published Dock Troubleshooting"));
    }
}
