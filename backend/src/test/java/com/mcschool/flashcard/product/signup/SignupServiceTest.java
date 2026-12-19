package com.mcschool.flashcard.product.signup;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.auth.JwtService;
import com.mcschool.flashcard.auth.dto.AuthResponse;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.product.ProductMode;
import com.mcschool.flashcard.product.ProductProperties;
import com.mcschool.flashcard.users.Language;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class SignupServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-18T10:00:00Z");

    private final UserRepository users = mock(UserRepository.class);
    private final TeacherTrialRepository trials = mock(TeacherTrialRepository.class);
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final JwtService jwtService = mock(JwtService.class);

    private SignupService service(ProductMode mode) {
        return new SignupService(new ProductProperties(mode), users, trials, passwordEncoder, jwtService,
                Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @Test
    void signUpCreatesAnActiveTeacherWithAFreeMonth() {
        when(users.save(any(User.class))).thenAnswer(call -> call.getArgument(0));
        when(jwtService.generateToken(any(User.class))).thenReturn("token");
        when(jwtService.expiresAt("token")).thenReturn(NOW.plusSeconds(3600));

        AuthResponse response = service(ProductMode.STUNDO)
                .register(new SignupRequest("  Anna Lehrer ", " Anna@Example.com ", "Secret123!", "de"));

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(users).save(saved.capture());
        assertThat(saved.getValue().getRole()).isEqualTo(Role.TEACHER);
        assertThat(saved.getValue().getEmail()).isEqualTo("anna@example.com");
        assertThat(saved.getValue().getFullName()).isEqualTo("Anna Lehrer");
        assertThat(saved.getValue().getPreferredLanguage()).isEqualTo(Language.DE);
        assertThat(passwordEncoder.matches("Secret123!", saved.getValue().getPasswordHash())).isTrue();
        ArgumentCaptor<TeacherTrial> trial = ArgumentCaptor.forClass(TeacherTrial.class);
        verify(trials).save(trial.capture());
        assertThat(trial.getValue().getTrialEndsAt()).isEqualTo(Instant.parse("2027-01-17T10:00:00Z"));
        assertThat(response.accessToken()).isEqualTo("token");
        assertThat(response.user().email()).isEqualTo("anna@example.com");
    }

    @Test
    void signUpRefusesAnEmailThatIsTaken() {
        when(users.existsByEmail("anna@example.com")).thenReturn(true);

        assertThatThrownBy(() -> service(ProductMode.STUNDO)
                .register(new SignupRequest("Anna", "anna@example.com", "Secret123!", null)))
                .isInstanceOf(ConflictException.class);
        verify(users, never()).save(any());
    }

    @Test
    void theSchoolHasNoSelfSignUp() {
        assertThatThrownBy(() -> service(ProductMode.SCHOOL)
                .register(new SignupRequest("Anna", "anna@example.com", "Secret123!", null)))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(users, never()).save(any());
        verify(trials, never()).save(any());
    }

    @Test
    void trialCountsTheStartedDayAndExpires() {
        UUID id = UUID.randomUUID();
        AuthenticatedUser caller = new AuthenticatedUser(id, "anna@example.com", Role.TEACHER);
        when(trials.findById(id)).thenReturn(Optional.of(new TeacherTrial(id, NOW, NOW.plusSeconds(36 * 3600))));
        assertThat(service(ProductMode.STUNDO).trial(caller)).get()
                .satisfies(status -> {
                    assertThat(status.daysLeft()).isEqualTo(2);
                    assertThat(status.expired()).isFalse();
                });

        when(trials.findById(id)).thenReturn(Optional.of(new TeacherTrial(id, NOW, NOW.minusSeconds(1))));
        assertThat(service(ProductMode.STUNDO).trial(caller)).get()
                .satisfies(status -> {
                    assertThat(status.daysLeft()).isZero();
                    assertThat(status.expired()).isTrue();
                });
    }

    @Test
    void anAccountWithoutAFreePeriodHasNoTrial() {
        UUID id = UUID.randomUUID();
        when(trials.findById(id)).thenReturn(Optional.empty());
        assertThat(service(ProductMode.STUNDO).trial(new AuthenticatedUser(id, "x@example.com", Role.TEACHER))).isEmpty();
    }

    @Test
    void oneAddressCannotSignUpInBulk() {
        SignupRateLimiter limiter = new SignupRateLimiter();
        for (int i = 0; i < SignupRateLimiter.LIMIT; i++) assertThat(limiter.allow("1.2.3.4", NOW)).isTrue();
        assertThat(limiter.allow("1.2.3.4", NOW)).isFalse();
        assertThat(limiter.allow("5.6.7.8", NOW)).isTrue();
        assertThat(limiter.allow("1.2.3.4", NOW.plus(SignupRateLimiter.WINDOW).plusSeconds(1))).isTrue();
    }
}
