package com.mcschool.flashcard.auth;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Stops password guessing. Failed sign-ins are counted in memory per account and address, per
 * account from anywhere, and per address over all accounts. The limits are wide enough for a
 * family or a classroom behind one address. A correct password clears the count of that account
 * from that address, so somebody else's guesses do not lock out a pupil who signs in at home.
 */
@Component
public class LoginThrottle {

    static final Duration WINDOW = Duration.ofMinutes(15);
    static final int PER_ACCOUNT_AND_ADDRESS = 8;
    static final int PER_ADDRESS = 60;
    static final int PER_ACCOUNT = 40;

    /** Too many failures: the caller has to wait. Says nothing about whether the account exists. */
    public static class TooManyAttempts extends RuntimeException {
        public TooManyAttempts() {
            super("Too many failed sign-ins, try again later");
        }
    }

    private final Map<String, Deque<Instant>> failures = new ConcurrentHashMap<>();

    /** Call before the password is looked at. */
    public void check(String identifier, String address) {
        check(identifier, address, Instant.now());
    }

    void check(String identifier, String address, Instant now) {
        if (count(both(identifier, address), now) >= PER_ACCOUNT_AND_ADDRESS
                || count("address " + address, now) >= PER_ADDRESS
                || count("account " + normal(identifier), now) >= PER_ACCOUNT) {
            throw new TooManyAttempts();
        }
    }

    public void failed(String identifier, String address) {
        failed(identifier, address, Instant.now());
    }

    void failed(String identifier, String address, Instant now) {
        add(both(identifier, address), now);
        add("address " + address, now);
        add("account " + normal(identifier), now);
        if (failures.size() > 20_000) {
            failures.entrySet().removeIf(entry -> {
                synchronized (entry.getValue()) {
                    return entry.getValue().isEmpty() || entry.getValue().peekLast().isBefore(now.minus(WINDOW));
                }
            });
        }
    }

    public void succeeded(String identifier, String address) {
        failures.remove(both(identifier, address));
    }

    /**
     * The visitor's address behind the hosting proxies. The host's edge replaces what a visitor
     * sends as X-Forwarded-For with the address it saw, and each proxy after it appends its own.
     */
    public static String addressOf(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null) {
            for (String hop : forwarded.split(",")) {
                String address = hop.trim();
                if (!address.isEmpty()) return address.length() > 64 ? address.substring(0, 64) : address;
            }
        }
        return request.getRemoteAddr();
    }

    private int count(String key, Instant now) {
        Deque<Instant> times = failures.get(key);
        if (times == null) return 0;
        synchronized (times) {
            while (!times.isEmpty() && times.peekFirst().isBefore(now.minus(WINDOW))) times.pollFirst();
            return times.size();
        }
    }

    private void add(String key, Instant now) {
        Deque<Instant> times = failures.computeIfAbsent(key, any -> new ArrayDeque<>());
        synchronized (times) {
            times.addLast(now);
            // Never more than the widest limit needs.
            if (times.size() > PER_ADDRESS) times.pollFirst();
        }
    }

    private static String both(String identifier, String address) {
        return "both " + normal(identifier) + " " + address;
    }

    private static String normal(String identifier) {
        String value = identifier == null ? "" : identifier.trim().toLowerCase(Locale.ROOT);
        return value.length() > 200 ? value.substring(0, 200) : value;
    }
}
