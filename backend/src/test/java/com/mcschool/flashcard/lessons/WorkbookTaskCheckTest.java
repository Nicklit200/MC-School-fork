package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class WorkbookTaskCheckTest {
    private static final String DOC = """
        {"meta":{},"teacherPages":[],"workbookPages":[
          {"title":"Theorie","blocks":[{"type":"callout","text":"Merke"},{"type":"example","text":"2x+3x=5x"}]},
          {"title":"Üben","blocks":[{"type":"exercise","number":1},{"type":"split","left":[{"type":"exercise","number":2}],"right":[]}]},
          {"title":"Graph","blocks":[{"type":"grid","children":[{"type":"visualTask","number":3}]}]}
        ]}""";

    @Test
    void countsNestedTasksAndPagesWithoutWork() {
        assertThat(WorkbookTaskCheck.check(DOC)).isEqualTo(new WorkbookTaskCheck.Result(3, 1));
    }

    @Test
    void dropsOnlyPagesWithNothingToSolve() {
        String cleaned = WorkbookTaskCheck.dropEmptyPages(DOC);
        assertThat(WorkbookTaskCheck.check(cleaned)).isEqualTo(new WorkbookTaskCheck.Result(3, 0));
        assertThat(cleaned).doesNotContain("Theorie").contains("Üben", "Graph");
    }

    @Test
    void unreadableJsonIsLeftAlone() {
        assertThat(WorkbookTaskCheck.check("not json")).isEqualTo(new WorkbookTaskCheck.Result(0, 0));
        assertThat(WorkbookTaskCheck.dropEmptyPages("not json")).isEqualTo("not json");
    }

    @Test
    void instructionAsksForTasksOnEveryPageAndAddsTheTeachersPrompt() {
        String plain = OwnerSameDayWorkbookService.workbookInstruction(null, 18);
        assertThat(plain).contains("AT LEAST 18 numbered tasks", "EVERY pupil page").doesNotContain("Teacher's instruction");
        assertThat(OwnerSameDayWorkbookService.workbookInstruction("Nur Brüche", 24))
                .contains("AT LEAST 24", "Teacher's instruction", "Nur Brüche");
    }

    @Test
    void handStartedWorkbookMayBeForAnyUpcomingLesson() {
        var now = java.time.Instant.parse("2026-12-16T08:00:00Z");
        var id = java.util.UUID.randomUUID();
        assertThat(OwnerSameDayWorkbookService.manualEligibleAt(id, now.plusSeconds(86400 * 3), now, true)).isTrue();
        assertThat(OwnerSameDayWorkbookService.manualEligibleAt(id, now.minusSeconds(86400 * 5), now, true)).isTrue();
        assertThat(OwnerSameDayWorkbookService.manualEligibleAt(id, now.plusSeconds(60), now, false)).isFalse();
    }
}
