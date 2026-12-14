package com.mcschool.flashcard.lessons;

import java.math.BigDecimal;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** The operator's verified USD rates per million tokens for one model and service tier. */
@Component
final class SkillReviewPricing {
    private final String model;
    private final String tier;
    private final BigDecimal inputPrice;
    private final BigDecimal cachedPrice;
    private final BigDecimal outputPrice;
    private final BigDecimal write30mPrice;
    private final BigDecimal write12hPrice;
    private final boolean separateWritePricing;
    private final long maxInputTokens;

    SkillReviewPricing(
            @Value("${SKILL_REVIEW_PRICE_MODEL:}") String model,
            @Value("${SKILL_REVIEW_PRICE_SERVICE_TIER:}") String tier,
            @Value("${SKILL_REVIEW_INPUT_PRICE_USD_PER_MILLION:}") String input,
            @Value("${SKILL_REVIEW_CACHED_INPUT_PRICE_USD_PER_MILLION:}") String cached,
            @Value("${SKILL_REVIEW_OUTPUT_PRICE_USD_PER_MILLION:}") String output,
            @Value("${SKILL_REVIEW_CACHE_WRITE_30M_PRICE_USD_PER_MILLION:}") String write30m,
            @Value("${SKILL_REVIEW_CACHE_WRITE_12H_PRICE_USD_PER_MILLION:}") String write12h,
            @Value("${SKILL_REVIEW_PRICE_MAX_INPUT_TOKENS:}") String maxInputTokens) {
        this.model = model.strip();
        this.tier = tier.strip();
        this.inputPrice = price(input);
        this.cachedPrice = price(cached);
        this.outputPrice = price(output);
        this.write30mPrice = price(write30m);
        this.write12hPrice = price(write12h);
        this.separateWritePricing = !write30m.isBlank() || !write12h.isBlank();
        this.maxInputTokens = maxInputTokens.isBlank() ? Long.MAX_VALUE : parseLimit(maxInputTokens);
    }

    static SkillReviewPricing unconfigured() {
        return new SkillReviewPricing("", "", "", "", "", "", "", "");
    }

    /** Output already includes reasoning. Cached reads and writes are subsets of input. */
    BigDecimal costUsd(String actualModel, String actualTier, Long input, Long cached,
            Long output, Map<?, ?> inputDetails) {
        if (model.isEmpty() || tier.isEmpty() || "auto".equals(tier) || !model.equals(actualModel) || !tier.equals(actualTier)
                || inputPrice == null || cachedPrice == null || outputPrice == null
                || input == null || input < 0 || input > maxInputTokens || output == null || output < 0
                || cached == null || cached < 0 || cached > input) {
            return null;
        }
        long uncached = input - cached;
        BigDecimal inputCost = cachedPrice.multiply(BigDecimal.valueOf(cached));
        if (inputDetails.containsKey("cache_write_tokens") || inputDetails.containsKey("cache_write_tokens_details")) {
            Long writes = PostLessonSkillUsage.tokens(inputDetails.get("cache_write_tokens"));
            if (writes == null || writes > uncached) return null;
            BigDecimal writeCost = writeCost(writes, inputDetails.get("cache_write_tokens_details"));
            if (writeCost == null) return null;
            inputCost = inputCost.add(writeCost);
            uncached -= writes;
        } else if (separateWritePricing) {
            // This tariff bills cache writes separately, but the provider omitted the counts.
            return null;
        }
        return inputCost.add(inputPrice.multiply(BigDecimal.valueOf(uncached)))
                .add(outputPrice.multiply(BigDecimal.valueOf(output))).movePointLeft(6);
    }

    private BigDecimal writeCost(long writes, Object details) {
        if (writes == 0 && details == null) return BigDecimal.ZERO;
        if (!(details instanceof Map<?, ?> breakdown)) return null;
        Long shortWrites = PostLessonSkillUsage.tokens(breakdown.get("ttl_30m_tokens"));
        Long longWrites = PostLessonSkillUsage.tokens(breakdown.get("ttl_12h_tokens"));
        if (shortWrites == null || longWrites == null || shortWrites > writes || longWrites != writes - shortWrites
                || (shortWrites > 0 && write30mPrice == null) || (longWrites > 0 && write12hPrice == null)) {
            return null;
        }
        BigDecimal cost = shortWrites == 0 ? BigDecimal.ZERO : write30mPrice.multiply(BigDecimal.valueOf(shortWrites));
        return longWrites == 0 ? cost : cost.add(write12hPrice.multiply(BigDecimal.valueOf(longWrites)));
    }

    private static BigDecimal price(String text) {
        String decimal = text.strip();
        return decimal.matches("[0-9]+(?:\\.[0-9]+)?") ? new BigDecimal(decimal) : null;
    }

    private static long parseLimit(String text) {
        try {
            return Long.parseLong(text.strip());
        } catch (NumberFormatException ignored) {
            return -1;
        }
    }
}
