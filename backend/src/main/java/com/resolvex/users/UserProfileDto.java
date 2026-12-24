package com.resolvex.users;

import java.time.Instant;

public record UserProfileDto(
        Long id,
        String employeeCode,
        String fullName,
        String email,
        UserRole role,
        String department,
        boolean active,
        Instant createdAt) {

    public static UserProfileDto from(User user) {
        return new UserProfileDto(
                user.getId(),
                user.getEmployeeCode(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getDepartment(),
                user.isActive(),
                user.getCreatedAt());
    }
}
