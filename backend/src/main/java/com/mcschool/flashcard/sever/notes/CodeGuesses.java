package com.mcschool.flashcard.sever.notes;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import org.springframework.stereotype.Component;

/**
 * Nobody finds a pairing code by trying: as long as a code lives only so many are looked at, out of a hundred
 * million. They are counted for everybody together and not by address. Behind the proxies an address is either the
 * same for all visitors, and then one of them could keep the owner out, or one that anybody can make up. Every try
 * counts before the code is looked at, so a thousand at the same moment are not a way around it.
 */
@Component
public class CodeGuesses {

    /** As long as a code lives. */
    static final Duration WINDOW = Duration.ofHours(24);
    static final int ALTOGETHER = 5_000;

    private final Deque<Instant> tried = new ArrayDeque<>();

    /** Call before the code is looked at. False: enough, until there is a new code. */
    synchronized boolean mayTry(Instant now) {
        while (!tried.isEmpty() && tried.peekFirst().isBefore(now.minus(WINDOW))) tried.pollFirst();
        if (tried.size() >= ALTOGETHER) return false;
        tried.addLast(now);
        return true;
    }

    /** There is a new code, and nobody has guessed at that one yet. */
    synchronized void fresh() {
        tried.clear();
    }
}
