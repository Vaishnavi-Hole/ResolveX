package com.resolvex.admin;

import com.resolvex.admin.AdminDtos.AdminTeamDto;
import com.resolvex.admin.AdminDtos.AuditEventDto;
import com.resolvex.admin.AdminDtos.CreateTeamRequest;
import com.resolvex.admin.AdminDtos.CreateUserRequest;
import com.resolvex.admin.AdminDtos.SlaPolicyDto;
import com.resolvex.admin.AdminDtos.UpdateSlaPolicyRequest;
import com.resolvex.admin.AdminDtos.UpdateTeamRequest;
import com.resolvex.admin.AdminDtos.UpdateUserRequest;
import com.resolvex.admin.AdminDtos.UpsertCategoryRequest;
import com.resolvex.auth.UserPrincipal;
import com.resolvex.categories.CategoryDto;
import com.resolvex.common.PageResponse;
import com.resolvex.users.UserProfileDto;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminManagementController {

    private final AdminManagementService adminService;

    public AdminManagementController(AdminManagementService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/users")
    public List<UserProfileDto> listUsers() {
        return adminService.listUsers();
    }

    @PostMapping("/users")
    public ResponseEntity<UserProfileDto> createUser(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateUserRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminService.createUser(principal, request));
    }

    @PatchMapping("/users/{id}")
    public UserProfileDto updateUser(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRequest request) {
        return adminService.updateUser(principal, id, request);
    }

    @GetMapping("/teams")
    public List<AdminTeamDto> listTeams() {
        return adminService.listTeams();
    }

    @PostMapping("/teams")
    public ResponseEntity<AdminTeamDto> createTeam(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateTeamRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminService.createTeam(principal, request));
    }

    @PatchMapping("/teams/{id}")
    public AdminTeamDto updateTeam(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateTeamRequest request) {
        return adminService.updateTeam(principal, id, request);
    }

    @GetMapping("/categories")
    public List<CategoryDto> listAllCategories() {
        return adminService.listAllCategories();
    }

    @PostMapping("/categories")
    public ResponseEntity<CategoryDto> createCategory(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpsertCategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminService.createCategory(principal, request));
    }

    @PatchMapping("/categories/{id}")
    public CategoryDto updateCategory(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpsertCategoryRequest request) {
        return adminService.updateCategory(principal, id, request);
    }

    @GetMapping("/sla-policies")
    public List<SlaPolicyDto> listSlaPolicies() {
        return adminService.listSlaPolicies();
    }

    @PatchMapping("/sla-policies/{id}")
    public SlaPolicyDto updateSlaPolicy(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateSlaPolicyRequest request) {
        return adminService.updateSlaPolicy(principal, id, request);
    }

    @GetMapping("/audit-events")
    public PageResponse<AuditEventDto> listAuditEvents(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return adminService.listAuditEvents(page, size);
    }
}
