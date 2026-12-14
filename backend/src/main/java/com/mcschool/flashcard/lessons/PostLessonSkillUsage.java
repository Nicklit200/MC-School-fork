package com.mcschool.flashcard.lessons;

import java.math.BigDecimal;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** One analysis per instance. Only provider metadata and an opaque correlation ID reach the log. */
final class PostLessonSkillUsage {
    private static final Logger LOG = LoggerFactory.getLogger(PostLessonSkillUsage.class);
    private static final Pattern MODEL_ID = Pattern.compile("[a-zA-Z0-9][a-zA-Z0-9._:-]{0,255}");
    private static final Set<String> RESPONSE_STATES = Set.of(
            "completed", "incomplete", "failed", "cancelled", "queued", "in_progress");
    private static final Set<String> SERVICE_TIERS = Set.of("default", "priority", "fast", "ultrafast", "flex", "scale", "auto");

    private final UUID analysisId = UUID.randomUUID();
    private final SkillReviewPricing pricing;
    private final Set<String> models = new LinkedHashSet<>();
    private Counts total = new Counts(0L, 0L, 0L, 0L);
    private BigDecimal totalCost = BigDecimal.ZERO;
    private int attempts;

    PostLessonSkillUsage(SkillReviewPricing pricing) {
        this.pricing = pricing;
    }

    static String responseStatus(Object status) {
        return status instanceof String s && RESPONSE_STATES.contains(s) ? s : "unknown";
    }

    void record(int window, int attempt, int maxOutputTokens, String status, Map<?, ?> response) {
        String model = response.get("model") instanceof String s && MODEL_ID.matcher(s).matches() ? s : null;
        String tier = response.get("service_tier") instanceof String s && SERVICE_TIERS.contains(s) ? s : null;
        String incompleteReason = "none";
        if ("incomplete".equals(status)) {
            Object reason = map(response.get("incomplete_details")).get("reason");
            incompleteReason = "max_output_tokens".equals(reason) || "content_filter".equals(reason)
                    ? reason.toString() : "unknown";
        }
        Map<?, ?> usage = map(response.get("usage"));
        Map<?, ?> inputDetails = map(usage.get("input_tokens_details"));
        Map<?, ?> outputDetails = map(usage.get("output_tokens_details"));
        Counts counts = new Counts(tokens(usage.get("input_tokens")), tokens(usage.get("output_tokens")),
                tokens(outputDetails.get("reasoning_tokens")), tokens(inputDetails.get("cached_tokens")));
        BigDecimal cost = pricing.costUsd(model, tier, counts.input(), counts.cached(), counts.output(), inputDetails);
        attempts++;
        models.add(display(model));
        total = total.plus(counts);
        totalCost = totalCost == null || cost == null ? null : totalCost.add(cost);
        LOG.info("skill_review_attempt analysisId={} window={} attempt={} maxOutputTokens={} status={} incompleteReason={} model={} serviceTier={}"
                        + " inputTokens={} outputTokens={} reasoningTokens={} cachedInputTokens={} costUsd={}",
                analysisId, window, attempt, maxOutputTokens, status, incompleteReason, display(model), display(tier),
                display(counts.input()), display(counts.output()), display(counts.reasoning()), display(counts.cached()),
                dollars(cost));
    }

    void finish(String outcome) {
        LOG.info("skill_review_analysis analysisId={} status={} attempts={} models={}"
                        + " inputTokens={} outputTokens={} reasoningTokens={} cachedInputTokens={} costUsd={}",
                analysisId, outcome, attempts, String.join(",", models), display(total.input()),
                display(total.output()), display(total.reasoning()), display(total.cached()), dollars(totalCost));
    }

    private static Map<?, ?> map(Object value) {
        return value instanceof Map<?, ?> details ? details : Map.of();
    }

    static Long tokens(Object value) {
        // Jackson decodes integral JSON counts as Integer or Long. Reject malformed or out-of-range values.
        if (!(value instanceof Integer || value instanceof Long)) return null;
        long count = ((Number) value).longValue();
        return count >= 0 ? count : null;
    }

    private static String display(Object value) {
        return value == null ? "unknown" : value.toString();
    }

    private static String dollars(BigDecimal cost) {
        return cost == null ? "unknown" : cost.toPlainString();
    }

    private record Counts(Long input, Long output, Long reasoning, Long cached) {
        Counts plus(Counts other) {
            return new Counts(sum(input, other.input), sum(output, other.output),
                    sum(reasoning, other.reasoning), sum(cached, other.cached));
        }

        private static Long sum(Long a, Long b) {
            return a == null || b == null || a > Long.MAX_VALUE - b ? null : a + b;
        }
    }
}
