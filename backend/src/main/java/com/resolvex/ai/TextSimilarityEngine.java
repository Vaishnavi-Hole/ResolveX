package com.resolvex.ai;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Deterministic token-based cosine similarity helper for local KB/ticket matching.
 */
@Component
public class TextSimilarityEngine {

    private static final Set<String> STOPWORDS = Set.of(
            "the", "and", "for", "with", "that", "this", "from", "when", "into",
            "are", "was", "were", "have", "has", "not", "can", "unable", "cannot",
            "issue", "problem", "help", "please", "error", "after", "before", "your");

    public Map<String, Integer> tokenizeFrequencies(String text) {
        Map<String, Integer> freq = new HashMap<>();
        if (text == null || text.isBlank()) {
            return freq;
        }
        String[] tokens = text.toLowerCase(Locale.ROOT).split("[^a-z0-9]+");
        for (String token : tokens) {
            if (token.length() < 2 || STOPWORDS.contains(token)) {
                continue;
            }
            freq.merge(token, 1, Integer::sum);
        }
        return freq;
    }

    public double cosineSimilarity(String queryText, String candidateText) {
        Map<String, Integer> q = tokenizeFrequencies(queryText);
        Map<String, Integer> d = tokenizeFrequencies(candidateText);
        if (q.isEmpty() || d.isEmpty()) {
            return 0.0;
        }

        Set<String> common = new HashSet<>(q.keySet());
        common.retainAll(d.keySet());
        if (common.isEmpty()) {
            return 0.0;
        }

        double dot = 0.0;
        for (String term : common) {
            dot += q.get(term) * d.get(term);
        }
        double normQ = magnitude(q);
        double normD = magnitude(d);
        if (normQ == 0.0 || normD == 0.0) {
            return 0.0;
        }
        return Math.round((dot / (normQ * normD)) * 1000.0) / 1000.0;
    }

    private double magnitude(Map<String, Integer> vector) {
        double sum = 0.0;
        for (int count : vector.values()) {
            sum += (double) count * count;
        }
        return Math.sqrt(sum);
    }
}
