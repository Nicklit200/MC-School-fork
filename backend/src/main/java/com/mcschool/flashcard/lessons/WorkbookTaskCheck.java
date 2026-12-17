package com.mcschool.flashcard.lessons;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import tools.jackson.databind.ObjectMapper;

/**
 * Counts the numbered tasks in a generated lesson workbook and finds pupil pages with nothing to solve
 * (only explanations, examples or a title).
 */
final class WorkbookTaskCheck {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Set<String> TASKS = Set.of("exercise", "visualTask", "taskCard");
    private static final Set<String> WORK = Set.of("exercise", "visualTask", "taskCard", "answerLines", "answerBox", "coordinateGrid");
    private static final List<String> NESTED = List.of("children", "left", "right", "blocks");

    record Result(int tasks, int emptyPages) {}

    private WorkbookTaskCheck() {}

    static Result check(String lessonJson) {
        List<?> pages = pages(parse(lessonJson));
        int tasks = 0, empty = 0;
        for (Object page : pages) {
            List<String> types = new ArrayList<>();
            if (page instanceof Map<?, ?> map && map.get("blocks") instanceof List<?> blocks) collect(blocks, types, 0);
            tasks += (int) types.stream().filter(TASKS::contains).count();
            if (types.stream().noneMatch(WORK::contains)) empty++;
        }
        return new Result(tasks, empty);
    }

    /** Removes pupil pages without any task or answer space, keeping at least one page. */
    @SuppressWarnings("unchecked")
    static String dropEmptyPages(String lessonJson) {
        Map<String, Object> doc = parse(lessonJson);
        List<?> pages = pages(doc);
        if (pages.isEmpty()) return lessonJson;
        List<Object> kept = new ArrayList<>();
        for (Object page : pages) {
            List<String> types = new ArrayList<>();
            if (page instanceof Map<?, ?> map && map.get("blocks") instanceof List<?> blocks) collect(blocks, types, 0);
            if (types.stream().anyMatch(WORK::contains)) kept.add(page);
        }
        if (kept.isEmpty() || kept.size() == pages.size()) return lessonJson;
        Map<String, Object> copy = new LinkedHashMap<>(doc);
        copy.put("workbookPages", kept);
        return JSON.writeValueAsString(copy);
    }

    /** Short list of the numbered task titles, so a follow-up request does not repeat them. */
    static String titles(String lessonJson) {
        List<String> out = new ArrayList<>();
        for (Object page : pages(parse(lessonJson)))
            if (page instanceof Map<?, ?> map && map.get("blocks") instanceof List<?> blocks) titles(blocks, out, 0);
        String joined = String.join("; ", out);
        return joined.length() > 1500 ? joined.substring(0, 1500) + " ..." : joined;
    }

    private static void titles(List<?> blocks, List<String> out, int depth) {
        if (depth > 8) return;
        for (Object item : blocks) {
            if (!(item instanceof Map<?, ?> block)) continue;
            if (TASKS.contains(String.valueOf(block.get("type")))) {
                Object title = block.get("title");
                out.add((block.get("number") == null ? "" : block.get("number") + ". ")
                        + (title instanceof String t ? t : "Aufgabe"));
                if ("taskCard".equals(block.get("type"))) continue;
            }
            for (String key : NESTED)
                if (block.get(key) instanceof List<?> nested) titles(nested, out, depth + 1);
        }
    }

    /** The first document with the pupil pages, teacher pages and algebra checks of the second added at the end. */
    @SuppressWarnings("unchecked")
    static String append(String lessonJson, String extraJson) {
        Map<String, Object> doc = parse(lessonJson), extra = parse(extraJson);
        if (doc.isEmpty() || extra.isEmpty()) return lessonJson;
        Map<String, Object> copy = new LinkedHashMap<>(doc);
        for (String key : List.of("workbookPages", "teacherPages")) {
            List<Object> joined = new ArrayList<>(doc.get(key) instanceof List<?> l ? l : List.of());
            if (extra.get(key) instanceof List<?> more) joined.addAll(more);
            copy.put(key, joined);
        }
        if (extra.get("qa") instanceof Map<?, ?> extraQa && extraQa.get("algebra") instanceof List<?> more) {
            Map<String, Object> qa = new LinkedHashMap<>(doc.get("qa") instanceof Map<?, ?> q ? (Map<String, Object>) q : Map.of());
            List<Object> joined = new ArrayList<>(qa.get("algebra") instanceof List<?> l ? l : List.of());
            joined.addAll(more);
            qa.put("algebra", joined);
            copy.put("qa", qa);
        }
        return JSON.writeValueAsString(copy);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> parse(String lessonJson) {
        if (lessonJson == null || lessonJson.isBlank()) return Map.of();
        try {
            Object value = JSON.readValue(lessonJson, Object.class);
            return value instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
        } catch (RuntimeException ex) {
            return Map.of();
        }
    }

    private static List<?> pages(Map<String, Object> doc) {
        return doc.get("workbookPages") instanceof List<?> list ? list : List.of();
    }

    private static void collect(List<?> blocks, List<String> types, int depth) {
        if (depth > 8) return;
        for (Object item : blocks) {
            if (!(item instanceof Map<?, ?> block)) continue;
            types.add(String.valueOf(block.get("type")));
            // A task card is one task: an exercise inside it is not counted again.
            if ("taskCard".equals(block.get("type"))) continue;
            for (String key : NESTED)
                if (block.get(key) instanceof List<?> nested) collect(nested, types, depth + 1);
        }
    }
}
