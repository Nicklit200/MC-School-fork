package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class OwnerSameDayWorkbookServiceTest {
    private static final UUID OWNER = AiLessonPilotService.PILOT_TEACHER_ID;
    private static final UUID OTHER = UUID.fromString("9a86b2f5-8c51-4ab3-8cab-4240bad0f31a");

    @Test void identifiesMeasuredA4FailuresForBoundedRepair() {
        assertThat(OwnerSameDayWorkbookService.isRepairableLayoutFailure(
                new IllegalArgumentException("Workbook generation/QA failed: Layout QA failed: Page 4: text or SVG exceeds its block")))
                .isTrue();
        assertThat(OwnerSameDayWorkbookService.isRepairableLayoutFailure(
                new IllegalArgumentException("A4 page packing exhausted")))
                .isTrue();
        assertThat(OwnerSameDayWorkbookService.isRepairableLayoutFailure(
                new IllegalArgumentException("Page 2: diagram and its next task exceed one A4 page")))
                .isTrue();
    }

    @Test void neverRepairsIncorrectMathOrProviderErrorsAsLayout() {
        assertThat(OwnerSameDayWorkbookService.isRepairableLayoutFailure(
                new IllegalArgumentException("Algebra QA did not pass"))).isFalse();
        assertThat(OwnerSameDayWorkbookService.isRepairableLayoutFailure(
                new IllegalStateException("Workbook content provider returned HTTP 401"))).isFalse();
    }

    @Test void beforeNineDoesNotGenerate() {
        assertThat(OwnerSameDayWorkbookService.eligibleAt(OWNER,
                Instant.parse("2026-11-17T16:00:00Z"),
                Instant.parse("2026-11-17T07:59:00Z"), true)).isFalse();
    }

    @Test void afterNineExistingLessonIsEligible() {
        assertThat(OwnerSameDayWorkbookService.eligibleAt(OWNER,
                Instant.parse("2026-11-17T16:00:00Z"),
                Instant.parse("2026-11-17T08:00:00Z"), true)).isTrue();
    }

    @Test void laterTodayLessonIsEligibleEvenWhenCreatedAtFourPm() {
        assertThat(OwnerSameDayWorkbookService.eligibleAt(OWNER,
                Instant.parse("2026-11-17T16:00:00Z"),
                Instant.parse("2026-11-17T15:00:00Z"), true)).isTrue();
    }

    @Test void neverGeneratesFutureOrPastDaysOrAlreadyStartedLessons() {
        Instant now = Instant.parse("2026-11-17T15:00:00Z");
        assertThat(OwnerSameDayWorkbookService.eligibleAt(OWNER,
                Instant.parse("2026-11-24T16:00:00Z"), now, true)).isFalse();
        assertThat(OwnerSameDayWorkbookService.eligibleAt(OWNER,
                Instant.parse("2026-11-16T16:00:00Z"), now, true)).isFalse();
        assertThat(OwnerSameDayWorkbookService.eligibleAt(OWNER, now, now, true)).isFalse();
    }

    @Test void allTeachersAreEligibleButNeverUnassignedLessons() {
        Instant now = Instant.parse("2026-11-17T12:00:00Z");
        Instant lesson = Instant.parse("2026-11-17T16:00:00Z");
        assertThat(OwnerSameDayWorkbookService.eligibleAt(OTHER, lesson, now, true)).isTrue();
        assertThat(OwnerSameDayWorkbookService.eligibleAt(OWNER, lesson, now, false)).isFalse();
    }
    @Test void groupAndIndividualUseOnlyTheActualOccurrenceRoster() {
        var one = new com.mcschool.flashcard.lessons.dto.GroupLessonResponse(
                "one", "one", null, null, OWNER, "Student", java.util.List.of(OWNER),
                "Math", Instant.parse("2026-11-17T16:00:00Z"), Instant.parse("2026-11-17T17:00:00Z"), null, null);
        var group = new com.mcschool.flashcard.lessons.dto.GroupLessonResponse(
                "group", "group", UUID.randomUUID(), "Group", null, null, java.util.List.of(OWNER, OTHER),
                "Math", Instant.parse("2026-11-17T16:00:00Z"), Instant.parse("2026-11-17T17:00:00Z"), null, null);
        assertThat(AiLessonPilotService.containsStudent(one, OWNER)).isTrue();
        assertThat(AiLessonPilotService.containsStudent(one, OTHER)).isFalse();
        assertThat(AiLessonPilotService.containsStudent(group, OWNER)).isTrue();
        assertThat(AiLessonPilotService.containsStudent(group, OTHER)).isTrue();
        assertThat(AiLessonPilotService.containsStudent(group, UUID.randomUUID())).isFalse();
    }

    @Test void pupilWithoutPlanLessonOrHomeworkHasNoContext() {
        var context = new java.util.HashMap<String, Object>();
        context.put("individualMonthlyPlan", "");
        context.put("groupMonthlyPlan", "  ");
        context.put("monthlyPlan", "No monthly plan saved for this month.");
        context.put("previousLessonTranscript", AiLessonPilotService.NO_PREVIOUS_TRANSCRIPT);
        context.put("completedHomeworkSummary", "No completed homework.");
        context.put("submittedHomeworkEvidence", java.util.List.of());
        context.put("teachingPrompt", "School prompt is not pupil context");
        assertThat(AiLessonPilotService.hasPupilLearningContext(context)).isFalse();
        assertThat(AiLessonPilotService.hasPupilLearningContext(null)).isFalse();
    }

    @Test void anyPlanPreviousLessonOrHomeworkIsContext() {
        java.util.function.Function<java.util.Map<String, Object>, java.util.Map<String, Object>> base = extra -> {
            var context = new java.util.HashMap<String, Object>();
            context.put("individualMonthlyPlan", "");
            context.put("groupMonthlyPlan", "");
            context.put("previousLessonTranscript", AiLessonPilotService.NO_PREVIOUS_TRANSCRIPT);
            context.put("submittedHomeworkEvidence", java.util.List.of());
            context.putAll(extra);
            return context;
        };
        assertThat(AiLessonPilotService.hasPupilLearningContext(base.apply(
                java.util.Map.of("individualMonthlyPlan", "Bruchrechnung")))).isTrue();
        assertThat(AiLessonPilotService.hasPupilLearningContext(base.apply(
                java.util.Map.of("groupMonthlyPlan", "Lineare Funktionen")))).isTrue();
        assertThat(AiLessonPilotService.hasPupilLearningContext(base.apply(
                java.util.Map.of("previousLessonTranscript", "Wir haben Brüche addiert.")))).isTrue();
        assertThat(AiLessonPilotService.hasPupilLearningContext(base.apply(
                java.util.Map.of("previousLessonPlan", "Scheitelpunktform")))).isTrue();
        assertThat(AiLessonPilotService.hasPupilLearningContext(base.apply(
                java.util.Map.of("previousMonthPlan", "Quadratische Funktionen")))).isTrue();
        assertThat(AiLessonPilotService.hasPupilLearningContext(base.apply(
                java.util.Map.of("submittedHomeworkEvidence", java.util.List.of(java.util.Map.of("date", "2026-12-09")))))).isTrue();
    }

    @Test void summaryReportsPupilsSkippedForMissingContextOrSwitchedOff() {
        // participants, ready, partial, running, queued, failed, noContext, autoDisabled
        assertThat(OwnerSameDayWorkbookService.summaryState(2, 0, 0, 0, 0, 0, 2, 0)).isEqualTo("NO_CONTEXT");
        assertThat(OwnerSameDayWorkbookService.summaryState(2, 0, 0, 0, 0, 0, 0, 2)).isEqualTo("AUTO_DISABLED");
        assertThat(OwnerSameDayWorkbookService.summaryState(2, 0, 0, 0, 0, 0, 1, 1)).isEqualTo("SKIPPED");
        assertThat(OwnerSameDayWorkbookService.summaryState(3, 2, 0, 0, 0, 0, 1, 0)).isEqualTo("PARTIAL_SKIPPED");
        assertThat(OwnerSameDayWorkbookService.summaryState(3, 2, 0, 0, 0, 0, 0, 1)).isEqualTo("PARTIAL_SKIPPED");
        assertThat(OwnerSameDayWorkbookService.summaryState(3, 1, 0, 1, 0, 0, 0, 1)).isEqualTo("RUNNING");
        assertThat(OwnerSameDayWorkbookService.summaryState(3, 1, 0, 0, 0, 1, 1, 0)).isEqualTo("FAILED");
        assertThat(OwnerSameDayWorkbookService.summaryState(2, 2, 0, 0, 0, 0, 0, 0)).isEqualTo("SUCCEEDED");
        assertThat(OwnerSameDayWorkbookService.summaryState(2, 1, 1, 0, 0, 0, 0, 0)).isEqualTo("ALREADY_ATTACHED");
        assertThat(OwnerSameDayWorkbookService.summaryState(2, 0, 0, 0, 0, 0, 0, 0)).isEqualTo("NOT_STARTED");
        assertThat(OwnerSameDayWorkbookService.summaryState(0, 0, 0, 0, 0, 0, 0, 0)).isEqualTo("NOT_ELIGIBLE");
    }

    @Test void handStartedWorkbookForAnotherDayIsPublishedButTheMorningScanIsNot() {
        Instant now = Instant.parse("2026-12-16T12:00:00Z");
        Instant inTwoDays = Instant.parse("2026-12-18T17:00:00Z");
        assertThat(MorningPersonalWorkbookPublisher.publishableAt(true, OWNER, inTwoDays, now, true)).isTrue();
        assertThat(MorningPersonalWorkbookPublisher.publishableAt(false, OWNER, inTwoDays, now, true)).isFalse();
        assertThat(MorningPersonalWorkbookPublisher.publishableAt(true, OWNER, now.minusSeconds(86400), now, true)).isTrue();
        assertThat(MorningPersonalWorkbookPublisher.publishableAt(false, OWNER, now.minusSeconds(60), now, true)).isFalse();
        assertThat(MorningPersonalWorkbookPublisher.publishableAt(true, OWNER, inTwoDays, now, false)).isFalse();
    }

    @Test void mcpCanReadAndChangeTheSwitchAsTeacherOnly() {
        var byId = new java.util.HashMap<String, McpSiteFunctionRegistry.Function>();
        McpSiteFunctionRegistry.functions().forEach(f -> byId.put(f.id(), f));
        assertThat(byId).containsKeys("morning_workbook.list", "morning_workbook.get", "morning_workbook.update");
        assertThat(byId.get("morning_workbook.list").readOnly()).isTrue();
        var update = byId.get("morning_workbook.update");
        assertThat(update.readOnly()).isFalse();
        assertThat(update.destructive()).isFalse();
        assertThat(update.externalEffect()).isFalse();
        assertThat(update.scope()).isEqualTo(McpSiteFunctionRegistry.Scope.TEACHER);
    }
}
