package com.mcschool.flashcard.racer;

import com.anthropic.errors.AnthropicException;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.lessons.PostLessonHomeworkContentService;
import java.time.LocalDate;
import java.util.ArrayDeque;
import java.util.Map;
import java.util.concurrent.Semaphore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** The companion in Sever, open to the owner only, like the game itself.
 * Phrases and sound are passed on and not stored. */
@RestController
@RequestMapping("/api/v1/sever/buddy")
public class SeverBuddyController {
    private static final Logger log = LoggerFactory.getLogger(SeverBuddyController.class);
    static final int PER_MINUTE = 20, PER_DAY = 1500;

    private final SeverBuddyService mind;
    private final PostLessonHomeworkContentService speech;
    private final boolean ears;
    private final Limit thoughts = new Limit(), phrases = new Limit();

    public SeverBuddyController(SeverBuddyService mind, PostLessonHomeworkContentService speech,
                                @Value("${OPENAI_API_KEY:}") String speechKey) {
        this.mind = mind;
        this.speech = speech;
        this.ears = !speechKey.isBlank();
    }

    @GetMapping
    public Map<String, Boolean> has(@AuthenticationPrincipal AuthenticatedUser user) {
        RacerController.authorize(user);
        return Map.of("mind", mind.ready(), "ears", ears);
    }

    @PostMapping("/think")
    public ResponseEntity<SeverBuddyService.Answer> think(@AuthenticationPrincipal AuthenticatedUser user,
                                                          @RequestBody SeverBuddyService.Ask ask) {
        RacerController.authorize(user);
        if (!mind.ready()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        check(ask);
        thoughts.enter();
        try {
            return mind.think(ask).map(a -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(a))
                    .orElseGet(() -> ResponseEntity.noContent().build());
        } catch (AnthropicException e) {
            log.warn("Sever companion got no answer: {}", e.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        } finally {
            thoughts.leave();
        }
    }

    @PostMapping(value = "/hear", consumes = "multipart/form-data")
    public ResponseEntity<Map<String, String>> hear(@AuthenticationPrincipal AuthenticatedUser user,
                                                    @RequestParam("audio") MultipartFile audio) throws Exception {
        RacerController.authorize(user);
        // Twelve seconds of 16 kHz mono sound are under 400 KB.
        if (audio.isEmpty() || audio.getSize() > 1_000_000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        phrases.enter();
        try {
            return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("text", speech.transcribe(audio)));
        } finally {
            phrases.leave();
        }
    }

    static void check(SeverBuddyService.Ask a) {
        boolean ok = fits(a.text(), 300) && fits(a.name(), 20) && fits(a.kind(), 10) && fits(a.facts(), 14000)
                && a.brave() >= 0 && a.brave() <= 10 && a.chatty() >= 0 && a.chatty() <= 10
                && (a.log() == null || a.log().size() <= 10 && a.log().stream().allMatch(l -> l != null && fits(l.text(), 300)));
        if (!ok) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    private static boolean fits(String s, int max) { return s != null && !s.isBlank() && s.length() <= max; }

    /** One request at a time, and a ceiling so that a stuck microphone cannot run up a bill. */
    static class Limit {
        private final Semaphore one = new Semaphore(1);
        private final ArrayDeque<Long> recent = new ArrayDeque<>();
        private LocalDate day;
        private int today;

        void enter() {
            if (!one.tryAcquire()) throw new ResponseStatusException(HttpStatus.CONFLICT);
            long now = System.nanoTime();
            while (!recent.isEmpty() && now - recent.peek() > 60_000_000_000L) recent.poll();
            LocalDate date = LocalDate.now();
            if (!date.equals(day)) { day = date; today = 0; }
            if (recent.size() >= PER_MINUTE || today >= PER_DAY) {
                one.release();
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
            }
            recent.add(now);
            today++;
        }
        void leave() { one.release(); }
    }
}
