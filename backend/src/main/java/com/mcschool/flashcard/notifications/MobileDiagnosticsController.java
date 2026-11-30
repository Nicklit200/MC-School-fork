package com.mcschool.flashcard.notifications;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Authenticated, bounded technical events only: no credentials, URLs or lesson content. */
@RestController
@RequestMapping("/api/v1/mobile-diagnostics")
public class MobileDiagnosticsController {
    private static final Logger log = LoggerFactory.getLogger(MobileDiagnosticsController.class);
    private static final int MAX_PER_MINUTE = 120;
    private long windowMinute = -1;
    private int count;

    public enum Code {
        SESSION_UNAVAILABLE, WEB_PROCESS_TERMINATED, WEB_NETWORK_ERROR,
        WEB_HTTP_ERROR, WEB_READY_TIMEOUT, WEB_RENDER_ERROR, AUTH_REDIRECT
    }
    public enum Platform { IOS, ANDROID }

    public record Report(@NotNull Code code, @NotNull Platform platform,
                         @NotNull @Pattern(regexp = "[A-Za-z0-9._+\\-]{1,32}") String version) {}

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void report(@AuthenticationPrincipal AuthenticatedUser caller, @Valid @RequestBody Report report) {
        if (caller == null || !allowEvent()) return;
        log.warn("Mobile diagnostic code={} platform={} version={} role={}",
                report.code(), report.platform(), report.version(), caller.role());
    }

    private synchronized boolean allowEvent() {
        long minute = System.currentTimeMillis() / 60000L;
        if (windowMinute != minute) {
            windowMinute = minute;
            count = 0;
        }
        if (count >= MAX_PER_MINUTE) return false;
        count++;
        return true;
    }
}
