package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SkillReviewPricingTest {
    // Synthetic fixture rates, deliberately unrelated to any provider price list.
    private static final String MODEL = "test-model-snapshot";
    private static final String TIER = "default";
    private final SkillReviewPricing pricing = new SkillReviewPricing(MODEL, TIER,
            "1.5", "0.15", "3.2", "", "", "");

    @Test
    void cachedReadsAreSubtractedFromInputAndOutputIsBilledOnce() {
        assertThat(pricing.costUsd(MODEL, TIER, 1000L, 400L, 200L, Map.of()))
                .isEqualByComparingTo("0.00160");
        assertThat(pricing.costUsd(MODEL, TIER, 1L, 1L, 0L, Map.of()))
                .isEqualByComparingTo("0.00000015");
    }

    @Test
    void billsEachReportedCacheWriteOnceAtItsOwnRate() {
        var writePricing = new SkillReviewPricing(MODEL, TIER, "1.5", "0.15", "3.2", "2", "4", "");
        var details = Map.of("cache_write_tokens", 480,
                "cache_write_tokens_details", Map.of("ttl_30m_tokens", 400, "ttl_12h_tokens", 80));
        // 120 ordinary, 400 reads, 400 short writes, 80 long writes and 200 output.
        assertThat(writePricing.costUsd(MODEL, TIER, 1000L, 400L, 200L, details))
                .isEqualByComparingTo("0.00200");
        assertThat(pricing.costUsd(MODEL, TIER, 1000L, 400L, 200L, details)).isNull();
        assertThat(writePricing.costUsd(MODEL, TIER, 1000L, 400L, 200L, Map.of())).isNull();
        assertThat(writePricing.costUsd(MODEL, TIER, 1000L, 400L, 200L, Map.of("cache_write_tokens", 0)))
                .isEqualByComparingTo("0.00160");
    }

    @Test
    void anUnmatchedModelOrTierAndUnreportedOrInconsistentUsageHaveUnknownCost() {
        assertThat(pricing.costUsd("test-model", TIER, 100L, 0L, 50L, Map.of())).isNull();
        assertThat(pricing.costUsd(MODEL, "priority", 100L, 0L, 50L, Map.of())).isNull();
        assertThat(pricing.costUsd(null, TIER, 100L, 0L, 50L, Map.of())).isNull();
        assertThat(pricing.costUsd(MODEL, null, 100L, 0L, 50L, Map.of())).isNull();
        assertThat(pricing.costUsd(MODEL, TIER, 100L, null, 50L, Map.of())).isNull();
        assertThat(pricing.costUsd(MODEL, TIER, 100L, 101L, 50L, Map.of())).isNull();
        assertThat(pricing.costUsd(MODEL, TIER, 100L, 0L, -1L, Map.of())).isNull();
        assertThat(pricing.costUsd(MODEL, TIER, 100L, 0L, null, Map.of())).isNull();
        assertThat(pricing.costUsd(MODEL, TIER, 100L, 100L, 50L, Map.of("cache_write_tokens", 1))).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "-1", "unknown"})
    void missingOrInvalidRatesGiveUnknownCost(String rate) {
        var invalid = new SkillReviewPricing(MODEL, TIER, "1", rate, "3", "", "", "");
        assertThat(invalid.costUsd(MODEL, TIER, 10L, 2L, 3L, Map.of())).isNull();
    }

    @Test
    void onlyUsesTheRateWithinItsVerifiedInputBand() {
        var limited = new SkillReviewPricing(MODEL, TIER, "1.5", "0.15", "3.2", "", "", "1000");
        assertThat(limited.costUsd(MODEL, TIER, 1000L, 400L, 200L, Map.of())).isEqualByComparingTo("0.00160");
        assertThat(limited.costUsd(MODEL, TIER, 1001L, 400L, 200L, Map.of())).isNull();
    }
}
