package com.mcschool.flashcard.skills;

import java.util.Map;

/**
 * How an observed lesson moves a skill's percentage on the map.
 *
 * The first observation sets a starting level from how the pupil managed:
 * with hints about 30%, after an explanation about 40%, on their own about 60%.
 * A later lesson raises the percentage when the pupil works more independently
 * than the current level, and repeated independent success adds a little more.
 * An automatic observation never lowers a percentage and never reaches 100%:
 * only a teacher can confirm full mastery.
 */
public final class SkillProgressRule {
    public static final int AUTOMATIC_CEILING = 95;
    static final int INDEPENDENT_LEVEL = 60;
    static final int REPEAT_STEP = 5;

    private static final Map<String,Integer> LEVELS = Map.of(
            "FIRST_TRY", 70,
            "INDEPENDENT", INDEPENDENT_LEVEL,
            "AFTER_EXPLANATION", 40,
            "HINTED", 30,
            "NOT_YET", 15);

    private SkillProgressRule() {}

    /**
     * The level one observation shows, or null when it shows nothing usable.
     * correctness may be null for older observations that did not store it.
     */
    public static Integer level(String autonomy, String correctness) {
        Integer level = autonomy == null ? null : LEVELS.get(autonomy);
        if (level == null) return null;
        if ("INCORRECT".equals(correctness)) return Math.min(level, LEVELS.get("NOT_YET"));
        if ("PARTIAL".equals(correctness)) return Math.max(LEVELS.get("NOT_YET"), level - 10);
        return level;
    }

    /** The new percentage, or null when this observation must not change the map. */
    public static Integer next(Integer previous, String autonomy, String correctness) {
        Integer level = level(autonomy, correctness);
        if (level == null) return null;
        if (previous == null) return level;
        if (previous >= AUTOMATIC_CEILING) return null;
        if (level > previous) return level;
        if (level >= INDEPENDENT_LEVEL) return Math.min(AUTOMATIC_CEILING, previous + REPEAT_STEP);
        return null;
    }
}
