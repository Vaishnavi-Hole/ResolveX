package com.resolvex.admin;

import com.resolvex.admin.AdminDtos.AdminTeamDto;
import com.resolvex.admin.AdminDtos.AuditEventDto;
import com.resolvex.admin.AdminDtos.CreateTeamRequest;
import com.resolvex.admin.AdminDtos.CreateUserRequest;
import com.resolvex.admin.AdminDtos.SlaPolicyDto;
import com.resolvex.admin.AdminDtos.TeamMemberSummary;
import com.resolvex.admin.AdminDtos.UpdateSlaPolicyRequest;
import com.resolvex.admin.AdminDtos.UpdateTeamRequest;
import com.resolvex.admin.AdminDtos.UpdateUserRequest;
import com.resolvex.admin.AdminDtos.UpsertCategoryRequest;
import com.resolvex.auth.UserPrincipal;
import com.resolvex.categories.Category;
import com.resolvex.categories.CategoryDto;
import com.resolvex.categories.CategoryRepository;
import com.resolvex.common.BusinessRuleException;
import com.resolvex.common.ConflictException;
import com.resolvex.common.PageResponse;
import com.resolvex.common.ResourceNotFoundException;
import com.resolvex.sla.SlaPolicy;
import com.resolvex.sla.SlaPolicyRepository;
import com.resolvex.teams.SupportTeam;
import com.resolvex.teams.SupportTeamRepository;
import com.resolvex.users.User;
import com.resolvex.users.UserProfileDto;
import com.resolvex.users.UserRepository;
import com.resolvex.users.UserRole;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminManagementService {

    private final UserRepository userRepository;
    private final SupportTeamRepository teamRepository;
    private final CategoryRepository categoryRepository;
    private final SlaPolicyRepository slaPolicyRepository;
    private final AuditEventRepository auditEventRepository;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;

    public AdminManagementService(
            UserRepository userRepository,
            SupportTeamRepository teamRepository,
            CategoryRepository categoryRepository,
            SlaPolicyRepository slaPolicyRepository,
            AuditEventRepository auditEventRepository,
            AuditService auditService,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.teamRepository = teamRepository;
        this.categoryRepository = categoryRepository;
        this.slaPolicyRepository = slaPolicyRepository;
        this.auditEventRepository = auditEventRepository;
        this.auditService = auditService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<UserProfileDto> listUsers() {
        return userRepository.findAll().stream()
                .sorted(Comparator.comparing(User::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(UserProfileDto::from)
                .toList();
    }

    @Transactional
    public UserProfileDto createUser(UserPrincipal caller, CreateUserRequest request) {
        String email = request.email().trim().toLowerCase();
        String code = request.employeeCode().trim().toUpperCase();

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("A user with email '" + email + "' already exists.");
        }
        if (userRepository.existsByEmployeeCodeIgnoreCase(code)) {
            throw new ConflictException("Employee code '" + code + "' is already in use.");
        }

        User actor = loadActor(caller.getId());
        User user = new User();
        user.setEmployeeCode(code);
        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(request.role());
        user.setDepartment(request.department().trim());
        user.setActive(true);

        User saved = userRepository.save(user);
        auditService.record(
                actor,
                "USER",
                saved.getId(),
                "CREATED",
                "role=" + saved.getRole() + ",code=" + saved.getEmployeeCode());

        return UserProfileDto.from(saved);
    }

    @Transactional
    public UserProfileDto updateUser(UserPrincipal caller, Long userId, UpdateUserRequest request) {
        User actor = loadActor(caller.getId());
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        if (target.getId().equals(actor.getId())) {
            if (Boolean.FALSE.equals(request.active())) {
                throw new BusinessRuleException("Administrators cannot deactivate their own account.");
            }
            if (request.role() != null && request.role() != UserRole.ADMIN) {
                throw new BusinessRuleException("Administrators cannot remove their own ADMIN role.");
            }
        }

        if (request.fullName() != null && !request.fullName().isBlank()) {
            target.setFullName(request.fullName().trim());
        }
        if (request.department() != null && !request.department().isBlank()) {
            target.setDepartment(request.department().trim());
        }
        if (request.role() != null) {
            target.setRole(request.role());
        }
        if (request.active() != null) {
            target.setActive(request.active());
        }

        User saved = userRepository.save(target);
        auditService.record(
                actor,
                "USER",
                saved.getId(),
                "UPDATED",
                "role=" + saved.getRole() + ",active=" + saved.isActive());

        return UserProfileDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<AdminTeamDto> listTeams() {
        return teamRepository.findAll().stream()
                .sorted(Comparator.comparing(SupportTeam::getName, String.CASE_INSENSITIVE_ORDER))
                .map(this::toTeamDto)
                .toList();
    }

    @Transactional
    public AdminTeamDto createTeam(UserPrincipal caller, CreateTeamRequest request) {
        String name = request.name().trim();
        if (teamRepository.findByNameIgnoreCase(name).isPresent()) {
            throw new ConflictException("Support team '" + name + "' already exists.");
        }

        User actor = loadActor(caller.getId());
        SupportTeam team = new SupportTeam();
        team.setName(name);
        team.setDescription(request.description() != null ? request.description().trim() : null);
        team.setActive(true);

        SupportTeam saved = teamRepository.save(team);
        auditService.record(actor, "SUPPORT_TEAM", saved.getId(), "CREATED", "name=" + saved.getName());
        return toTeamDto(saved);
    }

    @Transactional
    public AdminTeamDto updateTeam(UserPrincipal caller, Long teamId, UpdateTeamRequest request) {
        User actor = loadActor(caller.getId());
        SupportTeam team = teamRepository.findById(teamId)
                .orElseThrow(() -> new ResourceNotFoundException("Support team not found with id: " + teamId));

        if (request.name() != null && !request.name().isBlank()) {
            String nextName = request.name().trim();
            teamRepository.findByNameIgnoreCase(nextName)
                    .filter(existing -> !existing.getId().equals(teamId))
                    .ifPresent(existing -> {
                        throw new ConflictException("Support team '" + nextName + "' already exists.");
                    });
            team.setName(nextName);
        }
        if (request.description() != null) {
            team.setDescription(request.description().trim());
        }
        if (request.active() != null) {
            team.setActive(request.active());
        }
        if (request.memberIds() != null) {
            Set<User> nextMembers = new HashSet<>();
            for (Long memberId : request.memberIds()) {
                User member = userRepository.findById(memberId)
                        .orElseThrow(() -> new BusinessRuleException("Member user not found: " + memberId));
                if (member.getRole() == UserRole.EMPLOYEE) {
                    throw new BusinessRuleException(
                            "Only Support Agents or Admins can be added to a support team.");
                }
                nextMembers.add(member);
            }
            team.getMembers().clear();
            team.getMembers().addAll(nextMembers);
        }

        SupportTeam saved = teamRepository.save(team);
        auditService.record(
                actor,
                "SUPPORT_TEAM",
                saved.getId(),
                "UPDATED",
                "active=" + saved.isActive() + ",members=" + saved.getMembers().size());
        return toTeamDto(saved);
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> listAllCategories() {
        return categoryRepository.findAll().stream()
                .sorted(Comparator.comparing(Category::getName, String.CASE_INSENSITIVE_ORDER))
                .map(CategoryDto::from)
                .toList();
    }

    @Transactional
    public CategoryDto createCategory(UserPrincipal caller, UpsertCategoryRequest request) {
        String name = request.name().trim();
        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw new ConflictException("Category '" + name + "' already exists.");
        }

        User actor = loadActor(caller.getId());
        Category category = new Category();
        applyCategoryFields(category, request);
        if (request.active() == null) {
            category.setActive(true);
        }

        Category saved = categoryRepository.save(category);
        auditService.record(actor, "CATEGORY", saved.getId(), "CREATED", "name=" + saved.getName());
        return CategoryDto.from(saved);
    }

    @Transactional
    public CategoryDto updateCategory(
            UserPrincipal caller, Long categoryId, UpsertCategoryRequest request) {
        User actor = loadActor(caller.getId());
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + categoryId));

        String nextName = request.name().trim();
        categoryRepository.findAll().stream()
                .filter(c -> !c.getId().equals(categoryId) && c.getName().equalsIgnoreCase(nextName))
                .findFirst()
                .ifPresent(c -> {
                    throw new ConflictException("Category '" + nextName + "' already exists.");
                });

        applyCategoryFields(category, request);
        Category saved = categoryRepository.save(category);
        auditService.record(
                actor,
                "CATEGORY",
                saved.getId(),
                "UPDATED",
                "name=" + saved.getName() + ",active=" + saved.isActive());
        return CategoryDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<SlaPolicyDto> listSlaPolicies() {
        return slaPolicyRepository.findAll().stream()
                .sorted(Comparator.comparingInt(p -> p.getPriority().ordinal()))
                .map(p -> new SlaPolicyDto(
                        p.getId(),
                        p.getPriority(),
                        p.getResponseTargetMinutes(),
                        p.getResolutionTargetMinutes(),
                        p.isActive(),
                        p.getUpdatedAt()))
                .toList();
    }

    @Transactional
    public SlaPolicyDto updateSlaPolicy(
            UserPrincipal caller, Long policyId, UpdateSlaPolicyRequest request) {
        if (request.resolutionTargetMinutes() < request.responseTargetMinutes()) {
            throw new BusinessRuleException(
                    "Resolution target must be greater than or equal to response target.");
        }

        User actor = loadActor(caller.getId());
        SlaPolicy policy = slaPolicyRepository.findById(policyId)
                .orElseThrow(() -> new ResourceNotFoundException("SLA policy not found with id: " + policyId));

        policy.setResponseTargetMinutes(request.responseTargetMinutes());
        policy.setResolutionTargetMinutes(request.resolutionTargetMinutes());
        if (request.active() != null) {
            policy.setActive(request.active());
        }

        SlaPolicy saved = slaPolicyRepository.save(policy);
        auditService.record(
                actor,
                "SLA_POLICY",
                saved.getId(),
                "UPDATED",
                "priority=" + saved.getPriority()
                        + ",respMin=" + saved.getResponseTargetMinutes()
                        + ",resMin=" + saved.getResolutionTargetMinutes());

        return new SlaPolicyDto(
                saved.getId(),
                saved.getPriority(),
                saved.getResponseTargetMinutes(),
                saved.getResolutionTargetMinutes(),
                saved.isActive(),
                saved.getUpdatedAt());
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditEventDto> listAuditEvents(int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Page<AuditEvent> events = auditEventRepository.findAllByOrderByCreatedAtDesc(
                PageRequest.of(safePage, safeSize));
        return PageResponse.from(events, e -> new AuditEventDto(
                e.getId(),
                e.getActor() != null ? e.getActor().getId() : null,
                e.getActor() != null ? e.getActor().getFullName() : "System",
                e.getEntityType(),
                e.getEntityId(),
                e.getAction(),
                e.getSafeMetadata(),
                e.getCreatedAt()));
    }

    private void applyCategoryFields(Category category, UpsertCategoryRequest request) {
        category.setName(request.name().trim());
        category.setDescription(request.description() != null ? request.description().trim() : null);
        if (request.defaultTeamId() != null) {
            SupportTeam team = teamRepository.findById(request.defaultTeamId())
                    .orElseThrow(() -> new BusinessRuleException("Selected default team does not exist."));
            category.setDefaultTeam(team);
        } else {
            category.setDefaultTeam(null);
        }
        if (request.active() != null) {
            category.setActive(request.active());
        }
    }

    private AdminTeamDto toTeamDto(SupportTeam team) {
        List<TeamMemberSummary> members = team.getMembers().stream()
                .sorted(Comparator.comparing(User::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(u -> new TeamMemberSummary(u.getId(), u.getFullName(), u.getEmail(), u.getRole()))
                .toList();
        return new AdminTeamDto(
                team.getId(),
                team.getName(),
                team.getDescription(),
                team.isActive(),
                members,
                team.getCreatedAt());
    }

    private User loadActor(Long actorId) {
        return userRepository.findById(actorId)
                .orElseThrow(() -> new ResourceNotFoundException("Actor user not found."));
    }
}
