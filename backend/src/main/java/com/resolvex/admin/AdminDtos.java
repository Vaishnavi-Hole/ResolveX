package com.resolvex.admin;

import com.resolvex.sla.TicketPriority;
import com.resolvex.users.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class AdminDtos {

    private AdminDtos() {
    }

    public record CreateUserRequest(
            @NotBlank(message = "Employee code is required.")
            @Size(min = 3, max = 32, message = "Employee code must be 3-32 characters.")
            String employeeCode,

            @NotBlank(message = "Full name is required.")
            @Size(min = 2, max = 120, message = "Full name must be 2-120 characters.")
            String fullName,

            @NotBlank(message = "Email is required.")
            @Email(message = "Enter a valid email address.")
            String email,

            @NotBlank(message = "Initial password is required.")
            @Size(min = 8, max = 72, message = "Password must be 8-72 characters.")
            String password,

            @NotNull(message = "Role is required.")
            UserRole role,

            @NotBlank(message = "Department is required.")
            @Size(min = 2, max = 80, message = "Department must be 2-80 characters.")
            String department) {
    }

    public record UpdateUserRequest(
            @Size(min = 2, max = 120, message = "Full name must be 2-120 characters.")
            String fullName,

            UserRole role,

            @Size(min = 2, max = 80, message = "Department must be 2-80 characters.")
            String department,

            Boolean active) {
    }

    public record AdminTeamDto(
            Long id,
            String name,
            String description,
            boolean active,
            List<TeamMemberSummary> members,
            Instant createdAt) {
    }

    public record TeamMemberSummary(
            Long id,
            String fullName,
            String email,
            UserRole role) {
    }

    public record CreateTeamRequest(
            @NotBlank(message = "Team name is required.")
            @Size(min = 2, max = 100, message = "Team name must be 2-100 characters.")
            String name,

            @Size(max = 255, message = "Description cannot exceed 255 characters.")
            String description) {
    }

    public record UpdateTeamRequest(
            @Size(min = 2, max = 100, message = "Team name must be 2-100 characters.")
            String name,

            @Size(max = 255, message = "Description cannot exceed 255 characters.")
            String description,

            Boolean active,

            List<Long> memberIds) {
    }

    public record UpsertCategoryRequest(
            @NotBlank(message = "Category name is required.")
            @Size(min = 2, max = 100, message = "Category name must be 2-100 characters.")
            String name,

            @Size(max = 255, message = "Description cannot exceed 255 characters.")
            String description,

            Long defaultTeamId,

            Boolean active) {
    }

    public record SlaPolicyDto(
            Long id,
            TicketPriority priority,
            int responseTargetMinutes,
            int resolutionTargetMinutes,
            boolean active,
            Instant updatedAt) {
    }

    public record UpdateSlaPolicyRequest(
            @Min(value = 15, message = "Response target must be at least 15 minutes.")
            int responseTargetMinutes,

            @Min(value = 30, message = "Resolution target must be at least 30 minutes.")
            int resolutionTargetMinutes,

            Boolean active) {
    }

    public record AuditEventDto(
            Long id,
            Long actorId,
            String actorName,
            String entityType,
            Long entityId,
            String action,
            String safeMetadata,
            Instant createdAt) {
    }
}
