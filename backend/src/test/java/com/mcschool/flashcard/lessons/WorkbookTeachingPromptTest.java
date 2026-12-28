package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;

import com.mcschool.flashcard.settings.SchoolPromptSettingsResponse;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class WorkbookTeachingPromptTest {
    private final SchoolPromptSettingsResponse prompts =
            new SchoolPromptSettingsResponse("group", "individual", "obsolete diagnostic",
                    "error correction", "workbook", "homework", Instant.EPOCH);

    @Test
    void trialUsesTheSameTeachingPromptAsIndividualLesson() {
        assertThat(MindcraftiMcpController.workbookTeachingPrompt(prompts, false, true))
                .isEqualTo(MindcraftiMcpController.workbookTeachingPrompt(prompts, false, false))
                .isEqualTo("individual");
    }

    @Test
    void regularGroupsRetainTheirOwnTeachingPrompt() {
        assertThat(MindcraftiMcpController.workbookTeachingPrompt(prompts, true, false))
                .isEqualTo("group");
    }

    @Test
    void trialNeverSelectsGroupOrLegacyDiagnosticPrompt() {
        assertThat(MindcraftiMcpController.workbookTeachingPrompt(prompts, true, true))
                .isEqualTo("individual");
    }
}
