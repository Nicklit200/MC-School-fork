package com.mcschool.flashcard.product.signup;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.auth.JwtService;
import com.mcschool.flashcard.auth.dto.AuthResponse;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.product.ProductProperties;
import com.mcschool.flashcard.users.Language;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Stundo only: a teacher creates their own account and starts a free month. The school has
 * no self sign-up, so every entry point answers "not found" there.
 */
@Service
public class SignupService {

    static final Duration FREE_PERIOD = Duration.ofDays(30);

    private final ProductProperties product;
    private final UserRepository users;
    private final TeacherTrialRepository trials;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final Clock clock;

    @Autowired
    public SignupService(ProductProperties product, UserRepository users, TeacherTrialRepository trials,
                         PasswordEncoder passwordEncoder, JwtService jwtService) {
        this(product, users, trials, passwordEncoder, jwtService, Clock.systemUTC());
    }

    SignupService(ProductProperties product, UserRepository users, TeacherTrialRepository trials,
                  PasswordEncoder passwordEncoder, JwtService jwtService, Clock clock) {
        this.product = product;
        this.users = users;
        this.trials = trials;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.clock = clock;
    }

    @Transactional
    public AuthResponse register(SignupRequest request) {
        requireStundo();
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmail(email)) {
            throw new ConflictException("An account with this email already exists");
        }
        User teacher = User.activeTeacher(request.fullName().trim(), email, null,
                passwordEncoder.encode(request.password()));
        language(request.language()).ifPresent(teacher::changeLanguage);
        teacher = users.save(teacher);
        Instant now = clock.instant();
        trials.save(new TeacherTrial(teacher.getId(), now, now.plus(FREE_PERIOD)));
        String token = jwtService.generateToken(teacher);
        return AuthResponse.bearer(token, jwtService.expiresAt(token), UserResponse.from(teacher));
    }

    /** Empty for an account without a free period (for example one the owner created). */
    @Transactional(readOnly = true)
    public Optional<TrialStatus> trial(AuthenticatedUser caller) {
        requireStundo();
        return trials.findById(caller.id()).map(trial -> TrialStatus.of(trial.getTrialEndsAt(), clock.instant()));
    }

    private void requireStundo() {
        if (!product.stundo()) throw new ResourceNotFoundException("Not found");
    }

    private static Optional<Language> language(String code) {
        if (code == null || code.isBlank()) return Optional.empty();
        try {
            return Optional.of(Language.valueOf(code.trim().toUpperCase(Locale.ROOT)));
        } catch (IllegalArgumentException unknown) {
            return Optional.empty();
        }
    }
}
