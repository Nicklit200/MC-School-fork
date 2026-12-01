package com.mcschool.flashcard.lessons;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Server-side quality gate for a pupil's complete multi-day series.
 *
 * The PDF and algebra validators prove an exercise is well-formed/correct, but
 * they do not detect that the SAME valid exercise was already assigned.
 * Compare the actual math content, not titles, fonts, explanations or PDF bytes.
 * Persisted review_json provides history even after a worker restart/retry.
 */
final class PostLessonHomeworkSeriesDiversity {
    static final String REPEATED_EXPRESSION = "HOMEWORK_CONTENT_REPEATED_EXPRESSION";
    static final String REPEATED_PATTERN = "HOMEWORK_CONTENT_REPEATED_PATTERN";
    private PostLessonHomeworkSeriesDiversity() {}

    static void validate(Map<String,Object> candidate, Object previousDays, int day) {
        List<?> tasks = candidate.get("tasks") instanceof List<?> list ? list : List.of();
        Set<String> used = new HashSet<>();
        if (previousDays instanceof List<?> previous) {
            for (Object prior : previous) {
                if (!(prior instanceof Map<?,?> entry)
                        || !(entry.get("tasks") instanceof List<?> earlier)) continue;
                for (Object raw : earlier) {
                    if (!(raw instanceof Map<?,?> task)) continue;
                    String key=taskKey(task);
                    if (key.isBlank()) continue;
                    used.add(key);
                    String fingerprint=PostLessonHomeworkMath.fingerprint(key);
                    if(!fingerprint.isBlank())used.add("math:"+fingerprint);
                }
            }
        }
        // Repeat the same task type as often as necessary, but not the same mathematics.
        for (Object raw : tasks) {
            if (!(raw instanceof Map<?,?> task)) continue;
            String key = taskKey(task);
            if (key.isEmpty()) continue;
            if (!used.add(key)) throw new IllegalArgumentException(REPEATED_EXPRESSION);
            String fingerprint=PostLessonHomeworkMath.fingerprint(key);
            if(!fingerprint.isBlank()&&!used.add("math:"+fingerprint))
                throw new IllegalArgumentException(REPEATED_EXPRESSION);
        }
    }

    /** Stable fingerprint for both ordinary math and checked graphical tasks. */
    static String taskKey(Map<?,?> task) {
        if("graph".equals(task.get("kind"))) {
            if(!(task.get("visualGraph") instanceof Map<?,?> graph))
                return "";
            String family=Objects.toString(graph.get("family"),"");
            String objective=Objects.toString(graph.get("objective"),"");
            String coefficients=Objects.toString(graph.get("coefficients"),"");
            String at=Objects.toString(graph.get("at"),"");
            String level=Objects.toString(graph.get("level"),"");
            return key("graph:"+family+":"+objective+":"+coefficients+":"+at+":"+level);
        }
        return key(task.get("expression"));
    }

    static String key(Object value) {
        String expression=Objects.toString(value,"")
                .replace('−','-').replace('–','-')
                .replace('×','*').replace('·','*')
                .replaceAll("\\s+","")
                .toLowerCase(Locale.ROOT);
        if (expression.isBlank()) return "";
        int eq=expression.indexOf('=');
        // Zero equations have the same exercise if the two sides are flipped.
        if (eq>0 && eq==expression.lastIndexOf('=')) {
            String left=expression.substring(0,eq),right=expression.substring(eq+1);
            if ("0".equals(left)) return right+"=0";
            if ("0".equals(right)) return left+"=0";
        }
        return expression;
    }

    static String repairAdvice(String reason) {
        return REPEATED_EXPRESSION.equals(reason)
            ? "This exact mathematical exercise was already assigned earlier in this student's series, "
              +"or twice on the same day. Change the mathematics, not just the title, wording or layout. "
              +"Compare all expressions in previousGeneratedHomework; every expression must be unique."
            : "Repeat the practiced exercise type with different mathematical inputs. Never introduce an unworked type merely for variety.";
    }
}
