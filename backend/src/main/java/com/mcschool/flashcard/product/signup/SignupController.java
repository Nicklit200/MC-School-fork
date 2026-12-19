package com.mcschool.flashcard.product.signup;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.auth.dto.AuthResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Stundo: self sign-up for teachers and the state of their free month. */
@RestController
@RequestMapping("/api/v1/auth")
public class SignupController {

    private final SignupService signup;
    private final SignupRateLimiter limiter;

    public SignupController(SignupService signup, SignupRateLimiter limiter) {
        this.signup = signup;
        this.limiter = limiter;
    }

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody SignupRequest request, HttpServletRequest http) {
        if (!limiter.allow(clientAddress(http), Instant.now())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many sign-ups, try again later");
        }
        return signup.register(request);
    }

    @GetMapping("/trial")
    public ResponseEntity<TrialStatus> trial(@AuthenticationPrincipal AuthenticatedUser caller) {
        return signup.trial(caller).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    private static String clientAddress(HttpServletRequest http) {
        String forwarded = http.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String[] hops = forwarded.split(",");
            return hops[hops.length - 1].trim();
        }
        return http.getRemoteAddr();
    }
}
