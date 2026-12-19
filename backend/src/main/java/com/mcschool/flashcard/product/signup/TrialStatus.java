package com.mcschool.flashcard.product.signup;

import java.time.Duration;
import java.time.Instant;

/** What the cabinet shows about the free month. {@code daysLeft} counts the started day. */
public record TrialStatus(Instant trialEndsAt, long daysLeft, boolean expired) {

    static TrialStatus of(Instant trialEndsAt, Instant now) {
        boolean expired = !trialEndsAt.isAfter(now);
        long seconds = Duration.between(now, trialEndsAt).getSeconds();
        long daysLeft = expired ? 0 : (seconds + 86_399) / 86_400;
        return new TrialStatus(trialEndsAt, daysLeft, expired);
    }
}
