package com.mcschool.flashcard.sever.saves;

import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.NEW;
import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.PUT;
import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.PUT_ONE;
import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.READ_ONE;
import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.WRONG_CODE;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class SeverSaveLimiterTest {

    private static final Instant NOON = Instant.parse("2027-01-01T12:00:00Z");
    private static final String MINE = "482913077561", HIS = "700100200300";
    private final SeverSaveLimiter limiter = new SeverSaveLimiter();

    private int allowed(SeverSaveLimiter.Kind kind, String game, int tries, Instant at) {
        int count = 0;
        for (int i = 0; i < tries; i++) if (limiter.allow(kind, game, at)) count++;
        return count;
    }

    private Optional<String> look(String code, boolean sealed) { return limiter.open(READ_ONE, code, sealed, () -> Optional.of("game")); }

    private Optional<String> guess() { return limiter.open(READ_ONE, "111111111111", false, Optional::empty); }

    private static void refused(ThrowingCallable what) {
        assertThatThrownBy(what).isInstanceOfSatisfying(ResponseStatusException.class, ex -> assertThat(ex.getStatusCode().value()).isEqualTo(429));
    }

    /** A whole school that begins on the same evening, and a whole school that plays. Nobody asks where somebody comes from. */
    @Test
    void thereIsRoomForAGoodDay() {
        assertThat(allowed(NEW, "", 1000, NOON)).isEqualTo(600);
        assertThat(allowed(PUT, "", 30_000, NOON)).isEqualTo(20_000);
        assertThat(allowed(WRONG_CODE, "", 6000, NOON)).isEqualTo(5000);
        assertThat(allowed(NEW, "", 1000, NOON.plus(Duration.ofMinutes(59)))).isZero();
        assertThat(allowed(NEW, "", 1000, NOON.plus(Duration.ofHours(1)))).isEqualTo(600);
        // Wrong codes are counted for a whole day.
        assertThat(allowed(WRONG_CODE, "", 10, NOON.plus(Duration.ofHours(23)))).isZero();
        assertThat(allowed(WRONG_CODE, "", 6000, NOON.plus(Duration.ofHours(24)))).isEqualTo(5000);
    }

    @Test
    void copiesAreCountedForTheGameTheyBelongTo() {
        for (int i = 0; i < 240; i++) assertThat(limiter.open(PUT_ONE, MINE, i % 2 == 0, () -> Optional.of("game"))).contains("game");
        refused(() -> limiter.open(PUT_ONE, MINE, true, () -> Optional.of("game")));
        refused(() -> limiter.open(PUT_ONE, MINE, false, () -> Optional.of("game")));
        assertThat(limiter.open(PUT_ONE, HIS, true, () -> Optional.of("game"))).contains("game");
        // To read it is something else.
        assertThat(look(MINE, true)).contains("game");
        for (int i = 0; i < 599; i++) look(MINE, true);
        refused(() -> look(MINE, true));
        assertThat(look(HIS, false)).contains("game");
        // Too often is no wrong code.
        for (int i = 0; i < 5000; i++) guess0();
        refused(this::guess);
    }

    private void guess0() {
        try {
            limiter.open(PUT_ONE, String.valueOf(Math.random()), false, Optional::empty);
        } catch (ResponseStatusException ex) {
            throw new AssertionError("refused too early", ex);
        }
    }

    @Test
    void rightCodesCostNothingAndNobodyWhoPlaysIsShutOutByTheWrongOnesOfOthers() {
        for (int i = 0; i < 500; i++) assertThat(look(MINE, false)).contains("game");
        for (int i = 0; i < 5000; i++) limiter.open(PUT_ONE, "code " + i, false, Optional::empty);
        // From now on nobody gets in with what he types.
        refused(() -> look(HIS, false));
        refused(this::guess);
        // Whoever has had his code from here goes on.
        assertThat(look(HIS, true)).contains("game");
        for (int i = 0; i < 100; i++) assertThat(limiter.open(PUT_ONE, HIS, true, () -> Optional.of("game"))).contains("game");
        refused(() -> look(HIS, false));
    }

    @Test
    void troubleOfTheDatabaseIsNotAWrongCode() {
        for (int i = 0; i < 5100; i++) {
            String code = "code " + i;
            assertThatThrownBy(() -> limiter.open(READ_ONE, code, false, () -> { throw new IllegalStateException("away"); })).hasMessage("away");
        }
        assertThat(look(MINE, false)).contains("game");
    }

    /** Many guesses at the same moment are not more than as many one after the other. */
    @Test
    void guessesAtTheSameMomentAreCountedBeforeTheyAreAnswered() throws Exception {
        for (int i = 0; i < 4970; i++) limiter.open(PUT_ONE, "code " + i, false, Optional::empty);
        AtomicInteger looked = new AtomicInteger(), refused = new AtomicInteger();
        CountDownLatch allRefusedOrWaiting = new CountDownLatch(100 - 30), over = new CountDownLatch(100);
        ExecutorService pool = Executors.newFixedThreadPool(100);
        for (int i = 0; i < 100; i++) {
            pool.execute(() -> {
                try {
                    limiter.open(READ_ONE, "111111111111", false, () -> {
                        looked.incrementAndGet();
                        try { allRefusedOrWaiting.await(); } catch (InterruptedException ex) { Thread.currentThread().interrupt(); }
                        return Optional.empty();
                    });
                } catch (ResponseStatusException ex) {
                    refused.incrementAndGet();
                    allRefusedOrWaiting.countDown();
                } finally {
                    over.countDown();
                }
            });
        }
        over.await();
        pool.shutdown();
        assertThat(looked).hasValue(30);
        assertThat(refused).hasValue(70);
    }

    @Test
    void whatIsOverIsForgottenAndNoCodeIsKept() {
        for (int i = 0; i < 10_050; i++) limiter.allow(PUT_ONE, "game " + i, NOON);
        assertThat(limiter.size()).isGreaterThan(10_000);
        limiter.allow(WRONG_CODE, "", NOON.plus(Duration.ofMinutes(30)));
        limiter.allow(NEW, "", NOON.plus(Duration.ofMinutes(90)));
        // The wrong codes are counted for longer than an hour.
        assertThat(limiter.size()).isEqualTo(2);
    }
}
