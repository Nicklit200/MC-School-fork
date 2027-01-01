package com.mcschool.flashcard.sever.notes;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import org.springframework.stereotype.Component;

/**
 * Nobody finds a pairing code by trying. Wrong ones are counted in memory for an hour: a few from one address, and
 * a good many from everywhere together, because whoever wants to can have a new address for every try. Every try
 * counts before the code is looked at, so a thousand at the same moment are not a way around it.
 */
@Component
public class CodeGuesses {

    static final Duration WINDOW = Duration.ofHours(1);
    static final int PER_ADDRESS = 10;
    static final int ALTOGETHER = 200;

    private record Guess(String address, Instant at) {}

    private final Deque<Guess> wrong = new ArrayDeque<>();

    /** Call before the code is looked at. False: enough for this hour. */
    synchronized boolean mayTry(String address, Instant now) {
        while (!wrong.isEmpty() && wrong.peekFirst().at().isBefore(now.minus(WINDOW))) wrong.pollFirst();
        if (wrong.size() >= ALTOGETHER
                || wrong.stream().filter(guess -> guess.address().equals(address)).count() >= PER_ADDRESS) {
            return false;
        }
        wrong.addLast(new Guess(address, now));
        return true;
    }

    /** The code was right: what this address got wrong on the way to it is forgotten. */
    synchronized void right(String address) {
        wrong.removeIf(guess -> guess.address().equals(address));
    }
}
