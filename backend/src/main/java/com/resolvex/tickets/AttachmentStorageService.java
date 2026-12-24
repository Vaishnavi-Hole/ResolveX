package com.resolvex.tickets;

import com.resolvex.common.BusinessRuleException;
import com.resolvex.common.ResourceNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Validates and stores ticket attachments in a configured local directory outside the repo.
 * Enforces extension allowlist, MIME-type allowlist, size bounds, and path traversal checks.
 */
@Service
public class AttachmentStorageService {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "png", "jpg", "jpeg", "pdf", "txt", "log", "csv");

    private static final Set<String> ALLOWED_MIME_TYPES = Set.of(
            "image/png",
            "image/jpeg",
            "application/pdf",
            "text/plain",
            "text/csv",
            "application/csv");

    private final Path uploadRoot;
    private final long maxBytes;

    public AttachmentStorageService(
            @Value("${resolvex.upload.dir:./uploads}") String uploadDir,
            @Value("${resolvex.upload.max-bytes:5242880}") long maxBytes) {
        this.uploadRoot = Path.of(uploadDir).toAbsolutePath().normalize();
        this.maxBytes = maxBytes;
    }

    public StoredAttachment store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessRuleException("Please choose a non-empty file to upload.");
        }
        if (file.getSize() > maxBytes) {
            throw new BusinessRuleException(
                    "Attachment exceeds the maximum allowed size of " + (maxBytes / (1024 * 1024)) + " MB.");
        }

        String rawName = file.getOriginalFilename() == null ? "attachment" : file.getOriginalFilename();
        String sanitizedOriginal = sanitizeFilename(rawName);
        String extension = extractExtension(sanitizedOriginal);

        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new BusinessRuleException(
                    "Unsupported file extension '." + extension
                            + "'. Allowed formats: PNG, JPG, PDF, TXT, LOG, CSV.");
        }

        String contentType = normalizeContentType(file.getContentType(), extension);
        if (!ALLOWED_MIME_TYPES.contains(contentType)) {
            throw new BusinessRuleException(
                    "Unsupported attachment content type: " + contentType);
        }

        String storageKey = UUID.randomUUID() + "." + extension;
        try {
            Files.createDirectories(uploadRoot);
            Path destination = resolveSafe(storageKey);
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, destination, StandardCopyOption.REPLACE_EXISTING);
            }
            return new StoredAttachment(sanitizedOriginal, storageKey, contentType, file.getSize());
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store ticket attachment.", ex);
        }
    }

    public Resource loadAsResource(String storageKey) {
        try {
            Path filePath = resolveSafe(storageKey);
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new ResourceNotFoundException("Attachment file could not be found.");
            }
            return resource;
        } catch (IOException ex) {
            throw new ResourceNotFoundException("Attachment file could not be read.");
        }
    }

    private Path resolveSafe(String storageKey) {
        Path resolved = uploadRoot.resolve(storageKey).normalize();
        if (!resolved.startsWith(uploadRoot)) {
            throw new BusinessRuleException("Invalid attachment storage key.");
        }
        return resolved;
    }

    private String sanitizeFilename(String rawName) {
        String baseName = Path.of(rawName).getFileName().toString().trim();
        if (baseName.isEmpty()) {
            return "attachment";
        }
        return baseName.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private String extractExtension(String filename) {
        int dotIdx = filename.lastIndexOf('.');
        if (dotIdx < 0 || dotIdx == filename.length() - 1) {
            throw new BusinessRuleException("Attachment must include a valid file extension.");
        }
        return filename.substring(dotIdx + 1).toLowerCase(Locale.ROOT);
    }

    private String normalizeContentType(String rawContentType, String extension) {
        if (rawContentType == null || rawContentType.isBlank()
                || "application/octet-stream".equalsIgnoreCase(rawContentType)) {
            return switch (extension) {
                case "png" -> "image/png";
                case "jpg", "jpeg" -> "image/jpeg";
                case "pdf" -> "application/pdf";
                case "csv" -> "text/csv";
                default -> "text/plain";
            };
        }
        int semicolonIdx = rawContentType.indexOf(';');
        String cleaned = semicolonIdx >= 0 ? rawContentType.substring(0, semicolonIdx) : rawContentType;
        return cleaned.trim().toLowerCase(Locale.ROOT);
    }

    public record StoredAttachment(
            String originalName,
            String storageKey,
            String mimeType,
            long sizeBytes) {
    }
}
