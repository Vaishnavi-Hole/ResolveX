package com.resolvex;

import static org.assertj.core.api.Assertions.assertThat;

import com.resolvex.categories.CategoryRepository;
import com.resolvex.kb.ArticleStatus;
import com.resolvex.kb.KnowledgeArticleRepository;
import com.resolvex.sla.SlaPolicyRepository;
import com.resolvex.sla.TicketPriority;
import com.resolvex.teams.SupportTeamRepository;
import com.resolvex.tickets.TicketCommentRepository;
import com.resolvex.tickets.TicketRepository;
import com.resolvex.users.User;
import com.resolvex.users.UserRepository;
import com.resolvex.users.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class FlywaySeedAndJpaValidationTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SupportTeamRepository supportTeamRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private SlaPolicyRepository slaPolicyRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private TicketCommentRepository ticketCommentRepository;

    @Autowired
    private KnowledgeArticleRepository knowledgeArticleRepository;

    @Test
    void flywaySeedsDemoRecordsAndEntitiesValidateCleanly() {
        assertThat(userRepository.count()).isEqualTo(5);
        assertThat(supportTeamRepository.count()).isEqualTo(4);
        assertThat(categoryRepository.count()).isEqualTo(5);
        assertThat(slaPolicyRepository.count()).isEqualTo(4);
        assertThat(ticketRepository.count()).isEqualTo(4);
        assertThat(ticketCommentRepository.count()).isEqualTo(4);
        assertThat(knowledgeArticleRepository.findByStatusOrderByUpdatedAtDesc(ArticleStatus.PUBLISHED))
                .hasSize(2);

        User agentLiam = userRepository.findByEmailIgnoreCase("agent.liam@resolvex.demo").orElseThrow();
        assertThat(agentLiam.getRole()).isEqualTo(UserRole.AGENT);
        assertThat(new BCryptPasswordEncoder().matches("ResolveX@2026!", agentLiam.getPasswordHash()))
                .isTrue();
        assertThat(supportTeamRepository.findActiveTeamsByMemberId(agentLiam.getId())).hasSize(2);

        assertThat(slaPolicyRepository.findByPriority(TicketPriority.CRITICAL))
                .get()
                .satisfies(policy -> {
                    assertThat(policy.getResponseTargetMinutes()).isEqualTo(60);
                    assertThat(policy.getResolutionTargetMinutes()).isEqualTo(240);
                });
    }
}
