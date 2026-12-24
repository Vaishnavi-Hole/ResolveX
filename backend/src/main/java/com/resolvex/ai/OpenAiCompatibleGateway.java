package com.resolvex.ai;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Optional OpenAI-compatible HTTP gateway gated by {@code AI_PROVIDER_API_KEY}.
 * Never throws to callers when unconfigured or when the remote provider fails.
 */
@Component
public class OpenAiCompatibleGateway implements AiProviderGateway {

    private static final Logger log = LoggerFactory.getLogger(OpenAiCompatibleGateway.class);

    private final String apiKey;
    private final String model;
    private final RestClient restClient;

    public OpenAiCompatibleGateway(
            @Value("${resolvex.ai.api-key:}") String apiKey,
            @Value("${resolvex.ai.base-url:https://api.openai.com/v1}") String baseUrl,
            @Value("${resolvex.ai.model:gpt-4o-mini}") String model) {
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.model = model;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(4));
        factory.setReadTimeout(Duration.ofSeconds(8));

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }

    @Override
    public boolean isConfigured() {
        return !apiKey.isBlank();
    }

    @Override
    public Optional<String> generateGroundedAnswer(String systemPrompt, String userPrompt) {
        if (!isConfigured()) {
            return Optional.empty();
        }
        try {
            Map<String, Object> body = Map.of(
                    "model", model,
                    "temperature", 0.2,
                    "messages", List.of(
                            Map.of("role", "system", "content", systemPrompt),
                            Map.of("role", "user", "content", userPrompt)));

            JsonNode response = restClient.post()
                    .uri("/chat/completions")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            if (response != null
                    && response.has("choices")
                    && response.get("choices").isArray()
                    && !response.get("choices").isEmpty()) {
                String content = response.get("choices")
                        .get(0)
                        .path("message")
                        .path("content")
                        .asText("");
                if (!content.isBlank()) {
                    return Optional.of(content.trim());
                }
            }
        } catch (Exception ex) {
            log.warn("External AI provider call failed; falling back to local retrieval: {}", ex.getMessage());
        }
        return Optional.empty();
    }
}
