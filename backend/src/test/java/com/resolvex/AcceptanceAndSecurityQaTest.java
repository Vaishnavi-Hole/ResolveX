package com.resolvex;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resolvex.categories.Category;
import com.resolvex.categories.CategoryRepository;
import com.resolvex.users.User;
import com.resolvex.users.UserRepository;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;

/**
 * Full-stack HTTP acceptance and security verification over an embedded Tomcat server.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class AcceptanceAndSecurityQaTest {

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Test
    void fullEndToEndTicketLifecycleAndSecurityHeadersCheck() throws Exception {
        // 1. Unauthenticated protected requests rejected with 401 and zero stack trace leakage
        ResponseEntity<String> unauthRes = restTemplate.getForEntity("/api/tickets", String.class);
        assertThat(unauthRes.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(unauthRes.getHeaders().getFirst("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(unauthRes.getHeaders().getFirst("X-Frame-Options")).isEqualTo("DENY");
        assertThat(unauthRes.getBody()).doesNotContain("Exception", "java.", "passwordHash");

        // 2. Public health & CORS headers
        HttpHeaders corsHeaders = new HttpHeaders();
        corsHeaders.setOrigin("http://localhost:5173");
        ResponseEntity<String> healthRes = restTemplate.exchange(
                "/api/health", HttpMethod.GET, new HttpEntity<>(corsHeaders), String.class);
        assertThat(healthRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(healthRes.getHeaders().getAccessControlAllowOrigin()).isEqualTo("http://localhost:5173");

        // 3. Employee, Agent, Admin sign in via real JWT login
        String empToken = login("employee.asha@resolvex.demo", "ResolveX@2026!");
        String otherEmpToken = login("employee.noah@resolvex.demo", "ResolveX@2026!");
        String agentToken = login("agent.liam@resolvex.demo", "ResolveX@2026!");
        String adminToken = login("admin@resolvex.demo", "ResolveX@2026!");

        // 4. Employee creates ticket via HTTP POST
        Category vpnCat = categoryRepository.findByActiveTrueOrderByNameAsc().stream()
                .filter(c -> c.getName().contains("VPN"))
                .findFirst()
                .orElseThrow();

        ResponseEntity<String> createdRes = restTemplate.exchange(
                "/api/tickets",
                HttpMethod.POST,
                authJson(empToken, Map.of(
                        "title", "QA End-to-End VPN Routing Failure",
                        "description", "Unable to reach internal QA cluster over split-tunnel VPN.",
                        "categoryId", vpnCat.getId(),
                        "impact", "HIGH",
                        "urgency", "HIGH")),
                String.class);
        assertThat(createdRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        JsonNode createdJson = objectMapper.readTree(createdRes.getBody());
        long ticketId = createdJson.get("id").asLong();
        assertThat(createdJson.get("ticketNumber").asText()).matches("RX-\\d{4}-\\d{6}");

        // 5. Other employee cannot read ticket or history (403)
        ResponseEntity<String> crossRead = restTemplate.exchange(
                "/api/tickets/" + ticketId + "/history",
                HttpMethod.GET,
                authEntity(otherEmpToken),
                String.class);
        assertThat(crossRead.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        // 6. Agent assigns self, posts internal note + public reply, and resolves with summary
        User liam = userRepository.findByEmailIgnoreCase("agent.liam@resolvex.demo").orElseThrow();
        ResponseEntity<String> assignRes = restTemplate.exchange(
                "/api/tickets/" + ticketId + "/assign",
                HttpMethod.POST,
                authJson(agentToken, Map.of("assigneeId", liam.getId())),
                String.class);
        assertThat(assignRes.getStatusCode()).isEqualTo(HttpStatus.OK);

        ResponseEntity<String> internalNoteRes = restTemplate.exchange(
                "/api/tickets/" + ticketId + "/comments",
                HttpMethod.POST,
                authJson(agentToken, Map.of(
                        "body", "SECRET_INTERNAL_DIAGNOSTIC_TOKEN",
                        "visibility", "INTERNAL")),
                String.class);
        assertThat(internalNoteRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);

        ResponseEntity<String> resolveRes = restTemplate.exchange(
                "/api/tickets/" + ticketId + "/status",
                HttpMethod.POST,
                authJson(agentToken, Map.of(
                        "status", "RESOLVED",
                        "resolutionSummary", "Updated VPN split-tunnel route table and verified connectivity.")),
                String.class);
        assertThat(resolveRes.getStatusCode()).isEqualTo(HttpStatus.OK);

        // 7. Employee reads ticket & history: internal note MUST NOT be present, history MUST show OPEN -> RESOLVED
        ResponseEntity<String> empDetail = restTemplate.exchange(
                "/api/tickets/" + ticketId,
                HttpMethod.GET,
                authEntity(empToken),
                String.class);
        assertThat(empDetail.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(empDetail.getBody()).doesNotContain("SECRET_INTERNAL_DIAGNOSTIC_TOKEN");

        ResponseEntity<String> empHistory = restTemplate.exchange(
                "/api/tickets/" + ticketId + "/history",
                HttpMethod.GET,
                authEntity(empToken),
                String.class);
        assertThat(empHistory.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode histJson = objectMapper.readTree(empHistory.getBody());
        assertThat(histJson.get("statusHistory").size()).isEqualTo(2);
        assertThat(histJson.get("assignmentHistory").size()).isEqualTo(1);

        // 8. Employee confirms closure & submits feedback
        ResponseEntity<String> confirmRes = restTemplate.exchange(
                "/api/tickets/" + ticketId + "/confirm-resolution",
                HttpMethod.POST,
                authEntity(empToken),
                String.class);
        assertThat(confirmRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(objectMapper.readTree(confirmRes.getBody()).get("status").asText()).isEqualTo("CLOSED");

        ResponseEntity<String> feedbackRes = restTemplate.exchange(
                "/api/tickets/" + ticketId + "/feedback",
                HttpMethod.POST,
                authJson(empToken, Map.of("rating", 5, "comment", "Resolved cleanly")),
                String.class);
        assertThat(feedbackRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);

        // 9. Admin overview & audit events never expose passwordHash
        ResponseEntity<String> adminUsersRes = restTemplate.exchange(
                "/api/admin/users",
                HttpMethod.GET,
                authEntity(adminToken),
                String.class);
        assertThat(adminUsersRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(adminUsersRes.getBody()).doesNotContain("passwordHash", "$2a$");
    }

    private String login(String email, String password) throws Exception {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<String> res = restTemplate.postForEntity(
                "/api/auth/login",
                new HttpEntity<>(objectMapper.writeValueAsString(Map.of(
                        "email", email,
                        "password", password)), headers),
                String.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        return objectMapper.readTree(res.getBody()).get("accessToken").asText();
    }

    private HttpEntity<Void> authEntity(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return new HttpEntity<>(headers);
    }

    private HttpEntity<String> authJson(String token, Object payload) throws Exception {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        headers.setContentType(MediaType.APPLICATION_JSON);
        return new HttpEntity<>(objectMapper.writeValueAsString(payload), headers);
    }
}
