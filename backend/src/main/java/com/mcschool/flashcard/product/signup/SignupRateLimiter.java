package com.mcschool.flashcard.product.signup;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/** Keeps one address from creating accounts in bulk: a few sign-ups an hour, counted in memory. */
@Component
public class SignupRateLimiter {

    static final int LIMIT = 5;
    static final Duration WINDOW = Duration.ofHours(1);

    private final Map<String, Deque<Instant>> attempts = new ConcurrentHashMap<>();

    public boolean allow(String address, Instant now) {
        Deque<Instant> times = attempts.computeIfAbsent(address == null ? "" : address, key -> new ArrayDeque<>());
        synchronized (times) {
            Instant from = now.minus(WINDOW);
            while (!times.isEmpty() && times.peekFirst().isBefore(from)) times.pollFirst();
            if (times.size() >= LIMIT) return false;
            times.addLast(now);
        }
        if (attempts.size() > 10_000) {
            attempts.entrySet().removeIf(entry -> {
                synchronized (entry.getValue()) {
                    return entry.getValue().isEmpty() || entry.getValue().peekLast().isBefore(now.minus(WINDOW));
                }
            });
        }
        return true;
    }
}
