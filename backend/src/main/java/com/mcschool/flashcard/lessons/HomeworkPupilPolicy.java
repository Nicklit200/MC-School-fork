package com.mcschool.flashcard.lessons;

import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;

/** Per-pupil homework preferences override school defaults, never validation or access. */
final class HomeworkPupilPolicy {
    private static final Pattern GERMAN_ONLY = Pattern.compile(
            "(?iu)(?:nur\\s+(?:auf\\s+)?deutsch|german\\s+only|only\\s+in\\s+german|только\\s+(?:на\\s+)?немецк)");
    static final String PRIORITY = "For pupil-facing pedagogy, apply the pupil's explicit learningNotes "
            + "and personalTeacherNotes before general teacher notes and the school homeworkPrompt. "
            + "Use school defaults only where no applicable pupil rule exists. This does not override "
            + "access, mathematical QA, layout, or publication rules.";
    static final String GERMAN = "LANGUAGE OVERRIDE: all pupil-facing text must be in German, "
            + "including titles, tasks, worked examples and early-day hints. Do not write Russian or bilingual text.";

    private HomeworkPupilPolicy() {}

    static boolean germanOnly(Map<?, ?> pupil) {
        String preferred = Objects.toString(pupil.get("preferredLanguage"), "").strip().toUpperCase(Locale.ROOT);
        return Set.of("DE", "GERMAN", "DEUTSCH", "DE_DE", "DE-DE").contains(preferred)
                || GERMAN_ONLY.matcher(Objects.toString(pupil.get("learningNotes"), "") + "\n"
                + Objects.toString(pupil.get("personalTeacherNotes"), "")).find();
    }

    // A single shared PDF must also be suitable for any German-only recipient.
    static boolean germanOnlyForRecipients(Object students) {
        if (!(students instanceof Iterable<?> values)) return false;
        for (Object student : values)
            if (student instanceof Map<?, ?> pupil && germanOnly(pupil)) return true;
        return false;
    }
}
