package com.mcschool.flashcard.homeworks;

import com.mcschool.flashcard.homeworks.HomeworkAutoCheckService.Check;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** How well a handed-in homework was solved, as the pupil and the parents see it. */
public record HomeworkCheckResult(
        /** True while the check is still running; the numbers are missing then. */
        boolean running,
        Integer correct,
        Integer total,
        List<Mistake> mistakes
) {
    /** A wrong task, or one without an answer ({@code missing}). {@code index} names it when it is disputed. */
    public record Mistake(int index, String number, String topic, String task, boolean missing, String studentAnswer,
                          String correctAnswer, String note, String noteDe, boolean disputed) {}

    /** Null when there is no result to show: never checked, the check failed, or no task was found. */
    static HomeworkCheckResult of(Check check, Set<Integer> disputed) {
        if (check == null) return null;
        if ("RUNNING".equals(check.state())) return new HomeworkCheckResult(true, null, null, List.of());
        if (!"READY".equals(check.state()) || check.correct() == null || check.total() == null || check.total() == 0) return null;
        List<Mistake> mistakes = new ArrayList<>();
        if (check.tasks() instanceof List<?> tasks) {
            for (int index = 0; index < tasks.size(); index++) {
                if (!(tasks.get(index) instanceof Map<?, ?> task) || !isMistake(task)) continue;
                mistakes.add(new Mistake(index, text(task, "number"), text(task, "topic"), text(task, "task"),
                        "missing".equals(task.get("status")), text(task, "studentAnswer"), text(task, "correctAnswer"),
                        text(task, "note"), text(task, "noteDe"), disputed.contains(index)));
            }
        }
        return new HomeworkCheckResult(false, check.correct(), check.total(), mistakes);
    }

    static boolean isMistake(Map<?, ?> task) {
        return "wrong".equals(task.get("status")) || "missing".equals(task.get("status"));
    }

    static String text(Map<?, ?> task, String key) {
        return task.get(key) == null ? "" : String.valueOf(task.get(key));
    }
}
