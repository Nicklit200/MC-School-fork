package com.mcschool.flashcard.parents;

import com.mcschool.flashcard.homeworks.HomeworkAutoCheckService.Check;
import java.util.List;
import java.util.Map;

/** How well a handed-in homework was solved, as the pupil's parents see it. */
public record ParentHomeworkCheck(
        /** True while the check is still running; the numbers are missing then. */
        boolean running,
        Integer correct,
        Integer total,
        /** The teacher wrote the result; otherwise it is the automatic check. */
        boolean byTeacher,
        List<Mistake> mistakes
) {
    /** A wrong task, or one without an answer ({@code missing}). */
    public record Mistake(String number, String topic, String task, boolean missing, String studentAnswer, String correctAnswer, String note) {}

    /** Null when there is no result to show: never checked, the check failed, or no task was found. */
    static ParentHomeworkCheck of(Check check) {
        if (check == null) return null;
        if ("RUNNING".equals(check.state())) return new ParentHomeworkCheck(true, null, null, false, List.of());
        if (!"READY".equals(check.state()) || check.correct() == null || check.total() == null || check.total() == 0) return null;
        List<Mistake> mistakes = !(check.tasks() instanceof List<?> tasks) ? List.of() : tasks.stream()
                .filter(Map.class::isInstance).map(Map.class::cast)
                .filter(task -> "wrong".equals(task.get("status")) || "missing".equals(task.get("status")))
                .map(task -> new Mistake(text(task, "number"), text(task, "topic"), text(task, "task"), "missing".equals(task.get("status")),
                        text(task, "studentAnswer"), text(task, "correctAnswer"), text(task, "note")))
                .toList();
        return new ParentHomeworkCheck(false, check.correct(), check.total(), "MANUAL".equals(check.source()), mistakes);
    }

    private static String text(Map<?, ?> task, String key) {
        return task.get(key) == null ? "" : String.valueOf(task.get(key));
    }
}
