package com.resolvex.ai;

import java.util.Optional;

public interface AiProviderGateway {

    boolean isConfigured();

    Optional<String> generateGroundedAnswer(String systemPrompt, String userPrompt);
}
