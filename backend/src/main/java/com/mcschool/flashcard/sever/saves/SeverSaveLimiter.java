package com.mcschool.flashcard.sever.saves;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Keeps one address from guessing the codes of others and from filling the disk. What an address has done within the last hour is
 * counted in memory and never written down.
 */
@Component
public class SeverSaveLimiter {

    enum Kind {
        NEW(12), WRONG_CODE(30), PUT(300);

        final int limit;

        Kind(int limit) { this.limit = limit; }
    }

    static final Duration WINDOW = Duration.ofHours(1);
    private static final int MANY = 10_000;

    private final Map<String, Deque<Instant>> done = new ConcurrentHashMap<>();
    private volatile Instant swept = Instant.EPOCH;

    /** Counts one more, or refuses it. */
    void count(Kind kind, String address) {
        if (!allow(kind, address, Instant.now())) throw tooOften();
    }

    /**
     * Opens a save with a code. The code counts as a wrong one until it has proved right, otherwise a thousand of them could be tried
     * at the same moment. Whoever has too many wrong ones behind him gets nothing any more, not even with a right one.
     */
    <T> Optional<T> open(String address, Supplier<Optional<T>> look) {
        count(Kind.WRONG_CODE, address);
        boolean wrong = false;
        try {
            Optional<T> found = look.get();
            wrong = found.isEmpty();
            return found;
        } finally {
            if (!wrong) takeBack(Kind.WRONG_CODE, address);
        }
    }

    boolean allow(Kind kind, String address, Instant now) {
        Instant from = now.minus(WINDOW);
        boolean[] free = {false};
        done.compute(key(kind, address), (key, known) -> {
            Deque<Instant> times = known == null ? new ArrayDeque<>() : known;
            while (!times.isEmpty() && times.peekFirst().isBefore(from)) times.pollFirst();
            free[0] = times.size() < kind.limit;
            if (free[0]) times.addLast(now);
            return times;
        });
        if (done.size() > MANY && swept.isBefore(now.minusSeconds(60))) {
            swept = now;
            for (String key : done.keySet()) {
                done.computeIfPresent(key, (any, times) -> times.peekLast().isBefore(from) ? null : times);
            }
        }
        return free[0];
    }

    private void takeBack(Kind kind, String address) {
        done.computeIfPresent(key(kind, address), (key, times) -> {
            times.pollLast();
            return times.isEmpty() ? null : times;
        });
    }

    int size() { return done.size(); }

    private static String key(Kind kind, String address) { return kind + " " + network(address); }

    /** One connection can have billions of IPv6 addresses. Of those only the first half counts, the network they belong to. */
    static String network(String address) {
        if (address == null) return "";
        // Only what is written like an IPv6 address, so that no name is ever looked up.
        if (address.indexOf(':') < 0 || !address.matches("[0-9a-fA-F:][0-9a-fA-F:.]*")) return address;
        try {
            InetAddress known = InetAddress.getByName(address);
            byte[] bytes = known.getAddress();
            return bytes.length == 16 ? HexFormat.of().formatHex(bytes, 0, 8) : known.getHostAddress();
        } catch (UnknownHostException ex) {
            return address;
        }
    }

    static ResponseStatusException tooOften() {
        return new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests, try again later");
    }
}
