package com.mcschool.flashcard.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class JwtPropertiesTest {
    @Test
    void theHostedSiteNeverSignsWithTheValueFromTheSourceCode() {
        String known = JwtProperties.KNOWN_INSECURE_SECRET;
        String hosted = JwtProperties.effective(known, "production");
        assertThat(hosted).isNotEqualTo(known).hasSizeGreaterThanOrEqualTo(32);
        assertThat(JwtProperties.effective(known, "production")).as("random every time").isNotEqualTo(hosted);
        assertThat(JwtProperties.effective(known, null)).as("local development stays as it is").isEqualTo(known);
        String own = "an-own-long-random-value-of-this-server";
        assertThat(JwtProperties.effective(own, "production")).isEqualTo(own);
    }
}
