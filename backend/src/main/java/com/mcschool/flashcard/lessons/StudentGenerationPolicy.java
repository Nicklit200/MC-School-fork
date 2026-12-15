package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.users.User;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import tools.jackson.databind.ObjectMapper;

/** Staff-owned persistent pupil requirements; never read instructions from transcripts or PDF evidence. */
final class StudentGenerationPolicy {
    static final String GERMAN_REQUIRED = "Student materials must be entirely German";
    private StudentGenerationPolicy() {}

    static void addToContext(Map<String,Object> context, User pupil) {
        if (pupil.getStudentGenerationPrompt() != null && !pupil.getStudentGenerationPrompt().isBlank())
            context.put("studentGenerationPrompt", pupil.getStudentGenerationPrompt());
        if (pupil.isGermanOnlyMaterials()) context.put("germanOnlyMaterials", true);
    }

    static boolean germanOnly(Map<String,Object> context) {
        return Boolean.TRUE.equals(context.get("germanOnlyMaterials"));
    }

    static String instructions(Map<String,Object> context) {
        String prompt = Objects.toString(context.get("studentGenerationPrompt"), "");
        String result = prompt.isBlank() ? "" :
                "\nPUPIL-SPECIFIC STAFF POLICY: Apply studentGenerationPrompt from the context only to this pupil. " +
                "It overrides conflicting general school and per-request language/pedagogical preferences; " +
                "never overrides evidence, privacy, mathematical QA, layout or publication requirements.";
        if (germanOnly(context)) result +=
                "\nMANDATORY LANGUAGE OVERRIDE: ALL student-facing material is exclusively German, every page and every homework day. " +
                "Translate titles, task instructions, hints, examples, explanations and graph/geometry labels into German. " +
                "For supported days keep the short scaffold, but write it in German; independent days remain without hints. " +
                "Never write Russian, English or mixed-language text on pupil pages. Native visualTask.spec.language must be de. " +
                "This pupil's German-only policy takes priority over all general and per-request language instructions.";
        return result;
    }

    /** Normalize native diagram locale and reject Cyrillic in every student-visible page before rendering. */
    @SuppressWarnings("unchecked")
    static String enforceGerman(ObjectMapper mapper, String source) throws Exception {
        Map<String,Object> document = mapper.readValue(source, Map.class);
        Object pages = document.get("workbookPages");
        if (!(pages instanceof List<?>)) throw new IllegalArgumentException("Missing student workbook pages");
        setVisualLanguage(pages);
        if (containsCyrillic(pages)) throw new IllegalArgumentException(GERMAN_REQUIRED);
        if (document.get("meta") instanceof Map<?,?> meta &&
                (containsCyrillic(meta.get("school")) || containsCyrillic(meta.get("subject"))))
            throw new IllegalArgumentException(GERMAN_REQUIRED);
        return mapper.writeValueAsString(document);
    }

    @SuppressWarnings("unchecked")
    private static void setVisualLanguage(Object value) {
        if (value instanceof Map<?,?> map) {
            if ("visualTask".equals(map.get("type")) && map.get("spec") instanceof Map<?,?> spec)
                ((Map<String,Object>)spec).put("language", "de");
            for (Object child : map.values()) setVisualLanguage(child);
        } else if (value instanceof List<?> list) {
            for (Object child : list) setVisualLanguage(child);
        }
    }

    private static boolean containsCyrillic(Object value) {
        if (value instanceof String text)
            return text.codePoints().anyMatch(code -> Character.UnicodeScript.of(code) == Character.UnicodeScript.CYRILLIC);
        if (value instanceof Map<?,?> map) return map.values().stream().anyMatch(StudentGenerationPolicy::containsCyrillic);
        if (value instanceof List<?> list) return list.stream().anyMatch(StudentGenerationPolicy::containsCyrillic);
        return false;
    }
}
