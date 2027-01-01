package com.mcschool.flashcard.sever.saves;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Keeps somebody from guessing the codes of others, from filling the disk and from wearing out the database. Nothing is counted by
 * address: behind the proxies of this site an address is either the same for all visitors, and then one child with wrong codes would
 * lock everybody out, or one that anybody can make up. So new games and wrong codes are counted for everybody together, with room for
 * a good day, and copies for the one game they belong to. Counted in memory and never written down.
 */
@Component
public class SeverSaveLimiter {

    enum Kind {
        /** New games of everybody together. */
        NEW(600, Duration.ofHours(1)),
        /** Codes that open nothing, of everybody together: one chance in two hundred million for each game there is, every day. */
        WRONG_CODE(5_000, Duration.ofHours(24)),
        /** Copies of everybody together. Whoever plays sends one a minute, so that is enough for more than three hundred at once. */
        PUT(20_000, Duration.ofHours(1)),
        /** Copies of one game, and how often it is asked for. */
        PUT_ONE(240, Duration.ofHours(1)), READ_ONE(600, Duration.ofHours(1));

        final int limit;
        final Duration window;

        Kind(int limit, Duration window) {
            this.limit = limit;
            this.window = window;
        }
    }

    /** So many since then. */
    private record Count(Instant from, int many) {}

    private static final int MANY = 10_000;

    private final Map<String, Count> counts = new ConcurrentHashMap<>();
    private volatile Instant swept = Instant.EPOCH;

    /** Counts one more of everybody, or refuses it. */
    void count(Kind kind) { count(kind, ""); }

    private void count(Kind kind, String game) {
        if (!allow(kind, game, Instant.now())) throw tooOften();
    }

    /**
     * Opens a game with its code. The code counts as a wrong one until it has proved right, otherwise a thousand of them could be tried
     * at the same moment. When there were too many wrong ones, nobody gets in with a code that he types, not even with a right one. But
     * whoever has had his code from here already (sealed, see {@link SeverSaveCode}) is not guessing: he goes on, whatever others do.
     */
    <T> Optional<T> open(Kind kind, String code, boolean sealed, Supplier<Optional<T>> look) {
        if (!sealed) count(Kind.WRONG_CODE);
        boolean wrong = false;
        try {
            count(kind, SeverSaveCode.hash(code));
            if (kind == Kind.PUT_ONE) count(Kind.PUT);
            Optional<T> found = look.get();
            wrong = found.isEmpty();
            return found;
        } finally {
            if (!sealed && !wrong) takeBack(Kind.WRONG_CODE);
        }
    }

    boolean allow(Kind kind, String game, Instant now) {
        boolean[] free = {false};
        counts.compute(key(kind, game), (key, known) -> {
            Count count = known == null || over(kind, known, now) ? new Count(now, 0) : known;
            free[0] = count.many() < kind.limit;
            return free[0] ? new Count(count.from(), count.many() + 1) : count;
        });
        if (counts.size() > MANY && swept.isBefore(now.minusSeconds(60))) {
            swept = now;
            for (String key : counts.keySet()) {
                Kind of = Kind.valueOf(key.substring(0, key.indexOf(' ')));
                counts.computeIfPresent(key, (any, count) -> over(of, count, now) ? null : count);
            }
        }
        return free[0];
    }

    private void takeBack(Kind kind) {
        counts.computeIfPresent(key(kind, ""), (key, count) -> new Count(count.from(), Math.max(0, count.many() - 1)));
    }

    private static boolean over(Kind kind, Count count, Instant now) { return !now.isBefore(count.from().plus(kind.window)); }

    int size() { return counts.size(); }

    private static String key(Kind kind, String game) { return kind + " " + game; }

    static ResponseStatusException tooOften() {
        return new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests, try again later");
    }
}
