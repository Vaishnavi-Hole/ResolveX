package com.resolvex.categories;

public record CategoryDto(
        Long id,
        String name,
        String description,
        Long defaultTeamId,
        String defaultTeamName,
        boolean active) {

    public static CategoryDto from(Category category) {
        return new CategoryDto(
                category.getId(),
                category.getName(),
                category.getDescription(),
                category.getDefaultTeam() != null ? category.getDefaultTeam().getId() : null,
                category.getDefaultTeam() != null ? category.getDefaultTeam().getName() : null,
                category.isActive());
    }
}
