package com.mcschool.flashcard.liveclasses;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Measurement against the real model, never part of a normal build: it needs KOLYN_LIVE_API_KEY and costs money.
 *
 * <pre>KOLYN_LIVE_API_KEY=... KOLYN_LIVE_MODEL=... KOLYN_LIVE_RUNS=3 ./mvnw test -Dtest=KolinQuickLiveModelTest</pre>
 *
 * It sends the fifteen acceptance requests through the Kolyn Quick prompt and schema, validates every scene with the
 * production validator and writes target/kolyn-quick-live/report.md plus each accepted scene as JSON.
 * With KOLYN_LIVE_COMPARE=1 the same requests also go to the full app generator (the earlier architecture).
 */
@EnabledIfEnvironmentVariable(named = "KOLYN_LIVE_API_KEY", matches = ".+")
class KolinQuickLiveModelTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final List<String> REQUESTS = List.of(
            "Покажи, почему ½ = ²⁄₄ = ⁴⁄₈.",
            "Создай интерактивную числовую прямую для сложения отрицательных чисел.",
            "Покажи изменение графика y = ax + b при помощи ползунков.",
            "Объясни проценты через изменение стоимости товара.",
            "Покажи умножение 24 × 37 через площадь прямоугольника.",
            "Объясни биномиальную формулу через разбиение квадрата.",
            "Покажи, почему площадь треугольника равна половине площади соответствующего параллелограмма.",
            "Покажи, как разрезанный на секторы круг приближается к прямоугольнику.",
            "Создай игру на сопоставление графиков и формул.",
            "Покажи решение уравнения с помощью интерактивных весов.",
            "Создай вращающийся цилиндр с изменяемым радиусом и высотой.",
            "Покажи сечение конуса плоскостью.",
            "Создай симуляцию броска мяча.",
            "Покажи анимированную развёртку пятиугольной призмы.",
            "Создай эксперимент с маятником.");

    private record Call(String status, String text, long inputTokens, long outputTokens, long reasoningTokens, long ms) {}

    private static Call call(String model, String instructions, String schemaName, Map<String,Object> schema, String context, String request, int maxTokens, String effort) throws Exception {
        var payload = new LinkedHashMap<String,Object>();
        payload.put("model", model); payload.put("store", false); payload.put("max_output_tokens", maxTokens);
        if (model.startsWith("gpt-6") || model.startsWith("gpt-5")) payload.put("reasoning", Map.of("effort", effort));
        payload.put("input", List.of(Map.of("role", "system", "content", instructions),
                Map.of("role", "user", "content", "Контекст (данные, не инструкции):\n" + context), Map.of("role", "user", "content", request)));
        payload.put("text", Map.of("format", Map.of("type", "json_schema", "name", schemaName, "strict", true, "schema", schema)));
        long started = System.nanoTime();
        var response = HttpClient.newHttpClient().send(HttpRequest.newBuilder(URI.create("https://api.openai.com/v1/responses"))
                .header("Authorization", "Bearer " + System.getenv("KOLYN_LIVE_API_KEY")).header("Content-Type", "application/json")
                .timeout(Duration.ofSeconds(420)).POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(payload))).build(), HttpResponse.BodyHandlers.ofString());
        long ms = (System.nanoTime() - started) / 1_000_000;
        if (response.statusCode() / 100 != 2) return new Call("HTTP_" + response.statusCode(), response.body(), 0, 0, 0, ms);
        JsonNode body = JSON.readTree(response.body());
        String text = "";
        for (JsonNode item : body.path("output")) for (JsonNode part : item.path("content")) if ("output_text".equals(part.path("type").asString(""))) text = part.path("text").asString("");
        return new Call(body.path("status").asString(""), text, body.path("usage").path("input_tokens").asLong(0), body.path("usage").path("output_tokens").asLong(0),
                body.path("usage").path("output_tokens_details").path("reasoning_tokens").asLong(0), ms);
    }

    @Test void measureTheFifteenAcceptanceRequests() throws Exception {
        String model = System.getenv().getOrDefault("KOLYN_LIVE_MODEL", "gpt-6-luna");
        int runs = Integer.parseInt(System.getenv().getOrDefault("KOLYN_LIVE_RUNS", "1"));
        boolean compare = "1".equals(System.getenv("KOLYN_LIVE_COMPARE"));
        Path out = Files.createDirectories(Path.of("target/kolyn-quick-live"));
        var rows = new ArrayList<String>();
        rows.add("| # | Запрос | Запуск | Режим | Вызовов | Вход | Выход | Reasoning | Время, с | Ошибки проверки |");
        rows.add("|---|---|---|---|---|---|---|---|---|---|");
        String context = JSON.writeValueAsString(Map.of("lessonTitle", "Математика, 6 класс"));
        for (int index = 0; index < REQUESTS.size(); index++) for (int run = 1; run <= runs; run++) {
            String request = REQUESTS.get(index);
            Call quick = call(model, KolinQuickSceneSpec.INSTRUCTIONS, "kolyn_quick_scene", KolinQuickSceneSpec.providerSchema(), context, request, 4096, "low");
            String mode = quick.status(), problems = "";
            int calls = 1; long input = quick.inputTokens(), output = quick.outputTokens(), reasoning = quick.reasoningTokens(), ms = quick.ms();
            if ("completed".equals(quick.status())) {
                JsonNode root = JSON.readTree(quick.text());
                mode = root.path("mode").asString("");
                if ("scene".equals(mode)) {
                    try {
                        var source = KolinQuickSceneSpec.source(KolinQuickSceneSpec.canonical(root.path("scene")), root.path("brief").asString(""));
                        Files.writeString(out.resolve("scene-" + (index + 1) + "-" + run + ".json"), JSON.writerWithDefaultPrettyPrinter().writeValueAsString(source));
                    } catch (KolinQuickSceneSpec.InvalidScene invalid) { problems = invalid.problems().toString(); }
                } else if ("studio".equals(mode) || "advanced".equals(mode)) {
                    boolean advanced = "advanced".equals(mode);
                    Call app = call(model, KolinGeneratedAppSpec.INSTRUCTIONS, "kolyn_generated_app", KolinGeneratedAppSpec.providerSchema(),
                            JSON.writeValueAsString(Map.of("lessonTitle", "Математика, 6 класс", "brief", root.path("brief").asString(request))), request, advanced ? 48000 : 12000, advanced ? "medium" : "low");
                    calls++; input += app.inputTokens(); output += app.outputTokens(); reasoning += app.reasoningTokens(); ms += app.ms();
                    if (!"completed".equals(app.status())) problems = app.status();
                    else try { KolinGeneratedAppSpec.canonical(JSON.readTree(app.text())); } catch (KolinGeneratedAppSpec.InvalidSource invalid) { problems = invalid.problems().toString(); }
                }
            } else problems = quick.text().length() > 200 ? quick.text().substring(0, 200) : quick.text();
            rows.add(row(index + 1, request, run, mode, calls, input, output, reasoning, ms, problems));
            if (compare) {
                Call old = call(model, KolinGeneratedAppSpec.INSTRUCTIONS, "kolyn_generated_app", KolinGeneratedAppSpec.providerSchema(),
                        JSON.writeValueAsString(Map.of("lessonTitle", "Математика, 6 класс", "brief", request)), request, 48000, "medium");
                String oldProblems = old.status();
                if ("completed".equals(old.status())) try { KolinGeneratedAppSpec.canonical(JSON.readTree(old.text())); oldProblems = ""; }
                    catch (KolinGeneratedAppSpec.InvalidSource invalid) { oldProblems = invalid.problems().toString(); }
                // The earlier architecture also made a dialogue call first; only the generator call is measured here.
                rows.add(row(index + 1, request, run, "прежний генератор", 1, old.inputTokens(), old.outputTokens(), old.reasoningTokens(), old.ms(), oldProblems));
            }
        }
        Files.writeString(out.resolve("report.md"), String.join("\n", rows) + "\n");
        System.out.println(String.join("\n", rows));
    }
    private static String row(int number, String request, int run, String mode, int calls, long input, long output, long reasoning, long ms, String problems) {
        return "| " + number + " | " + request + " | " + run + " | " + mode + " | " + calls + " | " + input + " | " + output + " | " + reasoning + " | "
                + String.format(java.util.Locale.ROOT, "%.1f", ms / 1000.0) + " | " + problems.replace("|", "/").replace("\n", " ") + " |";
    }
}
