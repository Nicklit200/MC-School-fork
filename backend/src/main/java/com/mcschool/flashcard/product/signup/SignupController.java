package com.mcschool.flashcard.product.signup;

import com.mcschool.flashcard.auth.dto.AuthResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Stundo: self sign-up for teachers. */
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
        String address = clientAddress(http.getHeader("X-Forwarded-For"), http.getRemoteAddr());
        if (!limiter.allow(address, Instant.now())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many sign-ups, try again later");
        }
        return signup.register(request);
    }

    /**
     * The visitor's address behind the hosting proxies. The host's edge replaces whatever
     * X-Forwarded-For a visitor sends with the address it saw, and each proxy after it appends
     * its own, so the first entry is the visitor. The last entries are proxies and are the
     * same for everybody: counting by them would make the limit one for all visitors.
     */
    static String clientAddress(String forwardedFor, String remoteAddress) {
        if (forwardedFor != null) {
            for (String hop : forwardedFor.split(",")) {
                String address = hop.trim();
                if (!address.isEmpty()) return address.length() > 64 ? address.substring(0, 64) : address;
            }
        }
        return remoteAddress;
    }
}
