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
}
