package com.mcschool.flashcard.liveclasses;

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
    @Value("${KOLYN_APP_REASONING_EFFORT:medium}") private String effort = "medium";
    @Value("${KOLYN_APP_TIMEOUT_SECONDS:420}") private int timeoutSeconds = 420;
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
     * The default is the school owner's account only. "off" or an empty value disables the feature.
     */
    public boolean enabledFor(AuthenticatedUser teacher) {
        if (teacher == null || teacher.id() == null || teacher.role() != Role.TEACHER) return false;
        String configured = enabledTeachers == null ? "" : enabledTeachers.trim();
        if (configured.isEmpty() || "off".equalsIgnoreCase(configured)) return false;
        if ("*".equals(configured)) return true;
        String id = teacher.id().toString();
        for (String allowed : configured.split("[,;\\s]+")) if (id.equalsIgnoreCase(allowed.trim())) return true;
        return false;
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
            String brief, String question, List<Map<String,String>> history, UUID previousVersionId) {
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
        context.put("lessonTitle", room.getTitle());
        context.put("brief", brief);
        if (teachingMethods != null && !teachingMethods.isBlank()) context.put("teachingMethods", teachingMethods.strip().substring(0, Math.min(8000, teachingMethods.strip().length())));
        if (previous != null) { context.put("editRequest", true); context.put("previousApp", sourceForModel(previous.sourceJson())); }
        submit(version, context, List.copyOf(history), question);
        return version;
    }

    private void submit(KolinGeneratedAppStore.Version version, Map<String,Object> context, List<Map<String,String>> history, String request) {
        try {
            executor.execute(() -> {
                try { generate(version, context, history, request); }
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
    private void generate(KolinGeneratedAppStore.Version first, Map<String,Object> context, List<Map<String,String>> history, String request) {
        var version = first;
        while (true) {
            UUID usage = store.startUsage(version);
            long started = System.nanoTime();
            AiLessonPilotService.KolinAppReply reply;
            try {
                reply = ai.kolinGeneratedApp(mapper.writeValueAsString(context), history, request, maxOutputTokens, effort, Duration.ofSeconds(timeoutSeconds));
            } catch (Exception ex) {
                if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
                String code = KolinTaskService.providerStatus(ex);
                store.finishUsage(usage, "FAILED", code, null, null, null, null, null, null, price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(started));
                store.finish(version.id(), "GENERATING", "FAILED", null, code);
                log.warn("Kolyn app provider request failed: versionId={} kind={} reason={}", version.id(), version.requestKind(), code);
                return;
            }
            boolean completed = "completed".equals(reply.status());
            String incomplete = completed ? null : "INCOMPLETE_" + Objects.toString(reply.incompleteReason(), "RESPONSE").toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]+", "_");
            store.finishUsage(usage, completed ? "SUCCEEDED" : "FAILED", incomplete, reply.model(), reply.responseId(), reply.inputTokens(),
                    reply.cachedInputTokens(), reply.outputTokens(), reply.reasoningTokens(), price(inputPrice), price(cachedInputPrice), price(outputPrice), elapsed(started));
            log.info("Kolyn app provider request: versionId={} kind={} attempt={} status={} inputTokens={} outputTokens={} ms={}",
                    version.id(), version.requestKind(), version.repairAttempt(), reply.status(), reply.inputTokens(), reply.outputTokens(), elapsed(started));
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
            history = List.of();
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
                : store.latestForWorksheet(version.worksheetId()).map(KolinGeneratedAppStore.Version::id).orElse(version.id()));
        if (version.sourceJson() != null) {
            JsonNode source = mapper.readTree(version.sourceJson());
            for (String field : List.of("title", "goal", "description", "instructions", "teacherNote", "language"))
                result.put(field, source.path(field).asString(""));
        }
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
            context.put("lessonTitle", room.getTitle());
            context.put("previousApp", sourceForModel(version.sourceJson()));
            context.put("validationFailure", problems);
            return new Object[] {next, context};
        });
        if (repair != null) {
            var next = (KolinGeneratedAppStore.Version) repair[0];
            @SuppressWarnings("unchecked") var context = (Map<String,Object>) repair[1];
            try { submit(next, context, List.of(), repairRequest(next.requestText())); }
            catch (KolinRequestException busy) { /* The failed repair row already explains itself to the teacher. */ }
            return info(room, store.find(next.id()).orElseThrow());
        }
        return info(room, store.find(versionId).orElseThrow());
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
