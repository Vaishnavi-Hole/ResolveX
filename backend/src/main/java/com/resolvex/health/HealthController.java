package com.resolvex.health;

import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public health endpoint used for operational checks and frontend connectivity verification.
 */
@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final String serviceName;
    private final String serviceVersion;

    public HealthController(
            @Value("${spring.application.name:resolvex-api}") String serviceName,
            @Value("${resolvex.version:0.1.0}") String serviceVersion) {
        this.serviceName = serviceName;
        this.serviceVersion = serviceVersion;
    }

    @GetMapping
    public ResponseEntity<HealthResponse> checkHealth() {
        HealthResponse response = new HealthResponse(
                "UP",
                serviceName,
                serviceVersion,
                Instant.now());
        return ResponseEntity.ok(response);
    }

    public record HealthResponse(
            String status,
            String service,
            String version,
            Instant timestamp) {
    }
}
