package com.mcschool.flashcard.lessons;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.mcschool.flashcard.skills.SkillBoardService;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Flow;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PostLessonSkillAnalysisUsageTest {
    private static final String PUPIL = "PRIVATE_PUPIL_NAME";
    private static final String CLASSMATE = "PRIVATE_CLASSMATE_NAME";
    private static final String TRANSCRIPT = "PRIVATE_TRANSCRIPT_LINE";
    private static final String SUMMARY = "PRIVATE_SUMMARY";
    private static final String API_KEY = "PRIVATE_API_KEY";
    private static final String ACTUAL_MODEL = "fixture-snapshot";
    private static final SkillBoardService.Node SKILL = new SkillBoardService.Node(
            "fractions", "skill", "Fractions", "", "", "", "", "blue", 0, 0, false);

    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = mock(HttpClient.class);
    private final Queue<HttpResponse<String>> replies = new ArrayDeque<>();
    private final List<Integer> budgets = new ArrayList<>();
    private final Logger logger = (Logger) LoggerFactory.getLogger(PostLessonSkillUsage.class);
    private final ListAppender<ILoggingEvent> logs = new ListAppender<>();

    @BeforeEach
    void prepareTransportAndLogs() throws Exception {
        when(http.<String>send(any(HttpRequest.class), any())).thenAnswer(call -> {
            HttpRequest request = call.getArgument(0);
            budgets.add(json.readTree(body(request)).get("max_output_tokens").asInt());
            return replies.remove();
        });
        logs.start();
        logger.addAppender(logs);
    }

    @AfterEach
    void detachAndCheckPrivacy() {
        logger.detachAppender(logs);
        logs.stop();
        for (ILoggingEvent event : logs.list) {
            assertThat(event.getFormattedMessage()).doesNotContain(PUPIL, CLASSMATE, TRANSCRIPT, SUMMARY, API_KEY);
            assertThat(event.getThrowableProxy()).isNull();
        }
    }

    @Test
    void countsEveryAttemptAcrossWindowsAndPricesTheModelReturnedByTheProvider() throws Exception {
        enqueue(200, incomplete("max_output_tokens", usage(1000, 400, 25000, 24500)));
        enqueue(200, completed(usage(650, 200, 110, 17)));
        enqueue(200, completed(usage(350, 0, 90, 18)));

        String twoWindows = TRANSCRIPT + "x".repeat(40_000) + "\n" + TRANSCRIPT + "y".repeat(30_000);
        var result = analyze(pricedService(), twoWindows);

        assertThat(result.lessonSummary()).isEqualTo(SUMMARY + " " + SUMMARY);
        assertThat(budgets).containsExactly(25000, 32000, 25000);
        var events = messages(4);
        assertThat(events.get(0)).contains("window=1 ", "attempt=1 ", "status=incomplete ",
                "incompleteReason=max_output_tokens ", "model=" + ACTUAL_MODEL + " ");
        assertUsage(events.get(0), 1000, 400, 25000, 24500);
        assertCost(events.get(0), "0.15160");
        assertThat(events.get(1)).contains("window=1 ", "attempt=2 ", "status=completed ");
        assertUsage(events.get(1), 650, 200, 110, 17);
        assertCost(events.get(1), "0.00176");
        assertThat(events.get(2)).contains("window=2 ", "attempt=1 ", "status=completed ");
        assertUsage(events.get(2), 350, 0, 90, 18);
        assertCost(events.get(2), "0.00124");
        assertThat(events.get(3)).contains("skill_review_analysis ", "status=completed ", "attempts=3 ", ACTUAL_MODEL);
        assertUsage(events.get(3), 2000, 600, 25200, 24535);
        assertCost(events.get(3), "0.15460");
        String analysisId = field(events.get(0), "analysisId");
        assertThat(analysisId).isNotBlank().isNotEqualTo("unknown");
        assertThat(events).allSatisfy(event -> assertThat(field(event, "analysisId")).isEqualTo(analysisId));
    }

    @Test
    void exhaustedRetryReportsBothChargedResponsesAndReturnsNoPartialSummary() throws Exception {
        enqueue(200, incomplete("max_output_tokens", usage(100, 0, 25000, 24000)));
        enqueue(200, incomplete("max_output_tokens", usage(120, 20, 32000, 30000)));

        assertThatThrownBy(() -> analyze(unpricedService(), TRANSCRIPT)).hasMessage("SKILL_REVIEW_AI_OUTPUT_LIMIT");

        assertThat(budgets).containsExactly(25000, 32000);
        var events = messages(3);
        assertThat(events.get(0)).contains("status=incomplete ", "costUsd=unknown");
        assertThat(events.get(1)).contains("status=incomplete ", "costUsd=unknown");
        assertThat(events.get(2)).contains("status=failed ", "attempts=2 ", "costUsd=unknown");
        assertUsage(events.get(2), 220, 20, 57000, 54000);
    }

    @Test
    void contentFilterIsTerminalEvenWhenResponseContainsAParseableSummary() throws Exception {
        enqueue(200, incomplete("content_filter", usage(100, 20, 51, 15)));

        assertThatThrownBy(() -> analyze(unpricedService(), TRANSCRIPT)).hasMessage("SKILL_REVIEW_AI_INCOMPLETE");

        assertThat(budgets).containsExactly(25000);
        var events = messages(2);
        assertUsage(events.get(0), 100, 20, 51, 15);
        assertThat(events.get(0)).contains("incompleteReason=content_filter ");
        assertThat(events.get(1)).contains("status=failed ", "attempts=1 ", "costUsd=unknown");
    }

    @Test
    void failedRetryWithNoUsageDoesNotTurnAnUnknownTotalIntoAPartialBill() throws Exception {
        enqueue(200, incomplete("max_output_tokens", usage(1000, 400, 25000, 24500)));
        enqueue(503, Map.of("error", Map.of("message", PUPIL + " " + TRANSCRIPT)));

        assertThatThrownBy(() -> analyze(pricedService(), TRANSCRIPT)).hasMessage("SKILL_REVIEW_AI_HTTP_503");

        assertThat(budgets).containsExactly(25000, 32000);
        var events = messages(3);
        assertCost(events.get(0), "0.1516");
        assertThat(events.get(1)).contains("model=unknown ", "inputTokens=unknown ", "outputTokens=unknown ", "costUsd=unknown");
        assertThat(events.get(2)).contains("status=failed ", "attempts=2 ", "costUsd=unknown");
    }

    @Test
    void invalidOutputStillCountsTheCompletedProviderAttempt() throws Exception {
        var response = new java.util.LinkedHashMap<>(completed(usage(1000, 400, 250, 200)));
        response.put("output", List.of(Map.of("content", List.of(Map.of("type", "output_text", "text", TRANSCRIPT)))));
        enqueue(200, response);

        assertThatThrownBy(() -> analyze(pricedService(), TRANSCRIPT)).isInstanceOf(tools.jackson.core.JacksonException.class);

        assertThat(budgets).containsExactly(25000);
        var events = messages(2);
        assertThat(events.get(0)).contains("status=completed ");
        assertThat(events.get(1)).contains("status=failed ", "attempts=1 ");
        for (String event : events) {
            assertUsage(event, 1000, 400, 250, 200);
            assertCost(event, "0.0031");
        }
    }

    @Test
    void completedResponseWithMissingMetadataKeepsTheSummaryAndReportsUnknownFields() throws Exception {
        var partial = new java.util.LinkedHashMap<>(completed(Map.of("input_tokens", 320, "output_tokens", 45)));
        partial.remove("model");
        enqueue(200, partial);

        assertThat(analyze(pricedService(), TRANSCRIPT).lessonSummary()).isEqualTo(SUMMARY);

        assertThat(budgets).containsExactly(25000);
        var events = messages(2);
        assertThat(events.get(0)).contains("model=unknown ");
        for (String event : events) {
            assertThat(field(event, "inputTokens")).isEqualTo("320");
            assertThat(field(event, "outputTokens")).isEqualTo("45");
            assertThat(field(event, "cachedInputTokens")).isEqualTo("unknown");
            assertThat(field(event, "reasoningTokens")).isEqualTo("unknown");
            assertThat(field(event, "costUsd")).isEqualTo("unknown");
        }
    }

    private PostLessonSkillAnalysisService unpricedService() {
        return new PostLessonSkillAnalysisService(API_KEY, "requested-alias", json, http);
    }

    private PostLessonSkillAnalysisService pricedService() {
        var fixtureRates = new SkillReviewPricing(ACTUAL_MODEL, "default", "2", "1", "6", "", "", "");
        return new PostLessonSkillAnalysisService(API_KEY, "requested-alias", json, http, fixtureRates);
    }

    private PostLessonSkillAnalysisService.AnalysisResult analyze(PostLessonSkillAnalysisService service, String transcript) throws Exception {
        return service.analyzeWithSummary(PUPIL, 6, "school", List.of(SKILL), "", transcript, List.of(), Set.of(), "",
                new PostLessonSkillAnalysisService.LessonTimeline("", List.of(CLASSMATE)));
    }

    @SuppressWarnings("unchecked")
    private void enqueue(int status, Map<String, Object> responseBody) {
        HttpResponse<String> reply = mock(HttpResponse.class);
        when(reply.statusCode()).thenReturn(status);
        when(reply.body()).thenReturn(json.writeValueAsString(responseBody));
        replies.add(reply);
    }

    private static Map<String, Object> usage(int input, int cached, int output, int reasoning) {
        return Map.of("input_tokens", input, "input_tokens_details", Map.of("cached_tokens", cached),
                "output_tokens", output, "output_tokens_details", Map.of("reasoning_tokens", reasoning));
    }

    private Map<String, Object> completed(Map<String, Object> usage) {
        String text = json.writeValueAsString(Map.of("observations", List.of(), "lessonSummary", SUMMARY));
        return Map.of("model", ACTUAL_MODEL, "service_tier", "default", "status", "completed", "usage", usage,
                "output", List.of(Map.of("content", List.of(Map.of("type", "output_text", "text", text)))));
    }

    private Map<String, Object> incomplete(String reason, Map<String, Object> usage) {
        var envelope = new java.util.LinkedHashMap<>(completed(usage));
        envelope.put("status", "incomplete");
        envelope.put("incomplete_details", Map.of("reason", reason));
        return envelope;
    }

    private List<String> messages(int expected) {
        assertThat(logs.list).hasSize(expected);
        return logs.list.stream().map(ILoggingEvent::getFormattedMessage).toList();
    }

    private static void assertUsage(String event, int input, int cached, int output, int reasoning) {
        assertThat(field(event, "inputTokens")).isEqualTo(String.valueOf(input));
        assertThat(field(event, "cachedInputTokens")).isEqualTo(String.valueOf(cached));
        assertThat(field(event, "outputTokens")).isEqualTo(String.valueOf(output));
        assertThat(field(event, "reasoningTokens")).isEqualTo(String.valueOf(reasoning));
    }

    private static void assertCost(String event, String expected) {
        assertThat(new BigDecimal(field(event, "costUsd"))).isEqualByComparingTo(expected);
    }

    private static String field(String event, String name) {
        return Arrays.stream(event.split(" ")).filter(token -> token.startsWith(name + "="))
                .findFirst().orElseThrow().substring(name.length() + 1);
    }

    private static String body(HttpRequest request) throws Exception {
        var result = new CompletableFuture<String>();
        var bytes = new ByteArrayOutputStream();
        request.bodyPublisher().orElseThrow().subscribe(new Flow.Subscriber<ByteBuffer>() {
            public void onSubscribe(Flow.Subscription subscription) { subscription.request(Long.MAX_VALUE); }
            public void onNext(ByteBuffer buffer) {
                byte[] chunk = new byte[buffer.remaining()];
                buffer.get(chunk);
                bytes.writeBytes(chunk);
            }
            public void onError(Throwable error) { result.completeExceptionally(error); }
            public void onComplete() { result.complete(bytes.toString(StandardCharsets.UTF_8)); }
        });
        return result.get(2, TimeUnit.SECONDS);
    }
}
