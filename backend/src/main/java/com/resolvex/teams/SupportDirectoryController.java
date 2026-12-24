package com.resolvex.teams;

import com.resolvex.users.User;
import com.resolvex.users.UserRepository;
import com.resolvex.users.UserRole;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/support")
@PreAuthorize("hasAnyRole('AGENT', 'ADMIN')")
public class SupportDirectoryController {

    private final SupportTeamRepository supportTeamRepository;
    private final UserRepository userRepository;

    public SupportDirectoryController(
            SupportTeamRepository supportTeamRepository,
            UserRepository userRepository) {
        this.supportTeamRepository = supportTeamRepository;
        this.userRepository = userRepository;
    }

    @GetMapping("/teams")
    @Transactional(readOnly = true)
    public List<TeamSummaryDto> listActiveTeams() {
        return supportTeamRepository.findAll().stream()
                .filter(SupportTeam::isActive)
                .map(t -> new TeamSummaryDto(t.getId(), t.getName(), t.getDescription()))
                .toList();
    }

    @GetMapping("/agents")
    @Transactional(readOnly = true)
    public List<AgentOptionDto> listSupportAgents() {
        return userRepository.findAll().stream()
                .filter(u -> u.isActive()
                        && (u.getRole() == UserRole.AGENT || u.getRole() == UserRole.ADMIN))
                .map(u -> new AgentOptionDto(
                        u.getId(),
                        u.getFullName(),
                        u.getEmail(),
                        u.getRole(),
                        supportTeamRepository.findActiveTeamsByMemberId(u.getId())
                                .stream()
                                .map(SupportTeam::getId)
                                .toList()))
                .toList();
    }

    public record TeamSummaryDto(Long id, String name, String description) {
    }

    public record AgentOptionDto(
            Long id,
            String fullName,
            String email,
            UserRole role,
            List<Long> teamIds) {
    }
}
