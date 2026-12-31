package com.mcschool.flashcard.auth;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.mcschool.flashcard.auth.LoginThrottle.TooManyAttempts;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class LoginThrottleTest {
    private final LoginThrottle throttle = new LoginThrottle();
    private final Instant now = Instant.parse("2026-12-31T10:00:00Z");

    private void fail(String account, String address, int times) {
        for (int i = 0; i < times; i++) throttle.failed(account, address, now);
    }

    @Test
    void guessingOneAccountStopsAndOpensAgainLater() {
        fail("Anna", "1.1.1.1", LoginThrottle.PER_ACCOUNT_AND_ADDRESS - 1);
        assertThatCode(() -> throttle.check("anna", "1.1.1.1", now)).doesNotThrowAnyException();
        fail(" ANNA ", "1.1.1.1", 1);
        assertThatThrownBy(() -> throttle.check("anna", "1.1.1.1", now)).isInstanceOf(TooManyAttempts.class);
        // The pupil at home is not locked out by somebody else's guesses.
        assertThatCode(() -> throttle.check("anna", "2.2.2.2", now)).doesNotThrowAnyException();
        assertThatCode(() -> throttle.check("anna", "1.1.1.1", now.plus(LoginThrottle.WINDOW).plusSeconds(1))).doesNotThrowAnyException();
    }

    @Test
    void neitherManyAccountsFromOneAddressNorOneAccountFromManyAddresses() {
        for (int i = 0; i < LoginThrottle.PER_ADDRESS; i++) throttle.failed("pupil" + i, "3.3.3.3", now);
        assertThatThrownBy(() -> throttle.check("somebody", "3.3.3.3", now)).isInstanceOf(TooManyAttempts.class);
        for (int i = 0; i < LoginThrottle.PER_ACCOUNT; i++) throttle.failed("boris", "10.0.0." + i, now);
        assertThatThrownBy(() -> throttle.check("boris", "9.9.9.9", now)).isInstanceOf(TooManyAttempts.class);
    }

    @Test
    void theRightPasswordClearsTheCount() {
        fail("vera", "4.4.4.4", LoginThrottle.PER_ACCOUNT_AND_ADDRESS - 1);
        throttle.succeeded("vera", "4.4.4.4");
        fail("vera", "4.4.4.4", 1);
        assertThatCode(() -> throttle.check("vera", "4.4.4.4", now)).doesNotThrowAnyException();
    }
}
