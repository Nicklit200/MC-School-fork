package com.mcschool.flashcard.sever.saves;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.auth.LoginThrottle;
import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Opened;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Seen;
import com.mcschool.flashcard.users.Role;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** The game inside of the site, which only its owner has: his saved game comes back with his sign-in, without a code. */
@RestController
@RequestMapping("/api/v1/sever-save")
public class SeverSaveOwnerController {

    private final SeverSaveService saves;
    private final SeverSaveReader reader;
    private final SeverSaveLimiter limiter;

    public SeverSaveOwnerController(SeverSaveService saves, SeverSaveReader reader, SeverSaveLimiter limiter) {
        this.saves = saves;
        this.reader = reader;
        this.limiter = limiter;
    }

    /** The same people as in RacerController: for everybody else there is nothing here. */
    private static void authorize(AuthenticatedUser user) {
        if (user == null || !FullVersionTeachers.OWNER.equals(user.id()) || user.role() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    @GetMapping
    public ResponseEntity<Opened> mine(@AuthenticationPrincipal AuthenticatedUser user) {
        authorize(user);
        return saves.ofAccount(user.id()).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PutMapping
    public Seen bind(@AuthenticationPrincipal AuthenticatedUser user, HttpServletRequest request) {
        authorize(user);
        String code = reader.code(reader.body(request));
        if (code.isEmpty()) throw SeverSaveReader.notASave();
        return limiter.open(LoginThrottle.addressOf(request), () -> saves.bind(code, user.id()))
                .orElseThrow(SeverSaveController::unknown);
    }
}
