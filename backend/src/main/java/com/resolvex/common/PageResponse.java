package com.resolvex.common;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/**
 * Consistent paginated API response wrapper.
 */
public record PageResponse<T>(
        List<T> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean last) {

    public static <S, T> PageResponse<T> from(Page<S> pageData, Function<S, T> mapper) {
        List<T> mapped = pageData.getContent().stream().map(mapper).toList();
        return new PageResponse<>(
                mapped,
                pageData.getNumber(),
                pageData.getSize(),
                pageData.getTotalElements(),
                pageData.getTotalPages(),
                pageData.isLast());
    }
}
