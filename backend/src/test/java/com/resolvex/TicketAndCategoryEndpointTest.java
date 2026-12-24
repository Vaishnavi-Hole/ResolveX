package com.resolvex;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.resolvex.auth.UserPrincipal;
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
class TicketAndCategoryEndpointTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Test
    void categoriesEndpointReturnsActiveSortedCategoriesForAuthenticatedUser() throws Exception {
        User employee = userRepository.findByEmailIgnoreCase("employee.asha@resolvex.demo").orElseThrow();
        mockMvc.perform(get("/api/categories").with(user(new UserPrincipal(employee))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5))
                .andExpect(jsonPath("$[0].name").value("Account & Access"));
    }

    @Test
    void ticketsEndpointReturnsPaginatedDtosForAdmin() throws Exception {
        User admin = userRepository.findByEmailIgnoreCase("admin@resolvex.demo").orElseThrow();
        mockMvc.perform(get("/api/tickets")
                        .with(user(new UserPrincipal(admin)))
                        .param("page", "0")
                        .param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content[0].ticketNumber").value("RX-2026-000003"));
    }

    @Test
    void missingTicketReturnsStructured404ErrorResponse() throws Exception {
        User agent = userRepository.findByEmailIgnoreCase("agent.maya@resolvex.demo").orElseThrow();
        mockMvc.perform(get("/api/tickets/99999").with(user(new UserPrincipal(agent))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"))
                .andExpect(jsonPath("$.message").value("Ticket not found with id: 99999"))
                .andExpect(jsonPath("$.path").value("/api/tickets/99999"));
    }
}
