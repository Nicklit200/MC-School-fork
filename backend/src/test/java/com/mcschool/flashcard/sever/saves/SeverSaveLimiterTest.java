package com.mcschool.flashcard.sever.saves;

import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.NEW;
import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.PUT;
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
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class SeverSaveLimiterTest {

    private static final Instant NOON = Instant.parse("2027-01-01T12:00:00Z");
    private final SeverSaveLimiter limiter = new SeverSaveLimiter();

    private int allowed(SeverSaveLimiter.Kind kind, String address, int tries, Instant at) {
        int count = 0;
        for (int i = 0; i < tries; i++) if (limiter.allow(kind, address, at)) count++;
        return count;
    }

    @Test
    void eachKindHasItsOwnLimitForEachAddress() {
        assertThat(allowed(NEW, "203.0.113.1", 400, NOON)).isEqualTo(12);
        assertThat(allowed(PUT, "203.0.113.1", 400, NOON)).isEqualTo(300);
        assertThat(allowed(WRONG_CODE, "203.0.113.1", 400, NOON)).isEqualTo(30);
        assertThat(allowed(NEW, "203.0.113.2", 400, NOON)).isEqualTo(12);
        assertThat(allowed(NEW, null, 400, NOON)).isEqualTo(12);
    }

    @Test
    void anHourLaterThereIsRoomAgainAndOnlyForWhatIsAnHourOld() {
        assertThat(allowed(NEW, "a", 5, NOON)).isEqualTo(5);
        assertThat(allowed(NEW, "a", 20, NOON.plus(Duration.ofMinutes(40)))).isEqualTo(7);
        assertThat(allowed(NEW, "a", 20, NOON.plus(Duration.ofMinutes(61)))).isEqualTo(5);
        assertThat(allowed(NEW, "a", 20, NOON.plus(Duration.ofHours(3)))).isEqualTo(12);
    }

    @Test
    void rightCodesCostNothingAndWrongOnesShutTheDoorForRightOnesToo() {
        for (int i = 0; i < 200; i++) assertThat(limiter.open("a", () -> Optional.of("game"))).contains("game");
        for (int i = 0; i < 30; i++) assertThat(limiter.open("a", Optional::empty)).isEmpty();
        assertThatThrownBy(() -> limiter.open("a", () -> Optional.of("game")))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex -> assertThat(ex.getStatusCode().value()).isEqualTo(429));
        assertThat(limiter.open("b", () -> Optional.of("game"))).contains("game");
    }

    @Test
    void troubleOfTheDatabaseIsNotAWrongCode() {
        for (int i = 0; i < 100; i++) {
            assertThatThrownBy(() -> limiter.open("a", () -> { throw new IllegalStateException("away"); })).hasMessage("away");
        }
        assertThat(limiter.open("a", () -> Optional.of("game"))).contains("game");
    }

    /** A thousand guesses at the same moment are not more than thirty one after the other. */
    @Test
    void guessesAtTheSameMomentAreCountedBeforeTheyAreAnswered() throws Exception {
        AtomicInteger looked = new AtomicInteger(), refused = new AtomicInteger();
        CountDownLatch allRefusedOrWaiting = new CountDownLatch(100 - 30), over = new CountDownLatch(100);
        ExecutorService pool = Executors.newFixedThreadPool(100);
        for (int i = 0; i < 100; i++) {
            pool.execute(() -> {
                try {
                    limiter.open("a", () -> {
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
    void oneIpv6NetworkCountsAsOneAddress() {
        assertThat(allowed(NEW, "2001:db8:1:2::1", 10, NOON)).isEqualTo(10);
        assertThat(allowed(NEW, "2001:db8:1:2:aaaa:bbbb:cccc:dddd", 10, NOON)).isEqualTo(2);
        assertThat(allowed(NEW, "2001:db8:1:3::1", 20, NOON)).isEqualTo(12);
        assertThat(SeverSaveLimiter.network("::ffff:203.0.113.9")).isEqualTo("203.0.113.9");
        // Nothing of this is looked up by name.
        for (String other : new String[] {"203.0.113.9", "unknown", ":::::", "a:name.example", "fe80::1%eth0", "", "1:2"}) {
            assertThat(SeverSaveLimiter.network(other)).isEqualTo(other);
        }
    }

    @Test
    void oldAddressesAreForgotten() {
        for (int i = 0; i < 10_050; i++) limiter.allow(NEW, "address " + i, NOON);
        assertThat(limiter.size()).isGreaterThan(10_000);
        limiter.allow(NEW, "later", NOON.plus(Duration.ofMinutes(90)));
        assertThat(limiter.size()).isEqualTo(1);
        limiter.open("later", () -> Optional.of("game"));
        assertThat(limiter.size()).isEqualTo(1);
    }
}
