package com.mcschool.flashcard.sever.saves;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

class SeverSaveCodeTest {

    @Test
    void twelveDigitsMadeByChanceAndNoneIsLostAsANumber() {
        Set<String> made = new HashSet<>();
        int[] digits = new int[10];
        for (int i = 0; i < 2_000; i++) {
            String code = SeverSaveCode.make();
            assertThat(code).matches("[1-9][0-9]{11}");
            made.add(code);
            code.chars().skip(1).forEach(digit -> digits[digit - '0']++);
        }
        assertThat(made).hasSize(2_000);
        // Each of the ten digits about 2200 times.
        for (int count : digits) assertThat(count).isBetween(1_900, 2_500);
    }

    @Test
    void itIsKeptAsSha256() {
        assertThat(SeverSaveCode.hash("abc")).isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }

    /** Whoever brings a code with its seal has had it from here. */
    @Test
    void onlyItsOwnSealFitsACode() {
        String sealed = SeverSaveCode.sealed("482913077561");
        assertThat(sealed).matches("482913077561\\.[0-9a-f]{32}").isEqualTo(SeverSaveCode.sealed("482913077561"));
        assertThat(SeverSaveCode.inCookie(sealed)).isEqualTo("482913077561");
        assertThat(SeverSaveCode.isSealed("482913077561", sealed)).isTrue();
        for (String other : new String[] {null, "", "482913077561", "482913077561.", sealed + "0", sealed.substring(0, 44), sealed.toUpperCase(),
                "482913077561" + SeverSaveCode.sealed("482913077562").substring(12)}) {
            assertThat(SeverSaveCode.isSealed("482913077561", other)).as(other).isFalse();
        }
        assertThat(SeverSaveCode.isSealed("482913077562", sealed)).isFalse();
        assertThat(SeverSaveCode.inCookie("x")).isEqualTo("x");
    }
}
