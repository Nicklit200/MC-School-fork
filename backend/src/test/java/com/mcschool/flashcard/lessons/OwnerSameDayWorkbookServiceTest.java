package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class OwnerSameDayWorkbookServiceTest {
    private static final UUID OWNER = AiLessonPilotService.PILOT_TEACHER_ID;
    private static final UUID OTHER = UUID.fromString("9a86b2f5-8c51-4ab3-8cab-4240bad0f31a");

    private static SchoolAssessmentService.Assessment assessment(UUID teacher, UUID pupil, String date, String... topics) {
        return new SchoolAssessmentService.Assessment(UUID.randomUUID(), teacher, pupil, "Test pupil",
                java.time.LocalDate.parse(date), "KLASSENARBEIT", "Math", java.util.List.of(topics),
                null, "SCHOOL_DOCUMENT", null, null, "REPORTED", 1, Instant.EPOCH, Instant.EPOCH);
    }

    @Test void examSelectionUsesNearestDateAndOnlyTheOwnedPupil() {
        var date = java.time.LocalDate.parse("2026-12-15");
        var nearest = assessment(OWNER, OTHER, "2026-12-17", "Binomische Formeln");
        var sameDay = assessment(OWNER, OTHER, "2026-12-17", "SSS");
        var selected = OwnerSameDayWorkbookService.selectUpcomingAssessments(java.util.List.of(
                assessment(OWNER, OTHER, "2026-12-14", "Past"),
                assessment(OWNER, OTHER, "2026-12-16"),
                assessment(OTHER, OTHER, "2026-12-16", "Wrong teacher"),
                assessment(OWNER, OWNER, "2026-12-16", "Wrong pupil"),
                assessment(OWNER, OTHER, "2026-12-18", "Later"),
                assessment(OWNER, OTHER, "2027-01-03", "Outside window"),
                nearest, sameDay), OWNER, OTHER, date);
        assertThat(selected).containsExactlyInAnyOrder(nearest, sameDay);
    }

    @Test void examSelectionIncludesTodayAndFourteenthDayButNotFifteenthDay() {
        var date = java.time.LocalDate.parse("2026-12-15");
        var today = assessment(OWNER, OTHER, "2026-12-15", "Today");
        var boundary = assessment(OWNER, OTHER, "2026-12-29", "Boundary");
        var outside = assessment(OWNER, OTHER, "2026-12-30", "Outside");
        assertThat(OwnerSameDayWorkbookService.selectUpcomingAssessments(java.util.List.of(today, boundary), OWNER, OTHER, date))
                .containsExactly(today);
        assertThat(OwnerSameDayWorkbookService.selectUpcomingAssessments(java.util.List.of(boundary, outside), OWNER, OTHER, date))
                .containsExactly(boundary);
        assertThat(OwnerSameDayWorkbookService.selectUpcomingAssessments(java.util.List.of(outside), OWNER, OTHER, date)).isEmpty();
    }

    @Test void examInstructionOverridesPlanAndDistinguishesUnknownFromWeakSkills() {
        assertThat(OwnerSameDayWorkbookService.morningInstruction(true))
                .contains("override unrelated monthly plans", "Null means unknown", "below 60%", "80% or", "geometry blocks");
        assertThat(OwnerSameDayWorkbookService.morningInstruction(false))
                .contains("individual monthly plan first", "geometry blocks")
                .doesNotContain("EXAM PREPARATION PRIORITY");
    }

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
