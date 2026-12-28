package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.lessons.AiLessonPilotService;
import com.mcschool.flashcard.lessons.PersonalLessonWorkbookService;
import com.mcschool.flashcard.liveclasses.dto.AnnotationOperationRequest;
import com.mcschool.flashcard.users.Role;
import jakarta.annotation.PreDestroy;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Kolyn Interactive Studio: model-written mini applications (generated_app).
 *
 * <p>The server never executes the generated code. It bounds and stores it, records what the
 * teacher's browser observed when it ran the code in the sandbox, allows a limited number of
 * repair requests, and places a confirmed version on a board as a reference plus small state.
 */
@Service
public class KolinGeneratedAppService {
    private static final Logger log = LoggerFactory.getLogger(KolinGeneratedAppService.class);
    /** Additional model requests after the first one, per teacher request. Never unbounded. */
    static final int MAX_REPAIRS = 2;

    public record Problem(@NotBlank @Pattern(regexp="[A-Z][A-Z0-9_]{1,47}") String code, @Size(max=300) String detail) {}
    public record ValidationReport(boolean passed, @Size(max=12) List<@Valid Problem> problems,
                                   @Min(0) @Max(600000) Integer durationMs) {}
    /** One raster of the draft's first screen, made by the sandbox in the teacher's browser. */
    public record ReviewRequest(@NotBlank @Size(max=1_600_000) @Pattern(regexp="^data:image/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$") String picture) {}
    public record PlacementRequest(@NotBlank @Pattern(regexp="student|group") String targetType, UUID studentId) {}

    private final KolinGeneratedAppStore store;
    private final OnlineClassAccessService access;
    private final AiLessonPilotService ai;
    private final KolinTaskRoster roster;
    private final PersonalLessonWorkbookService personal;
    private final KolinWorkbookAppendService append;
    private final ObjectMapper mapper;
    private final TransactionTemplate transactions;
    @Autowired @Lazy private OnlineClassAnnotationService annotations;

    @Value("${KOLYN_GENERATED_APPS_TEACHER_IDS:14e3c7c1-1fc8-41bd-858a-6c20efdd957a}")
    private String enabledTeachers = "";
    /** Reserved for Mindcrafti Teaching Intelligence: curated explanation methods handed to the model as reference text. Empty today. */
    @Value("${KOLYN_TEACHING_METHODS:}") private String teachingMethods = "";
    @Value("${KOLYN_APP_MAX_OUTPUT_TOKENS:48000}") private int maxOutputTokens = 48000;
    @Value("${KOLYN_APP_REASONING_EFFORT:low}") private String effort = "low";
    @Value("${KOLYN_APP_TIMEOUT_SECONDS:180}") private int timeoutSeconds = 180;
    /** Kolyn Quick, Studio and Advanced. Fail-closed like the feature itself: the owner's account by default. */
    @Value("${KOLYN_QUICK_TEACHER_IDS:14e3c7c1-1fc8-41bd-858a-6c20efdd957a}") private String quickTeachers = "";
    /** Visual self-check by picture. "off" disables it; it is only ever run for teachers who have Kolyn Quick. */
    @Value("${KOLYN_VISUAL_REVIEW:on}") private String visualReview = "on";
    @Value("${KOLYN_VISUAL_REVIEW_MAX_OUTPUT_TOKENS:4096}") private int reviewMaxOutputTokens = 4096;
    @Value("${KOLYN_VISUAL_REVIEW_TIMEOUT_SECONDS:40}") private int reviewTimeoutSeconds = 40;
    @Value("${KOLYN_QUICK_MAX_OUTPUT_TOKENS:8192}") private int quickMaxOutputTokens = 8192;
    @Value("${KOLYN_QUICK_REASONING_EFFORT:medium}") private String quickEffort = "medium";
    @Value("${KOLYN_QUICK_TIMEOUT_SECONDS:60}") private int quickTimeoutSeconds = 60;
    @Value("${KOLYN_STUDIO_MAX_OUTPUT_TOKENS:20000}") private int studioMaxOutputTokens = 20000;
    @Value("${KOLYN_STUDIO_REASONING_EFFORT:medium}") private String studioEffort = "medium";
    @Value("${KOLYN_ADVANCED_MAX_OUTPUT_TOKENS:48000}") private int advancedMaxOutputTokens = 48000;
    // Low since the kit draws and rotates 3D bodies itself: the model writes a short script, not an engine.
    @Value("${KOLYN_ADVANCED_REASONING_EFFORT:low}") private String advancedEffort = "low";
    /** Keeps a version that is really being generated alive; one that lost its server (a deploy) fails within a minute. */
    private final java.util.concurrent.ScheduledExecutorService heartbeats = java.util.concurrent.Executors.newSingleThreadScheduledExecutor(task -> {
        var thread = new Thread(task, "kolyn-app-heartbeat"); thread.setDaemon(true); return thread; });
    private java.util.concurrent.ScheduledFuture<?> beat(UUID versionId) {
        return heartbeats.scheduleAtFixedRate(() -> { try { store.touch(versionId); } catch (RuntimeException ignored) { /* the next beat tries again */ } },
                15, 15, java.util.concurrent.TimeUnit.SECONDS);
    }
    @Value("${KOLYN_APP_INPUT_PRICE_USD_PER_MILLION:${KOLYN_PAGE_INPUT_PRICE_USD_PER_MILLION:}}") private String inputPrice = "";
    @Value("${KOLYN_APP_CACHED_INPUT_PRICE_USD_PER_MILLION:${KOLYN_PAGE_CACHED_INPUT_PRICE_USD_PER_MILLION:}}") private String cachedInputPrice = "";
    @Value("${KOLYN_APP_OUTPUT_PRICE_USD_PER_MILLION:${KOLYN_PAGE_OUTPUT_PRICE_USD_PER_MILLION:}}") private String outputPrice = "";

    /** Small and bounded: a burst of requests is refused as busy, never queued without limit. */
    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(2, 2, 30, TimeUnit.SECONDS, new ArrayBlockingQueue<>(4),
            runnable -> { var thread = new Thread(runnable, "kolyn-app-generation"); thread.setDaemon(true); return thread; });

    public KolinGeneratedAppService(KolinGeneratedAppStore store, OnlineClassAccessService access, AiLessonPilotService ai,
            KolinTaskRoster roster, PersonalLessonWorkbookService personal, KolinWorkbookAppendService append,
            ObjectMapper mapper, org.springframework.transaction.PlatformTransactionManager transactionManager) {
        this.store = store; this.access = access; this.ai = ai; this.roster = roster; this.personal = personal;
        this.append = append; this.mapper = mapper; this.transactions = new TransactionTemplate(transactionManager);
    }
    @PreDestroy void stop() { executor.shutdownNow(); }

    /**
     * Fail-closed rollout. One teacher UUID, a comma/semicolon/space separated allowlist, or "*".
     * A list with the school owner also covers the teachers who have the owner's full version. "off" or an empty value disables the feature.
     */
    public boolean enabledFor(AuthenticatedUser teacher) { return allowed(teacher, enabledTeachers); }
    /** Quick scenes and the three generation tiers. Never wider than the generated app feature itself. */
    public boolean quickEnabledFor(AuthenticatedUser teacher) { return enabledFor(teacher) && allowed(teacher, quickTeachers); }
    public boolean reviewEnabledFor(AuthenticatedUser teacher) { return quickEnabledFor(teacher) && !"off".equalsIgnoreCase(Objects.toString(visualReview, "").trim()); }
    private static boolean allowed(AuthenticatedUser teacher, String list) {
        if (teacher == null || teacher.id() == null || teacher.role() != Role.TEACHER) return false;
        return listed(teacher.id(), list);
    }
    private static boolean listed(UUID teacherId, String list) {
        String configured = list == null ? "" : list.trim();
        if (configured.isEmpty() || "off".equalsIgnoreCase(configured)) return false;
        if ("*".equals(configured)) return true;
        List<String> ids = java.util.Arrays.stream(configured.split("[,;\\s]+")).map(id -> id.toLowerCase(java.util.Locale.ROOT)).toList();
        return ids.contains(teacherId.toString())
                || FullVersionTeachers.coveredBy(ids.contains(FullVersionTeachers.OWNER.toString()), teacherId);
    }
    public boolean enabled(AuthenticatedUser teacher, UUID classId) {
        access.requireHost(teacher, classId);
        return enabledFor(teacher);
    }
    private void requireEnabled(AuthenticatedUser teacher) {
        if (!enabledFor(teacher)) throw new ResourceNotFoundException("Generated app not found");
    }

    /** "Объясни ... интерактивно" must reach intent routing instead of the plain-text explanation shortcut. */
    public static boolean mentionsInteractive(String question) {
        return question != null && java.util.regex.Pattern.compile(
                "(?iu)интер(?:а)?ктив|анимац|анимир|симуляц|визуализ|мини-?приложен|приложени|тренаж[её]р|\\bигр[ауые]\\b|"
                + "interaktiv|animation|animier|simulation|visualisier|\\bspiel\\b|\\bapp\\b|interactive|\\bgame\\b").matcher(question).find();
    }

    /** What the conversation model may know about the previous app draft: no source, only its description. */
    public Map<String,Object> draftSummary(UUID versionId) {
        var result = new LinkedHashMap<String,Object>();
        result.put("kind", "app");
        store.find(versionId).ifPresent(version -> {
            result.put("status", version.status());
            if (version.sourceJson() != null) {
                JsonNode source = mapper.readTree(version.sourceJson());
                for (String field : List.of("title", "goal", "description", "language")) result.put(field, source.path(field).asString(""));
            }
        });
        return result;
    }

    /** Starts generation in the background and returns the version the client will poll. */
    public KolinGeneratedAppStore.Version start(AuthenticatedUser teacher, OnlineClass room, UUID worksheetId, boolean edit,
            String brief, String question, UUID previousVersionId) {
        return start(teacher, room, worksheetId, edit, brief, question, previousVersionId, null);
    }
    /**
     * tier is "studio", "advanced" or null. Null keeps the limits of the original generator; an edit
     * inherits the tier its app was written with. The generator never receives the chat history:
     * the brief is self-contained, and the thread may quote pupils or the transcript.
     */
    public KolinGeneratedAppStore.Version start(AuthenticatedUser teacher, OnlineClass room, UUID worksheetId, boolean edit,
            String brief, String question, UUID previousVersionId, String tier) {
        requireEnabled(teacher);
        if (!ai.isConfigured()) throw KolinRequestException.failed();
        if (store.generating(room.getId(), teacher.id())) throw KolinRequestException.busy();
        var previous = !edit || previousVersionId == null ? null : store.find(previousVersionId)
                .filter(version -> version.classId().equals(room.getId()) && version.teacherId().equals(teacher.id())
                        && version.sourceJson() != null).orElse(null);
        UUID appId = previous == null ? store.createApp(room.getId(), teacher.id()) : previous.appId();
        var version = store.createVersion(appId, previous == null ? null : previous.id(), worksheetId,
                previous == null ? "CREATE" : "EDIT", question, 0);
        var context = new LinkedHashMap<String,Object>();
        context.put("brief", brief);
        if (teachingMethods != null && !teachingMethods.isBlank()) context.put("teachingMethods", teachingMethods.strip().substring(0, Math.min(8000, teachingMethods.strip().length())));
        if (previous != null) {
            context.put("editRequest", true); context.put("previousApp", sourceForModel(previous.sourceJson()));
            if (tier == null) tier = tierOf(previous.sourceJson());
        }
        submit(version, context, question, tier);
        return version;
    }

    private record Tier(String name, int maxOutputTokens, String effort) {}
    private Tier tier(String name) {
        if ("studio".equals(name)) return new Tier("studio", studioMaxOutputTokens, studioEffort);
        if ("advanced".equals(name)) return new Tier("advanced", advancedMaxOutputTokens, advancedEffort);
        return new Tier("classic", maxOutputTokens, effort);
    }
    private String tierOf(String sourceJson) {
        String name = sourceJson == null ? "" : mapper.readTree(sourceJson).path("tier").asString("");
        return List.of("studio", "advanced").contains(name) ? name : null;
    }
    /** Whether this version is a declarative Kolyn Quick scene (and so can be patched instead of rewritten). */
    public boolean isScene(UUID versionId) {
        return versionId != null && store.find(versionId).map(version -> version.sourceJson() != null
                && "scene".equals(mapper.readTree(version.sourceJson()).path("engine").asString(""))).orElse(false);
    }

    public record QuickResult(String outcome, KolinGeneratedAppStore.Version version) {}

    private static final java.util.regex.Pattern SOLID = java.util.regex.Pattern.compile(
            "(?iu)(?<![\\p{L}\\d])(?:3\\s*-?\\s*[dд]|три\\s*-?\\s*д[эе]?|3\\s*-?\\s*х?\\s*-?\\s*мерн\\p{L}*|объ[её]мн\\p{L}*|в\\s+объ[её]ме|тр[её]хмерн\\p{L}*"
            + "|как\\s+в\\s+(?:симс\\p{L}*|sims)|dreidimensional\\p{L}*|räumlich\\p{L}*|three-dimensional)(?![\\p{L}\\d])");
    private static final java.util.regex.Pattern COMPUTATIONAL = java.util.regex.Pattern.compile(
            "(?iu)мандельброт|mandelbrot|множество жу[л]?иа|julia[ -]?(?:set|menge)|фрактал|fractal|fraktal|"
            + "попиксельн|для каждого пикселя|pixel.by.pixel|численн[^ ]* интегрирован|numerical integration|numerische integration");

    static boolean needsSimulation(String question) {
        return question != null && COMPUTATIONAL.matcher(question).find();
    }

    /** The teacher explicitly asks for a figure in space ("3D", "объёмный", "трёхмерный"). */
    static boolean asksForSolid(String question) { return question != null && SOLID.matcher(question).find(); }

    /**
     * Kolyn Quick. One small model request decides whether the wish is a simple scene and, if so, already
     * returns it: the scene is validated here and is ready when this method returns, without a browser check,
     * because it contains no code. An invalid scene gets one repair request. Anything the scene language cannot
     * express continues in the background as a Studio or Advanced app. Outcomes: SCENE, APP (background), OTHER.
     */
    public QuickResult quick(AuthenticatedUser teacher, OnlineClass room, UUID worksheetId, String question, UUID previousVersionId) {
        requireEnabled(teacher);
        if (!ai.isConfigured()) throw KolinRequestException.failed();
        if (store.generating(room.getId(), teacher.id())) throw KolinRequestException.busy();
        // A flat scene cannot become a body in space by a patch: such a wish always starts a new app.
        boolean solid = asksForSolid(question);
        boolean simulation = needsSimulation(question);
        var prior = previousVersionId == null ? null : store.find(previousVersionId)
                .filter(candidate -> candidate.classId().equals(room.getId()) && candidate.teacherId().equals(teacher.id())
                        && candidate.sourceJson() != null).orElse(null);
        var previous = solid || simulation || prior == null || !isScene(prior.id()) ? null : prior;
        JsonNode previousScene = previous == null ? null : mapper.readTree(previous.sourceJson()).path("scene");
        UUID appId = previous == null ? store.createApp(room.getId(), teacher.id()) : previous.appId();
        var version = store.createVersion(appId, previous == null ? null : previous.id(), worksheetId, previous == null ? "CREATE" : "EDIT", question, 0);
        var context = new LinkedHashMap<String,Object>();
        if (teachingMethods != null && !teachingMethods.isBlank()) context.put("teachingMethods", teachingMethods.strip().substring(0, Math.min(8000, teachingMethods.strip().length())));
        if (previousScene != null) context.put("previousScene", mapper.convertValue(previousScene, Map.class));
        String brief = question;
        if (solid || simulation) {
            String shown = prior == null ? "" : mapper.readTree(prior.sourceJson()).path("title").asString("");
            if (!shown.isBlank()) question = question + "\nДо этого преподавателю было показано: «" + shown.substring(0, Math.min(120, shown.length())) + "».";
            context.put("brief", question + (solid
                    ? "\nНужно объёмное тело в пространстве (app.space), которое можно вращать, а не плоский рисунок."
                    : "\nВычисляй модель по параметрам. Для поля пикселей используй Canvas, для траектории точки используй app.board и app.table. Покажи, как параметр меняет результат."));
            submit(version, context, question, "advanced");
            return new QuickResult("APP", version);
        }
        for (int attempt = 0; ; attempt++) {
            UUID usage = store.startUsage(version);
            long started = System.nanoTime();
            AiLessonPilotService.KolinAppReply reply;
            try {
                reply = ai.kolinQuickScene(mapper.writeValueAsString(context), question, quickMaxOutputTokens, quickEffort, Duration.ofSeconds(quickTimeoutSeconds));
            } catch (Exception ex) {
                if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
                String code = KolinTaskService.providerStatus(ex);
                store.finishUsage(usage, "FAILED", code, null, null, null, null, null, null, price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(started));
                store.finish(version.id(), "GENERATING", "FAILED", null, code);
                log.warn("Kolyn quick provider request failed: versionId={} reason={}", version.id(), code);
                throw KolinRequestException.failed();
            }
            boolean completed = "completed".equals(reply.status());
            store.finishUsage(usage, completed ? "SUCCEEDED" : "FAILED", completed ? null : "INCOMPLETE", reply.model(), reply.responseId(), reply.inputTokens(),
                    reply.cachedInputTokens(), reply.outputTokens(), reply.reasoningTokens(), price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(started));
            log.info("Kolyn quick provider request: versionId={} attempt={} status={} inputTokens={} outputTokens={} reasoningTokens={} ms={}",
                    version.id(), attempt, reply.status(), reply.inputTokens(), reply.outputTokens(), reply.reasoningTokens(), elapsed(started));
            List<KolinQuickSceneSpec.Problem> problems;
            String tier = "studio";
            if (!completed) problems = List.of(new KolinQuickSceneSpec.Problem("INCOMPLETE", "the scene did not fit the quick limit"));
            else try {
                JsonNode root = mapper.readTree(reply.json());
                String mode = root.path("mode").asString("");
                if (root.path("brief").asString("").length() > 2000) throw new IllegalArgumentException("brief");
                if ("other".equals(mode)) {
                    store.finish(version.id(), "GENERATING", "FAILED", null, "NOT_APP");
                    return new QuickResult("OTHER", null);
                }
                if ("studio".equals(mode) || "advanced".equals(mode)) {
                    if (!root.path("brief").asString("").isBlank()) brief = root.path("brief").asString("");
                    context.remove("previousScene");
                    context.put("brief", brief);
                    if (root.path("plan").isObject()) context.put("teachingPlan", root.path("plan"));
                    submit(version, context, question, mode);
                    return new QuickResult("APP", version);
                }
                JsonNode scene;
                if ("patch".equals(mode) && previousScene != null) {
                    var operations = new ArrayList<KolinQuickSceneSpec.Operation>();
                    for (JsonNode item : root.path("patch"))
                        operations.add(new KolinQuickSceneSpec.Operation(item.path("op").asString(""), item.path("path").asString(""), item.path("value").asString("")));
                    scene = KolinQuickSceneSpec.patched(previousScene, operations);
                } else if ("scene".equals(mode) && root.path("scene").isObject()) scene = root.path("scene");
                else throw new KolinQuickSceneSpec.InvalidScene(List.of(new KolinQuickSceneSpec.Problem("STRUCTURE", "mode " + mode + " needs its payload")));
                var source = KolinQuickSceneSpec.checkedSource(scene, root);
                source.put("tier", "quick");
                String json = mapper.writeValueAsString(source);
                String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.getBytes(StandardCharsets.UTF_8)));
                @SuppressWarnings("unchecked") var libraries = (List<String>) source.get("libraries");
                store.storeSource(version.id(), (String) source.get("title"), String.join(",", libraries), json, sha, json.getBytes(StandardCharsets.UTF_8).length);
                // A scene is data for the trusted engine: the structural check above is its whole technical check.
                store.finish(version.id(), "PENDING_VALIDATION", "VALID", mapper.writeValueAsString(Map.of("stage", "scene", "passed", true)), null);
                return new QuickResult("SCENE", store.find(version.id()).orElseThrow());
            } catch (KolinQuickSceneSpec.InvalidScene invalid) {
                problems = invalid.problems();
                context.put("validationFailure", problems);
            } catch (Exception malformed) {
                problems = List.of(new KolinQuickSceneSpec.Problem("INVALID_JSON", "response is not the required JSON"));
            }
            store.finish(version.id(), "GENERATING", "INVALID", mapper.writeValueAsString(Map.of("stage", "scene", "problems", problems)), problems.get(0).code());
            log.info("Kolyn quick scene rejected: versionId={} attempt={} code={} detail={}", version.id(), attempt, problems.get(0).code(), problems.get(0).detail());
            version = store.createVersion(version.appId(), version.id(), version.worksheetId(), "REPAIR", version.requestText(), version.repairAttempt() + 1);
            if (attempt >= 1 || !completed) {
                // The scene language was not enough, or the answer did not fit: write a full app instead.
                context.remove("previousScene"); context.remove("validationFailure");
                context.put("brief", brief);
                submit(version, context, question, tier);
                return new QuickResult("APP", version);
            }
        }
    }

    private void submit(KolinGeneratedAppStore.Version version, Map<String,Object> context, String request, String tierName) {
        Tier tier = tier(tierName);
        try {
            executor.execute(() -> {
                try { generate(version, context, request, tier); }
                catch (RuntimeException ex) {
                    log.warn("Kolyn app generation crashed: versionId={} errorType={}", version.id(), ex.getClass().getSimpleName());
                    store.finish(version.id(), "GENERATING", "FAILED", null, "INTERNAL");
                }
            });
        } catch (RejectedExecutionException full) {
            store.finish(version.id(), "GENERATING", "FAILED", null, "BUSY");
            throw KolinRequestException.busy();
        }
    }

    /** At most 1 + MAX_REPAIRS provider requests. Each produces its own immutable version row. */
    private void generate(KolinGeneratedAppStore.Version first, Map<String,Object> context, String request, Tier tier) {
        var version = first;
        while (true) {
            UUID usage = store.startUsage(version);
            long started = System.nanoTime();
            AiLessonPilotService.KolinAppReply reply;
            var beat = beat(version.id());
            try {
                reply = ai.kolinGeneratedApp(mapper.writeValueAsString(context), List.of(), request, tier.maxOutputTokens(), tier.effort(), Duration.ofSeconds(timeoutSeconds));
            } catch (Exception ex) {
                beat.cancel(false);
                if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
                String code = KolinTaskService.providerStatus(ex);
                store.finishUsage(usage, "FAILED", code, null, null, null, null, null, null, price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(started));
                store.finish(version.id(), "GENERATING", "FAILED", null, code);
                log.warn("Kolyn app provider request failed: versionId={} kind={} reason={}", version.id(), version.requestKind(), code);
                return;
            }
            beat.cancel(false);
            boolean completed = "completed".equals(reply.status());
            String incomplete = completed ? null : "INCOMPLETE_" + Objects.toString(reply.incompleteReason(), "RESPONSE").toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]+", "_");
            store.finishUsage(usage, completed ? "SUCCEEDED" : "FAILED", incomplete, reply.model(), reply.responseId(), reply.inputTokens(),
                    reply.cachedInputTokens(), reply.outputTokens(), reply.reasoningTokens(), price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(started));
            log.info("Kolyn app provider request: versionId={} tier={} kind={} attempt={} status={} inputTokens={} outputTokens={} reasoningTokens={} ms={}",
                    version.id(), tier.name(), version.requestKind(), version.repairAttempt(), reply.status(), reply.inputTokens(), reply.outputTokens(), reply.reasoningTokens(), elapsed(started));
            if (!completed) {
                // A larger answer will not fit either. Tell the teacher instead of paying for the same failure again.
                store.finish(version.id(), "GENERATING", "FAILED", null, incomplete.length() > 48 ? incomplete.substring(0, 48) : incomplete);
                return;
            }
            List<KolinGeneratedAppSpec.Problem> problems;
            JsonNode raw = null;
            try {
                raw = mapper.readTree(reply.json());
                var source = KolinGeneratedAppSpec.canonical(raw);
                if (!"classic".equals(tier.name())) source.put("tier", tier.name());
                String json = mapper.writeValueAsString(source);
                String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.getBytes(StandardCharsets.UTF_8)));
                @SuppressWarnings("unchecked") var libraries = (List<String>) source.get("libraries");
                store.storeSource(version.id(), (String) source.get("title"), String.join(",", libraries), json, sha, json.getBytes(StandardCharsets.UTF_8).length);
                return;
            } catch (KolinGeneratedAppSpec.InvalidSource invalid) {
                problems = invalid.problems();
            } catch (Exception malformed) {
                problems = List.of(new KolinGeneratedAppSpec.Problem("INVALID_JSON", "response is not the required JSON"));
            }
            store.finish(version.id(), "GENERATING", "INVALID", mapper.writeValueAsString(Map.of("stage", "static", "problems", problems)), problems.get(0).code());
            if (version.repairAttempt() >= MAX_REPAIRS) return;
            context.remove("editRequest");
            if (raw != null && raw.path("app").isObject()) context.put("previousApp", rawForModel(raw.path("app")));
            context.put("validationFailure", problems);
            request = repairRequest(version.requestText());
            version = store.createVersion(version.appId(), version.id(), version.worksheetId(), "REPAIR", version.requestText(), version.repairAttempt() + 1);
        }
    }

    private static String repairRequest(String original) {
        return "Исправь приложение previousApp по списку validationFailure и верни полный исправленный код. Исходный запрос преподавателя: "
                + Objects.toString(original, "");
    }
    private static long elapsed(long started) { return (System.nanoTime() - started) / 1_000_000; }
    private static BigDecimal price(String value) {
        try { return value == null || value.isBlank() ? null : new BigDecimal(value.trim()); }
        catch (NumberFormatException ex) { return null; }
    }
    private Map<String,Object> sourceForModel(String sourceJson) {
        JsonNode source = mapper.readTree(sourceJson);
        var result = new LinkedHashMap<String,Object>();
        for (String field : List.of("title", "goal", "description", "instructions", "language", "html", "css", "js"))
            result.put(field, source.path(field).asString(""));
        result.put("libraries", mapper.convertValue(source.path("libraries"), List.class));
        result.put("initialState", mapper.convertValue(source.path("initialState"), Map.class));
        result.put("stateSchema", mapper.convertValue(source.path("stateSchema"), List.class));
        result.put("aspectRatio", source.path("aspectRatio").asDouble(1.3));
        result.put("requiredSelectors", mapper.convertValue(source.path("requiredSelectors"), List.class));
        return result;
    }
    /** An invalid draft is echoed back only within the size the contract allows. */
    private Map<String,Object> rawForModel(JsonNode app) {
        var result = new LinkedHashMap<String,Object>();
        int[] limits = {KolinGeneratedAppSpec.MAX_HTML, KolinGeneratedAppSpec.MAX_CSS, KolinGeneratedAppSpec.MAX_JS, 6000, 2000};
        String[] fields = {"html", "css", "js", "initialState", "title"};
        for (int i = 0; i < fields.length; i++) {
            String value = app.path(fields[i]).asString("");
            result.put(fields[i], value.length() > limits[i] ? value.substring(0, limits[i]) : value);
        }
        return result;
    }

    /** Teacher-only status for the private preview. */
    public Map<String,Object> info(AuthenticatedUser teacher, UUID classId, UUID versionId) {
        OnlineClass room = access.requireHost(teacher, classId);
        requireEnabled(teacher);
        return info(room, own(teacher, classId, versionId));
    }
    private KolinGeneratedAppStore.Version own(AuthenticatedUser teacher, UUID classId, UUID versionId) {
        return store.find(versionId).filter(version -> version.classId().equals(classId) && version.teacherId().equals(teacher.id()))
                .orElseThrow(() -> new ResourceNotFoundException("Generated app not found"));
    }
    private Map<String,Object> info(OnlineClass room, KolinGeneratedAppStore.Version version) {
        var result = new LinkedHashMap<String,Object>();
        result.put("versionId", version.id()); result.put("appId", version.appId()); result.put("versionNo", version.versionNo());
        result.put("status", version.status()); result.put("requestKind", version.requestKind());
        result.put("repairAttempt", version.repairAttempt()); result.put("maxRepairs", MAX_REPAIRS);
        result.put("failureCode", version.failureCode()); result.put("confirmed", version.confirmedAt() != null);
        // A repair is a new immutable version of the same request; the card follows this pointer.
        result.put("latestVersionId", version.worksheetId() == null ? version.id()
                : store.latestForWorksheet(version.worksheetId()).map(latest -> {
                    // A correction after the visual review that did not work out leaves the reviewed version in charge.
                    if (("FAILED".equals(latest.status()) || "INVALID".equals(latest.status())) && latest.parentVersionId() != null) {
                        var parent = store.find(latest.parentVersionId()).orElse(null);
                        for (int hops = 0; parent != null && hops < MAX_REPAIRS + 1; hops++) {
                            if ("VALID".equals(parent.status()) && "WRONG".equals(store.reviewStatus(parent.id()))) return parent.id();
                            parent = parent.parentVersionId() == null ? null : store.find(parent.parentVersionId()).orElse(null);
                        }
                    }
                    return latest.id();
                }).orElse(version.id()));
        if (version.sourceJson() != null) {
            JsonNode source = mapper.readTree(version.sourceJson());
            for (String field : List.of("title", "goal", "description", "instructions", "teacherNote", "language"))
                result.put(field, source.path(field).asString(""));
            result.put("engine", "scene".equals(source.path("engine").asString("")) ? "scene" : "code");
            result.put("tier", source.path("tier").asString(""));
        }
        result.put("reviewEnabled", listed(version.teacherId(), quickTeachers) && !room.isTerminal()
                && !"off".equalsIgnoreCase(Objects.toString(visualReview, "").trim()) && ai.isConfigured());
        result.put("review", store.reviewStatus(version.id()));
        result.put("usage", store.usageOfApp(version.appId()));
        var targets = new ArrayList<Map<String,Object>>();
        targets.add(Map.of("targetType", "group"));
        for (var pupil : roster.read(room)) targets.add(Map.of("targetType", "student", "studentId", pupil.id(), "studentName", pupil.name()));
        result.put("targets", targets);
        result.put("placements", store.placements(version.id(), room.getId()).stream().map(this::placementInfo).toList());
        return result;
    }
    private Map<String,Object> placementInfo(KolinGeneratedAppStore.Placement placement) {
        var result = new LinkedHashMap<String,Object>();
        result.put("targetType", placement.studentId() == null ? "group" : "student");
        result.put("studentId", placement.studentId()); result.put("pageNumber", placement.pageNumber());
        result.put("operationId", placement.operationId());
        return result;
    }

    /**
     * Source for the sandboxed runtime. The host reads its own drafts. Everyone else needs the version to be
     * placed on a board they may open, so an unconfirmed or foreign app is indistinguishable from a missing one.
     */
    public Map<String,Object> source(AuthenticatedUser caller, UUID classId, UUID versionId) {
        OnlineClass room = access.requireAdmitted(caller, classId);
        var version = store.find(versionId).filter(candidate -> candidate.classId().equals(classId) && candidate.sourceJson() != null)
                .orElseThrow(() -> new ResourceNotFoundException("Generated app not found"));
        boolean owner = access.isHost(caller, room) && version.teacherId().equals(caller.id());
        if (!owner && store.placements(versionId, classId).stream().noneMatch(placement -> annotations.canAccess(caller, room, placement.targetId())))
            throw new ResourceNotFoundException("Generated app not found");
        JsonNode source = mapper.readTree(version.sourceJson());
        var result = new LinkedHashMap<String,Object>();
        result.put("versionId", version.id()); result.put("runtimeVersion", version.runtimeVersion());
        result.put("sha256", version.sourceSha256());
        for (String field : List.of("title", "instructions", "language", "html", "css", "js")) result.put(field, source.path(field).asString(""));
        result.put("libraries", mapper.convertValue(source.path("libraries"), List.class));
        result.put("initialState", mapper.convertValue(source.path("initialState"), Map.class));
        result.put("stateSchema", mapper.convertValue(source.path("stateSchema"), List.class));
        result.put("aspectRatio", source.path("aspectRatio").asDouble(1.3));
        if (owner) result.put("requiredSelectors", mapper.convertValue(source.path("requiredSelectors"), List.class));
        return result;
    }

    /**
     * Records what the teacher's browser observed when it ran the app in the sandbox. A failed run may start
     * one of the remaining repair requests. Only a passed run makes a version eligible for a board.
     */
    public Map<String,Object> reportValidation(AuthenticatedUser teacher, UUID classId, UUID versionId, ValidationReport report) {
        OnlineClass room = access.requireHost(teacher, classId);
        requireEnabled(teacher);
        var repair = transactions.execute(status -> {
            var version = store.findForUpdate(versionId).filter(candidate -> candidate.classId().equals(classId)
                    && candidate.teacherId().equals(teacher.id())).orElseThrow(() -> new ResourceNotFoundException("Generated app not found"));
            if (!"PENDING_VALIDATION".equals(version.status())) return null; // Idempotent: the first report decides.
            var problems = report.problems() == null ? List.<Problem>of() : report.problems();
            String stored = mapper.writeValueAsString(Map.of("stage", "runtime", "passed", report.passed(), "problems", problems,
                    "durationMs", report.durationMs() == null ? 0 : report.durationMs()));
            if (report.passed() && problems.isEmpty()) { store.finish(versionId, "PENDING_VALIDATION", "VALID", stored, null); return null; }
            store.finish(versionId, "PENDING_VALIDATION", "INVALID", stored, problems.isEmpty() ? "RUNTIME_CHECK" : problems.get(0).code());
            if (version.repairAttempt() >= MAX_REPAIRS || room.isTerminal() || store.generating(classId, teacher.id())) return null;
            var next = store.createVersion(version.appId(), version.id(), version.worksheetId(), "REPAIR", version.requestText(), version.repairAttempt() + 1);
            var context = new LinkedHashMap<String,Object>();
            context.put("previousApp", sourceForModel(version.sourceJson()));
            context.put("validationFailure", problems);
            return new Object[] {next, context, version};
        });
        if (repair != null) {
            var next = (KolinGeneratedAppStore.Version) repair[0];
            @SuppressWarnings("unchecked") var context = (Map<String,Object>) repair[1];
            try { submit(next, context, repairRequest(next.requestText()), tierOf(((KolinGeneratedAppStore.Version) repair[2]).sourceJson())); }
            catch (KolinRequestException busy) { /* The failed repair row already explains itself to the teacher. */ }
            return info(room, store.find(next.id()).orElseThrow());
        }
        return info(room, store.find(versionId).orElseThrow());
    }

    /**
     * Visual self-check. The teacher's browser sends one picture of the ready draft; the model compares it with
     * the request. A clear mismatch starts a new immutable version, subject to the same shared repair budget.
     * Each corrected version gets its own check. The reviewed version stays usable. Any failure of the review itself changes nothing.
     * The picture is drawn by untrusted code, so a verdict is advice for a repair and never a proof of correctness.
     */
    public Map<String,Object> review(AuthenticatedUser teacher, UUID classId, UUID versionId, ReviewRequest request) {
        OnlineClass room = access.requireHost(teacher, classId);
        requireEnabled(teacher);
        var version = own(teacher, classId, versionId);
        if (room.isTerminal() || version.confirmedAt() != null || !reviewEnabledFor(teacher) || !"VALID".equals(version.status()) || version.sourceJson() == null || !ai.isConfigured()
                || !store.claimReview(versionId)) return info(room, version);
        JsonNode source = mapper.readTree(version.sourceJson());
        var problems = new ArrayList<String>();
        UUID usage = store.startUsage(version);
        long started = System.nanoTime();
        try {
            String summary = source.path("title").asString("") + ". " + source.path("goal").asString("");
            if (source.path("mathChecks").size() > 0) summary += " Проверочные примеры для сопоставления с рисунком: " + source.path("mathChecks");
            var reply = ai.kolynVisualReview(Objects.toString(version.requestText(), ""), summary, request.picture(), reviewMaxOutputTokens, Duration.ofSeconds(reviewTimeoutSeconds));
            boolean completed = "completed".equals(reply.status());
            store.finishUsage(usage, completed ? "SUCCEEDED" : "FAILED", completed ? null : "INCOMPLETE", reply.model(), reply.responseId(), reply.inputTokens(),
                    reply.cachedInputTokens(), reply.outputTokens(), reply.reasoningTokens(), price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(started));
            if (!completed) { store.finishReview(versionId, "ERROR", null); return info(room, version); }
            JsonNode verdict = mapper.readTree(reply.json());
            if ("wrong".equals(verdict.path("verdict").asString("")))
                for (JsonNode item : verdict.path("problems")) if (problems.size() < 4 && !item.asString("").isBlank()) problems.add(item.asString("").strip().substring(0, Math.min(240, item.asString("").strip().length())));
            if (!"ok".equals(verdict.path("verdict").asString("")) && problems.isEmpty()) {
                store.finishReview(versionId, "ERROR", null);
                return info(room, version);
            }
            log.info("Kolyn visual review: versionId={} verdict={} problems={} ms={}", versionId, problems.isEmpty() ? "ok" : "wrong", problems.size(), elapsed(started));
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            store.finishUsage(usage, "FAILED", KolinTaskService.providerStatus(ex), null, null, null, null, null, null, price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(started));
            store.finishReview(versionId, "ERROR", null);
            log.warn("Kolyn visual review failed: versionId={} errorType={}", versionId, ex.getClass().getSimpleName());
            return info(room, version);
        }
        if (problems.isEmpty()) { store.finishReview(versionId, "OK", null); return info(room, version); }
        store.finishReview(versionId, "WRONG", mapper.writeValueAsString(Map.of("problems", problems)));
        if (version.repairAttempt() >= MAX_REPAIRS || room.isTerminal() || store.find(versionId).orElseThrow().confirmedAt() != null || store.generating(classId, teacher.id())) return info(room, version);
        var failure = problems.stream().map(detail -> Map.of("code", "VISUAL_REVIEW", "detail", detail)).toList();
        String fix = "Проверка по снимку нашла расхождения с запросом (validationFailure). Исправь именно их и верни полный результат. Исходный запрос преподавателя: "
                + Objects.toString(version.requestText(), "");
        var context = new LinkedHashMap<String,Object>();
        context.put("validationFailure", failure);
        if ("scene".equals(source.path("engine").asString(""))) {
            // A scene is corrected right here with one small request. If that does not give a valid scene, the first one stays.
            context.put("previousScene", mapper.convertValue(source.path("scene"), Map.class));
            UUID repairUsage = store.startUsage(version);
            long repairStarted = System.nanoTime();
            try {
                var reply = ai.kolinQuickScene(mapper.writeValueAsString(context), fix, quickMaxOutputTokens, quickEffort, Duration.ofSeconds(quickTimeoutSeconds));
                boolean completed = "completed".equals(reply.status());
                store.finishUsage(repairUsage, completed ? "SUCCEEDED" : "FAILED", completed ? null : "INCOMPLETE", reply.model(), reply.responseId(), reply.inputTokens(),
                        reply.cachedInputTokens(), reply.outputTokens(), reply.reasoningTokens(), price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(repairStarted));
                if (!completed) return info(room, version);
                JsonNode root = mapper.readTree(reply.json());
                String mode = root.path("mode").asString("");
                JsonNode scene;
                if ("patch".equals(mode)) {
                    var operations = new ArrayList<KolinQuickSceneSpec.Operation>();
                    for (JsonNode item : root.path("patch"))
                        operations.add(new KolinQuickSceneSpec.Operation(item.path("op").asString(""), item.path("path").asString(""), item.path("value").asString("")));
                    scene = KolinQuickSceneSpec.patched(source.path("scene"), operations);
                } else if ("scene".equals(mode) && root.path("scene").isObject()) scene = root.path("scene");
                else return info(room, version);
                var fixed = KolinQuickSceneSpec.checkedSource(scene, root);
                fixed.put("tier", "quick");
                String json = mapper.writeValueAsString(fixed);
                String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.getBytes(StandardCharsets.UTF_8)));
                @SuppressWarnings("unchecked") var libraries = (List<String>) fixed.get("libraries");
                var next = store.createVersion(version.appId(), version.id(), version.worksheetId(), "REPAIR", version.requestText(), version.repairAttempt() + 1);
                store.storeSource(next.id(), (String) fixed.get("title"), String.join(",", libraries), json, sha, json.getBytes(StandardCharsets.UTF_8).length);
                store.finish(next.id(), "PENDING_VALIDATION", "VALID", mapper.writeValueAsString(Map.of("stage", "scene", "passed", true, "afterReview", true)), null);
                return info(room, store.find(next.id()).orElseThrow());
            } catch (Exception ex) {
                if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
                store.finishUsage(repairUsage, "FAILED", KolinTaskService.providerStatus(ex), null, null, null, null, null, null,
                        price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(repairStarted));
                log.info("Kolyn visual review: the corrected scene was not usable, keeping the first one: versionId={} errorType={}", versionId, ex.getClass().getSimpleName());
                return info(room, version);
            }
        }
        context.put("previousApp", sourceForModel(version.sourceJson()));
        var next = store.createVersion(version.appId(), version.id(), version.worksheetId(), "REPAIR", version.requestText(), version.repairAttempt() + 1);
        try { submit(next, context, fix, tierOf(version.sourceJson())); }
        catch (KolinRequestException busy) { return info(room, version); }
        return info(room, store.find(next.id()).orElseThrow());
    }

    /**
     * Explicit confirmation by the teacher. One new page with one board object per version and destination.
     * Repeating the call returns the existing receipt, also after the lesson has ended.
     */
    public Map<String,Object> place(AuthenticatedUser teacher, UUID classId, UUID versionId, PlacementRequest request) {
        requireEnabled(teacher);
        boolean group = "group".equals(request.targetType());
        if (group == (request.studentId() != null)) throw new ConflictException("Choose one destination");
        String target = group ? "board-1" : PersonalBoard.workbookTargetIdFor(request.studentId());
        var placement = transactions.execute(status -> {
            OnlineClass room = access.requireHost(teacher, classId);
            var version = store.findForUpdate(versionId).filter(candidate -> candidate.classId().equals(classId)
                    && candidate.teacherId().equals(teacher.id())).orElseThrow(() -> new ResourceNotFoundException("Generated app not found"));
            var existing = store.placement(versionId, target);
            if (existing.isPresent()) return existing.get();
            if (!version.usable()) throw new ConflictException("KOLYN_APP_NOT_VALID", "The app has not passed its checks");
            if (room.isTerminal()) throw new ConflictException("Lesson has ended; its workbook cannot be changed");
            if (!group) personal.requireClassStudent(room, request.studentId());
            JsonNode source = mapper.readTree(version.sourceJson());
            @SuppressWarnings("unchecked") Map<String,Object> initial = mapper.convertValue(source.path("initialState"), Map.class);
            var result = append.append(teacher, room, request.studentId(), blankPage());
            var document = annotations.openDocument(teacher, classId, AnnotationTargetType.WHITEBOARD, target, result.fromPage() - 1, 595, 842);
            UUID operationId = UUID.nameUUIDFromBytes((versionId + ":" + target).getBytes(StandardCharsets.UTF_8));
            store.confirm(versionId);
            annotations.append(teacher, classId, document.id(), new AnnotationOperationRequest(operationId, AnnotationOperationType.ADD,
                    mapper.writeValueAsString(KolinGeneratedAppSpec.shape(versionId, initial, source.path("aspectRatio").asDouble(1.3)))));
            store.place(versionId, classId, teacher.id(), target, request.studentId(), document.id(), operationId, result.fromPage());
            return store.placement(versionId, target).orElseThrow();
        });
        return placementInfo(placement);
    }

    /** Accounting for this lesson: requests, tokens and cost where prices are configured. */
    public KolinGeneratedAppStore.UsageTotals usage(AuthenticatedUser teacher, UUID classId) {
        access.requireHost(teacher, classId);
        requireEnabled(teacher);
        return store.usage(classId, teacher.id());
    }

    private static byte[] blankPage() {
        try (var pdf = new org.apache.pdfbox.pdmodel.PDDocument(); var out = new java.io.ByteArrayOutputStream()) {
            pdf.addPage(new org.apache.pdfbox.pdmodel.PDPage(org.apache.pdfbox.pdmodel.common.PDRectangle.A4));
            pdf.save(out);
            return out.toByteArray();
        } catch (java.io.IOException ex) { throw new IllegalStateException("Cannot prepare app page", ex); }
    }
}
