package com.mcschool.flashcard.lessons;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Validates the draft request before it occupies a renderer slot.
 * Only explicitly known, non-sensitive failure codes and numeric metadata
 * can be persisted or logged. Exercise content and tokens stay private.
 */
final class WorkbookDraftValidation {
    private WorkbookDraftValidation() {}

    static final class Failure extends IllegalArgumentException {
        private final String code;
        private final String safeDiagnostic;

        private Failure(String code, String message) {
            this(code, message, "none");
        }

        private Failure(String code, String message, String safeDiagnostic) {
            super(message);
            this.code = code;
            this.safeDiagnostic = safeDiagnostic;
        }

        String code() { return code; }
        String safeDiagnostic() { return safeDiagnostic; }
    }

    record DurationAdjustment(int submittedMinutes, long calendarMinutes) {}

    static Failure staleContext() {
        return new Failure("CONTEXT_STALE",
                "Workbook context is stale; call prepare_workbook_context again and reconcile the new evidence before rendering.");
    }

    /** A lesson workbook from the connector holds as many tasks as the server's own generator. */
    static final int MIN_WORKBOOK_TASKS = 18;

    static void requireMinimumTasks(String lessonJson) {
        int tasks = WorkbookTaskCheck.check(lessonJson).tasks();
        if (tasks < MIN_WORKBOOK_TASKS)
            throw new Failure("WORKBOOK_TOO_FEW_TASKS",
                    "The pupil workbook has " + tasks + " numbered tasks (exercise, visualTask or taskCard blocks); at least "
                    + MIN_WORKBOOK_TASKS + " are required. Add tasks on more workbookPages, 2-3 per A4, keep every page"
                    + " with at least one task, update qa.algebra and call again with the same contextToken and a new idempotencyKey.",
                    "tasks=" + tasks);
    }

    static void requireAlgebraAssertions(Map<String,Object> document) {
        if (!(document.get("qa") instanceof Map<?,?> qa)
                || !(qa.get("algebra") instanceof List<?> checks) || checks.isEmpty())
            throw new Failure("QA_ASSERTIONS_MISSING",
                    "Prepared lessonJson must include explicit qa.algebra assertions from its actual tasks and answers.");
    }

    private static int submittedDuration(Map<String,Object> document) {
        if (!(document.get("meta") instanceof Map<?,?> meta))
            throw new Failure("WORKBOOK_META_INVALID", "Missing lessonJson.meta.");
        if (!(meta.get("durationMinutes") instanceof Number duration)
                || !Double.isFinite(duration.doubleValue())
                || duration.doubleValue() != duration.intValue()
                || duration.intValue() < 1 || duration.intValue() > 240)
            throw new Failure("WORKBOOK_DURATION_INVALID",
                    "meta.durationMinutes must be an integer from 1 to 240 and equal calendarDurationMinutes.");
        return duration.intValue();
    }

    /** Personal materials for a group often cover only a portion of the lesson.
     * Their metadata still refers to the whole calendar event. Correct a shorter
     * valid integer only on the canonical group lesson route, never on homework
     * or individual lessons. Do not modify exercises or mathematical assertions.
     */
    static DurationAdjustment normalizeGroupDuration(Map<String,Object> document,
                                                      long calendarMinutes,
                                                      boolean groupLesson,
                                                      boolean homework) {
        int submitted = submittedDuration(document);
        if (!groupLesson || homework || calendarMinutes < 30 || calendarMinutes > 240
                || submitted >= calendarMinutes) return null;
        Map<?,?> meta = (Map<?,?>) document.get("meta");
        Map<String,Object> corrected = new LinkedHashMap<>();
        meta.forEach((key,value) -> {
            if (key instanceof String field) corrected.put(field,value);
        });
        corrected.put("durationMinutes", Math.toIntExact(calendarMinutes));
        document.put("meta", corrected);
        return new DurationAdjustment(submitted,calendarMinutes);
    }

    static void requireCalendarDuration(Map<String,Object> document, long calendarMinutes,
                                        boolean confirmedOverride) {
        int submitted = submittedDuration(document);
        if (submitted != calendarMinutes && !confirmedOverride)
            throw new Failure("DURATION_MISMATCH",
                    "Calendar duration is " + calendarMinutes + " minutes but JSON has " + submitted
                            + ". Use the full calendarDurationMinutes, including for a personal workbook in a group lesson. "
                            + "Only override after explicit teacher approval using confirmDurationOverride=true.",
                    "calendarMinutes=" + calendarMinutes + " submittedMinutes=" + submitted);
    }
}
