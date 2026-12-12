package com.mcschool.flashcard.lessons;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Builds private page notes from the renderer's FINAL checked source, not from
 * the independently paginated answer PDF. No model call or guessing by page.
 * Ambiguous or unsupported tasks intentionally remain incomplete: the client
 * must supply their reviewed solutions through the existing save endpoint.
 */
final class WorkbookDraftPageSolutions {
    private WorkbookDraftPageSolutions() {}

    static List<WorkbookPageSolutionService.PageSolution> compile(Map<?, ?> checked, int physicalPages) {
        List<?> workbook = list(checked.get("workbookPages"));
        if (physicalPages < 1 || workbook.size() != physicalPages) return List.of();

        Map<String, List<Map<?, ?>>> answers = new HashMap<>();
        for (Object rawPage : list(checked.get("teacherPages"))) {
            if (!(rawPage instanceof Map<?, ?> page)) continue;
            for (Map<?, ?> block : flatten(page.get("blocks"))) {
                if (!"solutions".equals(block.get("type"))) continue;
                for (Object raw : list(block.get("items"))) {
                    if (!(raw instanceof Map<?, ?> item)) continue;
                    String key = key(item.get("label"));
                    if (key.isEmpty()) continue;
                    List<Map<?, ?>> known = answers.computeIfAbsent(key, k -> new ArrayList<>());
                    // A solution longer than one answer page is continued by the
                    // renderer as further items with the same label, marked
                    // `continued`. They are one answer: join them, in order.
                    if (Boolean.TRUE.equals(item.get("continued")) && !known.isEmpty())
                        known.set(known.size() - 1, joined(known.get(known.size() - 1), item));
                    else known.add(item);
                }
            }
        }

        // Repeated numbers could identify different questions. Do not silently
        // attach an answer to either one. A labeled continuation is the sole
        // allowed reuse of a task identity.
        Map<String, Integer> occurrences = new HashMap<>();
        for (Object rawPage : workbook) {
            if (!(rawPage instanceof Map<?, ?> page)) return List.of();
            for (Map<?, ?> block : flatten(page.get("blocks"))) {
                if ("exercise".equals(block.get("type")) && !continuation(block)) {
                    String k = key(block.get("number"));
                    if (!k.isEmpty()) occurrences.merge(k, 1, Integer::sum);
                }
            }
        }

        List<WorkbookPageSolutionService.PageSolution> result = new ArrayList<>();
        for (int i = 0; i < workbook.size(); i++) {
            Map<?, ?> page = (Map<?, ?>) workbook.get(i);
            List<Map<?, ?>> blocks = flatten(page.get("blocks"));
            List<String> notes = new ArrayList<>();
            Set<String> used = new HashSet<>();
            boolean complete = true;
            for (Map<?, ?> block : blocks) {
                String type = String.valueOf(block.get("type"));
                // Matching and compiler-generated graph instructions do not
                // always expose a unique answer label in the checked source.
                if (Set.of("matching", "visualTask", "conclusionBox").contains(type)
                        || ("taskCard".equals(type) && flatten(block.get("children")).stream()
                            .noneMatch(child -> "exercise".equals(child.get("type"))))
                        || ("text".equals(type) && block.get("text") instanceof String text
                            && text.matches("(?s)^\\s*\\d+\\.\\s+.*"))) {
                    complete = false;
                    break;
                }
                if (!"exercise".equals(type)) continue;
                String number = key(block.get("number"));
                if (!number.isEmpty() && occurrences.getOrDefault(number, 0) != 1) {
                    complete = false;
                    break;
                }
                LinkedHashSet<String> required = taskKeys(block, number, answers);
                if (required.isEmpty()) { complete = false; break; }
                for (String id : required) {
                    List<Map<?, ?>> candidates = answers.getOrDefault(id, List.of());
                    if (candidates.size() != 1 || !used.add(id)) { complete = false; break; }
                    String note = format(candidates.get(0));
                    if (note.isBlank()) { complete = false; break; }
                    notes.add(note);
                }
                if (!complete) break;
            }
            // A standalone visual or instruction page is not a solved page.
            // Bare answer fields without a numbered exercise may belong to a
            // visual assignment or a standalone question. Never claim these
            // pages are complete just because an unrelated exercise is solved.
            if (blocks.stream().anyMatch(b -> Set.of("answerLines","answerBox").contains(b.get("type"))))
                complete = false;
            if (complete && !notes.isEmpty()) {
                String text = String.join("\n\n", notes);
                if (text.length() <= WorkbookPageSolutionService.MAX_TEXT)
                    result.add(new WorkbookPageSolutionService.PageSolution(i + 1, text));
            }
        }
        return result;
    }

    /** The first part of an answer with the prose of its continuation appended to the explanation. */
    private static Map<?, ?> joined(Map<?, ?> first, Map<?, ?> next) {
        Map<Object, Object> merged = new HashMap<>(first);
        List<String> prose = new ArrayList<>();
        for (String field : List.of("explanation")) {
            String value = rich(first.get(field));
            if (!value.isBlank()) prose.add(value);
        }
        for (String field : List.of("text", "note", "explanation")) {
            String value = rich(next.get(field));
            if (!value.isBlank()) prose.add(value);
        }
        merged.put("explanation", String.join("\n\n", prose));
        return merged;
    }

    private static boolean continuation(Map<?, ?> block) {
        return "Lösungsbereich (Fortsetzung)".equals(block.get("title"));
    }

    private static LinkedHashSet<String> taskKeys(Map<?, ?> task, String number,
            Map<String, List<Map<?, ?>>> answers) {
        LinkedHashSet<String> ids = new LinkedHashSet<>();
        List<?> rows = list(task.get("rows"));
        if (rows.size() <= 1 && !number.isEmpty() && answers.containsKey(number)) {
            ids.add(number);
        } else if (rows.isEmpty()) {
            if (number.isEmpty()) return new LinkedHashSet<>();
            if (continuation(task) && !answers.containsKey(number)) {
                // A continuation has only blank writing space; if the original
                // task had subparts, recover all of its uniquely numbered keys.
                var candidates = answers.keySet().stream()
                        .filter(k -> k.matches(Pattern.quote(number)+"[a-z]\\d*"))
                        .sorted().toList();
                ids.addAll(candidates);
            } else ids.add(number);
        } else {
            for (Object raw : rows) {
                if (!(raw instanceof Map<?, ?> row)) return new LinkedHashSet<>();
                String suffix = key(row.get("label"));
                if (suffix.isEmpty()) return new LinkedHashSet<>();
                String id = number.isEmpty() ? suffix : number + suffix;
                if (!ids.add(id)) return new LinkedHashSet<>();
            }
        }
        if (task.get("extra") instanceof Map<?, ?> extra) {
            String id = key(extra.get("label"));
            if (id.isEmpty() || !ids.add(id)) return new LinkedHashSet<>();
        }
        return ids;
    }

    private static List<Map<?, ?>> flatten(Object raw) {
        List<Map<?, ?>> result = new ArrayList<>();
        for (Object item : list(raw)) if (item instanceof Map<?, ?> block) {
            result.add(block);
            result.addAll(flatten(block.get("children")));
            if ("split".equals(block.get("type"))) {
                result.addAll(flatten(block.get("left")));
                result.addAll(flatten(block.get("right")));
            }
        }
        return result;
    }

    private static List<?> list(Object value) {
        return value instanceof List<?> values ? values : List.of();
    }

    private static String key(Object raw) {
        if (!(raw instanceof String) && !(raw instanceof Number)) return "";
        String s = String.valueOf(raw).strip().toLowerCase(Locale.ROOT);
        // Only harmless label differences: leading zeroes, spaces and final dot.
        return s.replaceFirst("^(?:aufgabe|задание)\\s+", "")
                .replaceAll("\\s+", "").replaceAll("\\.(?=$|[a-z])", "")
                .replaceFirst("^0+(?=[0-9])", "");
    }

    private static String format(Map<?, ?> item) {
        String math = math(item.get("math"));
        String answer = rich(item.get("text"));
        if (math.isBlank() && answer.isBlank()) return "";
        // A missing math conversion must not be hidden by an explanatory text.
        if (item.containsKey("math") && math.isBlank()) return "";
        String label = rich(item.get("label"));
        if (label.isBlank()) return "";
        String note = rich(item.get("note"));
        String explanation = rich(item.get("explanation"));
        StringBuilder text = new StringBuilder("## Задание ").append(label);
        int step = 1;
        if (!math.isBlank()) text.append("\n").append(step++).append(". ").append(math);
        if (!note.isBlank()) text.append("\n").append(step++).append(". ").append(note);
        if (!explanation.isBlank()) text.append("\n").append(step).append(". ").append(explanation);
        text.append("\n✅ Ответ: ").append(answer.isBlank() ? math : answer);
        return text.toString();
    }

    private static String rich(Object raw) {
        if (raw instanceof String s) return s.strip();
        if (raw instanceof Number n) return n.toString();
        if (raw instanceof Map<?, ?> map && "richText".equals(map.get("type"))) raw = map.get("content");
        if (!(raw instanceof List<?> parts)) return "";
        StringBuilder text = new StringBuilder();
        for (Object part : parts) {
            if (!(part instanceof Map<?, ?> segment)) return "";
            if (segment.get("text") instanceof String s) text.append(s);
            else if (segment.containsKey("math")) {
                String value = math(segment.get("math"));
                if (value.isBlank()) return "";
                text.append(value);
            } else return "";
        }
        return text.toString().strip();
    }

    private static final Pattern FRACTION = Pattern.compile("^(-?\\d+)/(-?\\d+)$");
    private static String math(Object raw) {
        if (raw instanceof String s) return s.isBlank() ? "" : "$" + s + "$";
        if (raw instanceof Map<?, ?> map) {
            if (map.get("latex") instanceof String s) return s.isBlank() ? "" : "$" + s + "$";
            raw = map.get("tokens");
        }
        if (!(raw instanceof List<?> tokens) || tokens.isEmpty()) return "";
        List<String> out = new ArrayList<>();
        for (Object token : tokens) {
            if (!(token instanceof String s) || s.contains("$") || s.contains("\\")
                    || !s.matches("[\\p{L}\\p{N}\\s.,+*/:()=<>^\\-−·×÷≤≥≠]+")) return "";
            Matcher f = FRACTION.matcher(s);
            if (f.matches()) out.add("\\frac{" + f.group(1) + "}{" + f.group(2) + "}");
            else out.add(s.replace("·", "\\cdot ").replace("×", "\\times ")
                    .replace("÷", "\\div ").replace("≤", "\\le ").replace("≥", "\\ge ")
                    .replace("≠", "\\ne ").replace("−", "-"));
        }
        return "$" + String.join(" ", out) + "$";
    }
}
