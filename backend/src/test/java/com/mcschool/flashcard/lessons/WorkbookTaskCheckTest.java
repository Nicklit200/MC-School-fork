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
    void aTaskCardIsOneTaskEvenWithAnExerciseInside() {
        String doc = """
            {"workbookPages":[{"blocks":[{"type":"taskCard","children":[{"type":"exercise"},{"type":"coordinateGrid"}]}]}]}""";
        assertThat(WorkbookTaskCheck.check(doc)).isEqualTo(new WorkbookTaskCheck.Result(1, 0));
    }

    @Test
    void connectorWorkbooksNeedEighteenTasks() {
        StringBuilder pages = new StringBuilder();
        for (int i = 1; i <= 18; i++)
            pages.append(i > 1 ? "," : "").append("{\"blocks\":[{\"type\":\"exercise\",\"number\":").append(i).append("}]}");
        String eighteen = "{\"workbookPages\":[" + pages + "]}";
        org.assertj.core.api.Assertions.assertThatCode(() -> WorkbookDraftValidation.requireMinimumTasks(eighteen))
                .doesNotThrowAnyException();
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> WorkbookDraftValidation.requireMinimumTasks(DOC))
                .isInstanceOf(WorkbookDraftValidation.Failure.class)
                .hasMessageContaining("has 3 numbered tasks").hasMessageContaining("at least 18");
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

    @org.junit.jupiter.api.Test
    void appendedPagesAddTheMissingTasks() {
        String first = "{\"meta\":{},\"workbookPages\":[{\"blocks\":[{\"type\":\"exercise\",\"number\":1,\"title\":\"Kürze.\"}]}],"
                + "\"teacherPages\":[{\"blocks\":[]}],\"qa\":{\"algebra\":[{\"a\":1}]}}";
        String extra = "{\"meta\":{},\"workbookPages\":[{\"blocks\":[{\"type\":\"exercise\",\"number\":2},{\"type\":\"exercise\",\"number\":3}]}],"
                + "\"teacherPages\":[{\"blocks\":[]}],\"qa\":{\"algebra\":[{\"a\":2}]}}";
        String merged = WorkbookTaskCheck.append(first, extra);
        org.junit.jupiter.api.Assertions.assertEquals(3, WorkbookTaskCheck.check(merged).tasks());
        org.junit.jupiter.api.Assertions.assertTrue(merged.contains("\"algebra\":[{\"a\":1},{\"a\":2}]"));
        org.junit.jupiter.api.Assertions.assertEquals("1. Kürze.", WorkbookTaskCheck.titles(first));
        org.junit.jupiter.api.Assertions.assertEquals(first, WorkbookTaskCheck.append(first, "not json"));
    }
}
