package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class AiLessonPilotEvidenceTest {
    private final List<String> names = List.of("София Иванова", "Мелисса Шмидт", "Виталина Браун");
    private final List<String> files = List.of("______2026-12-05_hw.pdf", "_______2026-12-05_hw.pdf", "________2026-12-05_hw.pdf");

    @Test
    void aFirstNameStillFindsThePupilsOwnFile() {
        assertThat(AiLessonPilotService.evidenceIndex(names, files, "Мелисса", "_______2026-12-05_hw.pdf")).isEqualTo(1);
        assertThat(AiLessonPilotService.evidenceIndex(names, files, "мелисса", "_______2026-12-05_HW")).isEqualTo(1);
    }

    @Test
    void anIssueWithoutAnAttachedFileIsRejected() {
        assertThat(AiLessonPilotService.evidenceIndex(names, files, "Мелисса", "other.pdf")).isEqualTo(-1);
        assertThat(AiLessonPilotService.evidenceIndex(names, files, "Мелисса", "")).isEqualTo(-1);
    }

    @Test
    void whenTwoPupilsFilesShareANameThePupilDecides() {
        List<String> same = List.of("hw.pdf", "hw.pdf", "x.pdf");
        assertThat(AiLessonPilotService.evidenceIndex(names, same, "Мелисса", "hw.pdf")).isEqualTo(1);
        assertThat(AiLessonPilotService.evidenceIndex(names, same, "Кто-то", "hw.pdf")).isEqualTo(-1);
    }
}
