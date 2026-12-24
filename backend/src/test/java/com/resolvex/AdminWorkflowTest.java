package com.resolvex;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.resolvex.auth.UserPrincipal;
import com.resolvex.sla.SlaPolicy;
import com.resolvex.sla.SlaPolicyRepository;
import com.resolvex.sla.TicketPriority;
import com.resolvex.users.User;
import com.resolvex.users.UserRepository;
import java.util.List;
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
class AdminWorkflowTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SlaPolicyRepository slaPolicyRepository;

    @Test
    void nonAdminRolesAreBlockedFromAdminManagementEndpoints() throws Exception {
        User employee = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        User agent = userRepository.findByEmailIgnoreCase("agent.maya@resolvex.demo").orElseThrow();

        mockMvc.perform(get("/api/admin/users").with(user(new UserPrincipal(employee))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/sla-policies").with(user(new UserPrincipal(agent))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/users")
                        .with(user(new UserPrincipal(agent)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanCreateUpdateDeactivateUsersAndAuditEventsAreRecorded() throws Exception {
        User admin = userRepository.findByEmailIgnoreCase("admin@resolvex.demo").orElseThrow();

        // Admin cannot deactivate self
        mockMvc.perform(patch("/api/admin/users/" + admin.getId())
                        .with(user(new UserPrincipal(admin)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isBadRequest());

        String createPayload = objectMapper.writeValueAsString(Map.of(
                "employeeCode", "RX-EMP-099",
                "fullName", "Priya Nair",
                "email", "employee.priya@resolvex.demo",
                "password", "TempPass@2026!",
                "role", "EMPLOYEE",
                "department", "Legal"));

        String createdBody = mockMvc.perform(post("/api/admin/users")
                        .with(user(new UserPrincipal(admin)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("employee.priya@resolvex.demo"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andReturn()
                .getResponse()
                .getContentAsString();

        long newUserId = objectMapper.readTree(createdBody).get("id").asLong();

        mockMvc.perform(patch("/api/admin/users/" + newUserId)
                        .with(user(new UserPrincipal(admin)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"AGENT\",\"active\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("AGENT"))
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(get("/api/admin/audit-events").with(user(new UserPrincipal(admin))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));
    }

    @Test
    void adminCanManageTeamsCategoriesAndSlaPoliciesWithValidation() throws Exception {
        User admin = userRepository.findByEmailIgnoreCase("admin@resolvex.demo").orElseThrow();
        User agentMaya = userRepository.findByEmailIgnoreCase("agent.maya@resolvex.demo").orElseThrow();
        User employeeAsha = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();

        String teamRes = mockMvc.perform(post("/api/admin/teams")
                        .with(user(new UserPrincipal(admin)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Cloud Infrastructure\",\"description\":\"CI/CD and cloud tooling\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Cloud Infrastructure"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        long teamId = objectMapper.readTree(teamRes).get("id").asLong();

        // Adding an EMPLOYEE to a support team is rejected
        mockMvc.perform(patch("/api/admin/teams/" + teamId)
                        .with(user(new UserPrincipal(admin)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("memberIds", List.of(employeeAsha.getId())))))
                .andExpect(status().isBadRequest());

        // Adding an AGENT succeeds
        mockMvc.perform(patch("/api/admin/teams/" + teamId)
                        .with(user(new UserPrincipal(admin)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("memberIds", List.of(agentMaya.getId())))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.members.length()").value(1));

        // Create category mapped to new team
        mockMvc.perform(post("/api/admin/categories")
                        .with(user(new UserPrincipal(admin)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Cloud & DevOps",
                                "description", "Build runners and container registry",
                                "defaultTeamId", teamId))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.defaultTeamName").value("Cloud Infrastructure"));

        // SLA validation: resolution target < response target rejected
        SlaPolicy highPolicy = slaPolicyRepository.findByPriority(TicketPriority.HIGH).orElseThrow();
        mockMvc.perform(patch("/api/admin/sla-policies/" + highPolicy.getId())
                        .with(user(new UserPrincipal(admin)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"responseTargetMinutes\":240,\"resolutionTargetMinutes\":120,\"active\":true}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/admin/sla-policies/" + highPolicy.getId())
                        .with(user(new UserPrincipal(admin)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"responseTargetMinutes\":180,\"resolutionTargetMinutes\":480,\"active\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.responseTargetMinutes").value(180))
                .andExpect(jsonPath("$.resolutionTargetMinutes").value(480));
    }
}
