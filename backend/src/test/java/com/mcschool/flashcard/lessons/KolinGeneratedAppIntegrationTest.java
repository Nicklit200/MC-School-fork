package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.*;
import com.mcschool.flashcard.liveclasses.dto.AnnotationOperationRequest;
import com.mcschool.flashcard.users.*;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Generated apps against real PostgreSQL: generation and bounded repair, immutable versions, explicit and
 * idempotent placement, rights and revisions of state updates, replay after reopening, source access.
 * The model is replaced by canned replies; all people and lessons are synthetic.
 */
@SpringBootTest
@TestPropertySource(properties={"app.online-classes.enabled=true", "KOLYN_GENERATED_APPS_TEACHER_IDS=*"})
@EnabledIf("databaseAvailable")
@DirtiesContext(classMode=DirtiesContext.ClassMode.AFTER_CLASS)
class KolinGeneratedAppIntegrationTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    @Autowired private KolinGeneratedAppService apps;
    @Autowired private KolinGeneratedAppStore store;
    @Autowired private KolinWorksheetStore worksheets;
    @Autowired private OnlineClassAnnotationService annotations;
    @Autowired private UserRepository users;
    @Autowired private OnlineClassRepository rooms;
    @Autowired private OnlineClassParticipantRepository participants;
    @Autowired private JdbcTemplate jdbc;
    @MockitoSpyBean private AiLessonPilotService ai;
    @MockitoBean private GoogleCalendarLessonService calendar;
    private User teacher, student, stranger;
    private AuthenticatedUser host, pupil, outsider, otherTeacher;
    private OnlineClass room;

    @DynamicPropertySource static void database(DynamicPropertyRegistry p) { McpTestDatabase.properties(p); }
    static boolean databaseAvailable() { return McpTestDatabase.available(); }
    @AfterAll static void stopDatabase() { McpTestDatabase.stop(); }

    @BeforeEach void seed() {
        jdbc.execute("TRUNCATE TABLE users CASCADE");
        teacher = users.saveAndFlush(User.activeTeacher("Synthetic teacher", "apps@test.local", "apps-teacher", "unused"));
        var second = users.saveAndFlush(User.activeTeacher("Second teacher", "apps2@test.local", "apps-teacher-2", "unused"));
        student = users.saveAndFlush(User.managedStudent("Synthetic pupil", teacher));
        stranger = users.saveAndFlush(User.managedStudent("Not in this lesson", teacher));
        host = new AuthenticatedUser(teacher.getId(), null, Role.TEACHER); pupil = new AuthenticatedUser(student.getId(), null, Role.STUDENT);
        outsider = new AuthenticatedUser(stranger.getId(), null, Role.STUDENT); otherTeacher = new AuthenticatedUser(second.getId(), null, Role.TEACHER);
        var candidate = OnlineClass.forStudent(teacher, "apps-event", "apps-event", "Synthetic lesson", Instant.now().minusSeconds(300), Instant.now().plusSeconds(3600), student);
        candidate.start(Instant.now()); room = rooms.saveAndFlush(candidate);
        var admission = OnlineClassParticipant.student(room, student); admission.admit(); participants.saveAndFlush(admission);
        doReturn(true).when(ai).isConfigured();
    }

    private static Map<String,Object> app(String js) {
        var app = new LinkedHashMap<String,Object>();
        app.put("title", "Площадь круга"); app.put("goal", "Понять формулу"); app.put("description", "Секторы"); app.put("studentInstructions", "Двигай ползунок");
        app.put("teacherNote", ""); app.put("language", "ru"); app.put("html", "<div><input id=\"n\" type=\"range\"></div>"); app.put("css", "");
        app.put("js", js); app.put("libraries", List.of()); app.put("initialState", "{\"n\":8,\"t\":0}");
        app.put("stateSchema", List.of(Map.of("key","n","type","number","min",4,"max",64), Map.of("key","t","type","number","min",0,"max",100)));
        app.put("aspectRatio", 1.4); app.put("requiredSelectors", List.of("#n")); app.put("mathChecks", List.of());
        return app;
    }
    private static AiLessonPilotService.KolinAppReply reply(Map<String,Object> app) {
        return new AiLessonPilotService.KolinAppReply(JSON.writeValueAsString(Map.of("app", app)), "completed", null, "test-model", "resp_1", 1000L, 0L, 5000L, 1200L);
    }
    private UUID worksheet() { return worksheets.begin(host, room.getId(), UUID.randomUUID(), "a".repeat(64)).id(); }
    private KolinGeneratedAppStore.Version await(UUID worksheetId, String... statuses) throws Exception {
        for (int i = 0; i < 200; i++) {
            var latest = store.latestForWorksheet(worksheetId).orElseThrow();
            if (List.of(statuses).contains(latest.status())) return latest;
            Thread.sleep(50);
        }
        throw new AssertionError("generation did not settle: " + store.latestForWorksheet(worksheetId).orElseThrow().status());
    }
    /** A version that has passed both checks, without any model call. */
    private UUID validVersion() {
        UUID appId = store.createApp(room.getId(), teacher.getId());
        var version = store.createVersion(appId, null, null, "CREATE", "synthetic", 0);
        var source = KolinGeneratedAppSpec.canonical(JSON.valueToTree(Map.of("app", app("Mindcrafti.state.subscribe(function(){});"))));
        assertThat(store.storeSource(version.id(), "Площадь круга", "", JSON.writeValueAsString(source), "b".repeat(64), 100)).isTrue();
        apps.reportValidation(host, room.getId(), version.id(), new KolinGeneratedAppService.ValidationReport(true, List.of(), 900));
        return version.id();
    }
    private static String payload(UUID version, Map<String,Object> state, UUID target, UUID base, double y) {
        var shape = new LinkedHashMap<>(KolinGeneratedAppSpec.shape(version, state, 1.4));
        shape.put("y", y); shape.put("targetOperationId", target.toString()); shape.put("baseOperationId", base.toString());
        return JSON.writeValueAsString(shape);
    }
    private UUID update(AuthenticatedUser who, UUID document, UUID version, Map<String,Object> state, UUID target, UUID base) {
        UUID id = UUID.randomUUID();
        annotations.append(who, room.getId(), document, new AnnotationOperationRequest(id, AnnotationOperationType.UPDATE, payload(version, state, target, base, 0.05)));
        return id;
    }

    @Test void generationStoresTheSourceAndAccountsForTokens() throws Exception {
        doReturn(reply(app("Mindcrafti.state.subscribe(function(){});"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        var started = apps.start(host, room, sheet, false, "Покажи площадь круга секторами", "Создай анимацию", null);
        assertThat(started.status()).isEqualTo("GENERATING");
        var ready = await(sheet, "PENDING_VALIDATION");
        assertThat(ready.id()).isEqualTo(started.id());
        assertThat(ready.sourceJson()).contains("Mindcrafti.state.subscribe");
        var usage = apps.usage(host, room.getId());
        assertThat(usage.requests()).isEqualTo(1); assertThat(usage.inputTokens()).isEqualTo(1000); assertThat(usage.outputTokens()).isEqualTo(5000);
        // The app context carries the brief and nothing about people: no names, no ids, no transcript.
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai).kolinGeneratedApp(context.capture(), anyList(), anyString(), anyInt(), anyString(), any());
        assertThat(context.getValue()).contains("Покажи площадь круга").doesNotContain("Synthetic pupil").doesNotContain(student.getId().toString());
        // Not valid yet: it cannot be placed before the sandbox check has passed.
        assertThatThrownBy(() -> apps.place(host, room.getId(), ready.id(), new KolinGeneratedAppService.PlacementRequest("group", null)))
                .isInstanceOf(ConflictException.class);
        assertThat(apps.info(host, room.getId(), ready.id())).containsEntry("status", "PENDING_VALIDATION").containsEntry("latestVersionId", ready.id());
    }

    @Test void aBrokenAnswerIsRepairedAtMostTwiceAndThenReportedAsFailed() throws Exception {
        doReturn(reply(app("fetch('/api/v1/auth/me')"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        var first = apps.start(host, room, sheet, false, "brief", "question", null);
        Thread.sleep(300);
        KolinGeneratedAppStore.Version last = null;
        for (int i = 0; i < 200 && (last == null || last.repairAttempt() < 2 || !"INVALID".equals(last.status())); i++) { Thread.sleep(50); last = store.latestForWorksheet(sheet).orElseThrow(); }
        assertThat(last.status()).isEqualTo("INVALID"); assertThat(last.repairAttempt()).isEqualTo(2); assertThat(last.failureCode()).isEqualTo("JS_NETWORK");
        Thread.sleep(300);
        verify(ai, times(3)).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        var history = store.history(first.appId());
        assertThat(history).extracting(KolinGeneratedAppStore.Version::requestKind).containsExactly("CREATE", "REPAIR", "REPAIR");
        assertThat(history).allMatch(version -> version.sourceJson() == null);
        UUID lastId = last.id();
        assertThatThrownBy(() -> apps.place(host, room.getId(), lastId, new KolinGeneratedAppService.PlacementRequest("group", null))).isInstanceOf(ConflictException.class);
        assertThat(apps.usage(host, room.getId()).requests()).isEqualTo(3);
    }

    @Test void aTruncatedAnswerFailsWithoutARetry() throws Exception {
        doReturn(new AiLessonPilotService.KolinAppReply("", "incomplete", "max_output_tokens", "test-model", "resp_2", 900L, 0L, 48000L, 30000L))
                .when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        apps.start(host, room, sheet, false, "brief", "question", null);
        var failed = await(sheet, "FAILED");
        assertThat(failed.failureCode()).isEqualTo("INCOMPLETE_MAX_OUTPUT_TOKENS");
        Thread.sleep(200);
        verify(ai, times(1)).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        assertThat(apps.usage(host, room.getId()).failed()).isEqualTo(1);
    }

    @Test void aFailedSandboxRunStartsARepairThatSeesTheDiagnosticsAndThePreviousSource() throws Exception {
        doReturn(reply(app("Mindcrafti.state.subscribe(function(){});"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        var first = apps.start(host, room, sheet, false, "brief", "question", null);
        await(sheet, "PENDING_VALIDATION");
        var report = new KolinGeneratedAppService.ValidationReport(false, List.of(new KolinGeneratedAppService.Problem("BOOT_RUNTIME", "x is not defined (line 3)")), 1500);
        var next = apps.reportValidation(host, room.getId(), first.id(), report);
        assertThat(next.get("versionId")).isNotEqualTo(first.id());
        assertThat(next).containsEntry("requestKind", "REPAIR").containsEntry("repairAttempt", 1);
        assertThat(store.find(first.id()).orElseThrow().status()).isEqualTo("INVALID");
        var repaired = await(sheet, "PENDING_VALIDATION");
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai, times(2)).kolinGeneratedApp(context.capture(), anyList(), anyString(), anyInt(), anyString(), any());
        assertThat(context.getAllValues().get(1)).contains("BOOT_RUNTIME", "x is not defined", "previousApp");
        // A second report for the same version changes nothing: the first one decided.
        assertThat(apps.reportValidation(host, room.getId(), first.id(), new KolinGeneratedAppService.ValidationReport(true, List.of(), 1)).get("status")).isEqualTo("INVALID");
        assertThat(apps.reportValidation(host, room.getId(), repaired.id(), new KolinGeneratedAppService.ValidationReport(true, List.of(), 800)).get("status")).isEqualTo("VALID");
    }

    @Test void editingCreatesANewVersionOfTheSameAppAndGivesTheModelThePreviousSource() throws Exception {
        UUID previous = validVersion();
        doReturn(reply(app("Mindcrafti.state.subscribe(function(){ /* slower */ });"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        var edit = apps.start(host, room, sheet, true, "Сделай анимацию медленнее", "Сделай медленнее", previous);
        assertThat(edit.appId()).isEqualTo(store.find(previous).orElseThrow().appId());
        assertThat(edit.versionNo()).isEqualTo(2); assertThat(edit.parentVersionId()).isEqualTo(previous); assertThat(edit.requestKind()).isEqualTo("EDIT");
        await(sheet, "PENDING_VALIDATION");
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai).kolinGeneratedApp(context.capture(), anyList(), anyString(), anyInt(), anyString(), any());
        assertThat(context.getValue()).contains("previousApp", "editRequest", "Mindcrafti.state.subscribe");
        // The earlier version is untouched and still usable.
        assertThat(store.find(previous).orElseThrow().status()).isEqualTo("VALID");
    }

    /* ---------- Kolyn Quick ---------- */
    private static JsonNode sceneFile(String name) throws Exception {
        return JSON.readTree(java.nio.file.Files.readString(java.nio.file.Path.of("src/test/resources/kolyn-quick/" + name + ".json")));
    }
    private static AiLessonPilotService.KolinAppReply quickReply(String mode, Object scene, List<Map<String,String>> patch, String brief) {
        var body = new LinkedHashMap<String,Object>();
        body.put("plan", Map.of("discovery", "synthetic goal")); body.put("mode", mode); body.put("brief", brief); body.put("scene", scene); body.put("patch", patch);
        return new AiLessonPilotService.KolinAppReply(JSON.writeValueAsString(body), "completed", null, "test-model", "resp_q", 1800L, 0L, 900L, 200L);
    }

    @Test void aQuickSceneIsReadyAfterOneRequestWithoutCodeAndCanBePlacedAndSynchronised() throws Exception {
        doReturn(quickReply("scene", sceneFile("parabola"), List.of(), "Парабола с двумя ползунками")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        var result = apps.quick(host, room, sheet, "Покажи параболу с ползунками", null);
        assertThat(result.outcome()).isEqualTo("SCENE");
        assertThat(result.version().status()).isEqualTo("VALID");
        var limit = org.mockito.ArgumentCaptor.forClass(Integer.class);
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai, times(1)).kolinQuickScene(context.capture(), anyString(), limit.capture(), eq("medium"), any());
        assertThat(limit.getValue()).isEqualTo(8192);
        assertThat(context.getValue()).doesNotContain("Synthetic lesson", "Synthetic pupil").doesNotContain(student.getId().toString());
        verify(ai, never()).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        var info = apps.info(host, room.getId(), result.version().id());
        assertThat(info).containsEntry("engine", "scene").containsEntry("tier", "quick").containsEntry("status", "VALID");
        var source = apps.source(host, room.getId(), result.version().id());
        assertThat((String) source.get("js")).startsWith("KolynScene.mount(Mindcrafti,");
        assertThat(apps.usage(host, room.getId()).requests()).isEqualTo(1);
        // Same board object, same server-side state checks as any generated app.
        var placement = apps.place(host, room.getId(), result.version().id(), new KolinGeneratedAppService.PlacementRequest("group", null));
        UUID document = jdbc.queryForObject("SELECT document_id FROM kolyn_generated_app_placements WHERE version_id=?", UUID.class, result.version().id());
        UUID add = (UUID) placement.get("operationId");
        UUID moved = update(host, document, result.version().id(), Map.of("a", 2.5, "b", 1.0), add, add);
        assertThatThrownBy(() -> update(host, document, result.version().id(), Map.of("a", 99, "b", 1.0), add, moved)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> update(host, document, result.version().id(), Map.of("a", 1, "b", 1.0, "js", "alert(1)"), add, moved)).isInstanceOf(ConflictException.class);
    }

    @Test void aSmallChangeIsAPatchOfThePreviousSceneAndBecomesANewVersion() throws Exception {
        doReturn(quickReply("scene", sceneFile("parabola"), List.of(), "")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        var first = apps.quick(host, room, worksheet(), "Покажи параболу", null).version();
        doReturn(quickReply("patch", null, List.of(Map.of("op", "set", "path", "/items/0/color", "value", "\"green\""),
                Map.of("op", "set", "path", "/title", "value", "\"Parabel\"")), "")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        var edit = apps.quick(host, room, worksheet(), "Сделай график зелёным и переведи заголовок", first.id());
        assertThat(edit.outcome()).isEqualTo("SCENE");
        assertThat(edit.version().appId()).isEqualTo(first.appId());
        assertThat(edit.version().versionNo()).isEqualTo(2);
        assertThat(edit.version().parentVersionId()).isEqualTo(first.id());
        assertThat(edit.version().sourceJson()).contains("Parabel").contains("green");
        // The earlier version is immutable and still what its own card shows: that is the undo.
        assertThat(store.find(first.id()).orElseThrow().sourceJson()).doesNotContain("Parabel");
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai, times(2)).kolinQuickScene(context.capture(), anyString(), anyInt(), anyString(), any());
        assertThat(context.getAllValues().get(0)).doesNotContain("previousScene");
        assertThat(context.getAllValues().get(1)).contains("previousScene").contains("a*x^2+b");
    }

    @Test void anInvalidSceneIsRepairedOnceAndThenWrittenAsAStudioApp() throws Exception {
        var broken = (tools.jackson.databind.node.ObjectNode) sceneFile("parabola");
        ((tools.jackson.databind.node.ObjectNode) broken.path("items").get(0)).put("expr", "fetch('/api/v1/auth/me')");
        doReturn(quickReply("scene", broken, List.of(), "")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        doReturn(reply(app("Mindcrafti.state.subscribe(function(){});"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        var result = apps.quick(host, room, sheet, "Покажи параболу", null);
        assertThat(result.outcome()).isEqualTo("APP");
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai, times(2)).kolinQuickScene(context.capture(), anyString(), anyInt(), anyString(), any());
        assertThat(context.getAllValues().get(1)).contains("validationFailure").contains("EXPRESSION");
        var ready = await(sheet, "PENDING_VALIDATION");
        assertThat(ready.repairAttempt()).isEqualTo(2);
        var limit = org.mockito.ArgumentCaptor.forClass(Integer.class);
        verify(ai, times(1)).kolinGeneratedApp(anyString(), eq(List.of()), anyString(), limit.capture(), eq("medium"), any());
        assertThat(limit.getValue()).isEqualTo(20000);
        assertThat(apps.info(host, room.getId(), ready.id())).containsEntry("engine", "code").containsEntry("tier", "studio");
        assertThat(store.history(ready.appId())).extracting(KolinGeneratedAppStore.Version::status).containsExactly("INVALID", "INVALID", "PENDING_VALIDATION");
    }

    @Test void whatASceneCannotExpressGoesToStudioOrAdvancedWithItsOwnLimits() throws Exception {
        doReturn(reply(app("Mindcrafti.state.subscribe(function(){});"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        doReturn(quickReply("advanced", null, List.of(), "Вращающийся цилиндр, ползунки радиуса и высоты")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        assertThat(apps.quick(host, room, sheet, "Создай вращающийся цилиндр", null).outcome()).isEqualTo("APP");
        await(sheet, "PENDING_VALIDATION");
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai).kolinGeneratedApp(context.capture(), eq(List.of()), eq("Создай вращающийся цилиндр"), eq(48000), eq("low"), any());
        assertThat(context.getValue()).contains("Вращающийся цилиндр, ползунки", "teachingPlan", "synthetic goal");
        doReturn(quickReply("studio", null, List.of(), "Игра на сопоставление")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        UUID second = worksheet();
        apps.quick(host, room, second, "Создай игру на сопоставление графиков и формул", null);
        await(second, "PENDING_VALIDATION");
        verify(ai).kolinGeneratedApp(anyString(), eq(List.of()), eq("Создай игру на сопоставление графиков и формул"), eq(20000), eq("medium"), any());
    }

    @Test void anExplicitlySpatialRequestSkipsTheFlatSceneAndItsRoutingRequest() throws Exception {
        doReturn(reply(app("Mindcrafti.state.subscribe(function(){});"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        assertThat(apps.quick(host, room, sheet, "Сделай 3D ромб как в Симс", null).outcome()).isEqualTo("APP");
        await(sheet, "PENDING_VALIDATION");
        verify(ai, never()).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai).kolinGeneratedApp(context.capture(), eq(List.of()), eq("Сделай 3D ромб как в Симс"), eq(48000), eq("low"), any());
        assertThat(context.getValue()).contains("app.space");
    }

    @Test void aGenerationThatLostItsServerFailsWithinAboutAMinuteAndNoLongerBlocksTheTeacher() throws Exception {
        org.mockito.Mockito.doAnswer(call -> { Thread.sleep(400); return reply(app("Mindcrafti.state.subscribe(function(){});")); })
                .when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        var started = apps.quick(host, room, sheet, "Сделай 3D куб", null).version();
        // As after a deploy: the row says GENERATING but nobody has touched it for longer than the heartbeat allows.
        jdbc.update("UPDATE kolyn_generated_app_versions SET updated_at=now() - interval '80 seconds' WHERE id=? AND status='GENERATING'", started.id());
        assertThat(store.find(started.id()).orElseThrow().status()).isIn("FAILED", "PENDING_VALIDATION");
        assertThat(store.generating(room.getId(), host.id())).isFalse();
        await(sheet, "PENDING_VALIDATION");
    }

    @Test void askingToMakeAFlatSceneSpatialStartsANewAppInsteadOfPatchingTheScene() throws Exception {
        doReturn(quickReply("scene", sceneFile("rhombus"), List.of(), "Ромб")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        doReturn(reply(app("Mindcrafti.state.subscribe(function(){});"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        var flat = apps.quick(host, room, worksheet(), "Сделай графику: ромб", null);
        assertThat(flat.outcome()).isEqualTo("SCENE");
        UUID sheet = worksheet();
        var solid = apps.quick(host, room, sheet, "Сделай его объёмным, как в Симс", flat.version().id());
        assertThat(solid.outcome()).isEqualTo("APP");
        assertThat(solid.version().appId()).isNotEqualTo(flat.version().appId());
        await(sheet, "PENDING_VALIDATION");
        verify(ai, times(1)).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai).kolinGeneratedApp(context.capture(), eq(List.of()), org.mockito.ArgumentMatchers.startsWith("Сделай его объёмным, как в Симс"), eq(48000), eq("low"), any());
        assertThat(context.getValue()).contains("app.space", "До этого преподавателю было показано").doesNotContain("previousScene");
    }

    @Test void aMessageThatIsNotAnInteractiveRequestLeavesNothingBehindButItsCost() throws Exception {
        doReturn(quickReply("other", null, List.of(), "")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        var result = apps.quick(host, room, sheet, "Покажи ошибки ученика", null);
        assertThat(result.outcome()).isEqualTo("OTHER");
        assertThat(result.version()).isNull();
        assertThat(store.latestForWorksheet(sheet).orElseThrow().status()).isEqualTo("FAILED");
        assertThat(store.generating(room.getId(), teacher.getId())).isFalse();
        assertThat(apps.usage(host, room.getId()).requests()).isEqualTo(1);
    }

    @Test void aSceneThatDoesNotFitTheQuickLimitIsNotRetriedAsASceneButWrittenAsAnApp() throws Exception {
        doReturn(new AiLessonPilotService.KolinAppReply("", "incomplete", "max_output_tokens", "test-model", "resp_q", 1800L, 0L, 4096L, 3000L))
                .when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        doReturn(reply(app("Mindcrafti.state.subscribe(function(){});"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        UUID sheet = worksheet();
        assertThat(apps.quick(host, room, sheet, "Покажи что-то большое", null).outcome()).isEqualTo("APP");
        await(sheet, "PENDING_VALIDATION");
        verify(ai, times(1)).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
    }

    @Test void quickHasItsOwnAllowlistAndIsNeverWiderThanTheFeature() {
        String owner = "14e3c7c1-1fc8-41bd-858a-6c20efdd957a";
        try {
            assertThat(apps.enabledFor(host)).isTrue();
            assertThat(apps.quickEnabledFor(host)).isFalse(); // Default: the owner's account only.
            org.springframework.test.util.ReflectionTestUtils.setField(apps, "quickTeachers", teacher.getId().toString());
            assertThat(apps.quickEnabledFor(host)).isTrue();
            assertThat(apps.quickEnabledFor(otherTeacher)).isFalse();
            assertThat(apps.quickEnabledFor(pupil)).isFalse();
            org.springframework.test.util.ReflectionTestUtils.setField(apps, "quickTeachers", "*");
            org.springframework.test.util.ReflectionTestUtils.setField(apps, "enabledTeachers", "off");
            assertThat(apps.quickEnabledFor(host)).isFalse();
        } finally {
            org.springframework.test.util.ReflectionTestUtils.setField(apps, "quickTeachers", owner);
            org.springframework.test.util.ReflectionTestUtils.setField(apps, "enabledTeachers", "*");
        }
    }

    /** The review belongs to Kolyn Quick, which is owner-only by default. */
    private void withQuick() { org.springframework.test.util.ReflectionTestUtils.setField(apps, "quickTeachers", "*"); }
    @org.junit.jupiter.api.AfterEach void ownerOnlyAgain() { org.springframework.test.util.ReflectionTestUtils.setField(apps, "quickTeachers", "14e3c7c1-1fc8-41bd-858a-6c20efdd957a"); }
    private static final String PICTURE = "data:image/jpeg;base64," + "A".repeat(400);
    private static AiLessonPilotService.KolinAppReply verdict(String verdict, String... problems) {
        return new AiLessonPilotService.KolinAppReply(JSON.writeValueAsString(Map.of("verdict", verdict, "problems", List.of(problems))), "completed", null, "gpt-test", "resp_review", 900L, 0L, 40L, 10L);
    }

    @Test void estimatesStandardTokenCostAndDoesNotCountReasoningTwice() {
        var version = store.find(validVersion()).orElseThrow();
        store.finishUsage(store.startUsage(version), "SUCCEEDED", null, "gpt-6-luna", "synthetic",
                1000L, 400L, 200L, 120L, null, null, null, 50L);
        assertThat((java.math.BigDecimal) store.usageOfApp(version.appId()).get("costUsd")).isEqualByComparingTo("0.000164");
        store.finishUsage(store.startUsage(version), "SUCCEEDED", null, "unknown", "synthetic",
                100L, 0L, 10L, 1L, null, null, null, 50L);
        assertThat(store.usageOfApp(version.appId()).get("costUsd")).isNull();
    }

    @Test void theVisualReviewRunsOncePerVersionAndAnAgreeingVerdictChangesNothing() throws Exception {
        withQuick();
        doReturn(quickReply("scene", sceneFile("parabola"), List.of(), "Парабола")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        doReturn(verdict("ok")).when(ai).kolynVisualReview(anyString(), anyString(), anyString(), anyInt(), any());
        var version = apps.quick(host, room, worksheet(), "Покажи параболу с ползунками", null).version();
        assertThat(apps.info(host, room.getId(), version.id()).get("review")).isNull();
        var info = apps.review(host, room.getId(), version.id(), new KolinGeneratedAppService.ReviewRequest(PICTURE));
        assertThat(info).containsEntry("review", "OK").containsEntry("versionId", version.id()).containsEntry("latestVersionId", version.id());
        apps.review(host, room.getId(), version.id(), new KolinGeneratedAppService.ReviewRequest(PICTURE));
        var request = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai, times(1)).kolynVisualReview(request.capture(), anyString(), eq(PICTURE), anyInt(), any());
        assertThat(request.getValue()).isEqualTo("Покажи параболу с ползунками");
        verify(ai, times(1)).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        assertThat(apps.usage(host, room.getId()).requests()).isEqualTo(2); // The review is accounted for like any model request.
        @SuppressWarnings("unchecked") var cost = (Map<String,Object>) apps.info(host, room.getId(), version.id()).get("usage");
        assertThat(cost).containsEntry("requests", 2L).containsEntry("inputTokens", 2700L).containsEntry("outputTokens", 940L);
        assertThatThrownBy(() -> apps.review(otherTeacher, room.getId(), version.id(), new KolinGeneratedAppService.ReviewRequest(PICTURE))).isInstanceOf(RuntimeException.class);
    }

    @Test void correctedScenesAreCheckedAgainUntilTheSharedRepairLimit() throws Exception {
        withQuick();
        doReturn(quickReply("scene", sceneFile("fractions"), List.of(), "Дроби")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        var first = apps.quick(host, room, worksheet(), "Покажи равные дроби", null).version();
        doReturn(verdict("wrong", "Закрашена не та часть круга")).when(ai).kolynVisualReview(anyString(), anyString(), anyString(), anyInt(), any());
        doReturn(quickReply("patch", null, List.of(Map.of("op", "set", "path", "/title", "value", "\"Равные дроби, исправлено\"")), "")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        var info = apps.review(host, room.getId(), first.id(), new KolinGeneratedAppService.ReviewRequest(PICTURE));
        UUID second = (UUID) info.get("versionId");
        assertThat(second).isNotEqualTo(first.id());
        assertThat(info).containsEntry("status", "VALID").containsEntry("title", "Равные дроби, исправлено").containsEntry("review", null).containsEntry("requestKind", "REPAIR");
        assertThat(apps.info(host, room.getId(), first.id())).containsEntry("review", "WRONG").containsEntry("status", "VALID").containsEntry("latestVersionId", second);
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai, times(2)).kolinQuickScene(context.capture(), anyString(), anyInt(), anyString(), any());
        assertThat(context.getAllValues().get(1)).contains("VISUAL_REVIEW").contains("Закрашена не та часть круга").contains("previousScene");
        var repaired = apps.review(host, room.getId(), second, new KolinGeneratedAppService.ReviewRequest(PICTURE));
        UUID third = (UUID) repaired.get("versionId");
        assertThat(third).isNotEqualTo(second);
        assertThat(repaired).containsEntry("repairAttempt", 2);
        var last = apps.review(host, room.getId(), third, new KolinGeneratedAppService.ReviewRequest(PICTURE));
        assertThat(last).containsEntry("review", "WRONG").containsEntry("latestVersionId", third);
        assertThat(apps.usage(host, room.getId()).requests()).isEqualTo(6);
        verify(ai, times(3)).kolynVisualReview(anyString(), anyString(), anyString(), anyInt(), any());
    }

    @Test void aReviewThatFailsOrACorrectionThatIsNotAValidSceneLeavesTheFirstVersionInCharge() throws Exception {
        withQuick();
        doReturn(quickReply("scene", sceneFile("area"), List.of(), "Площадь")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        var first = apps.quick(host, room, worksheet(), "Покажи 24 на 37 через площадь", null).version();
        doThrow(new IllegalStateException("provider down")).when(ai).kolynVisualReview(anyString(), anyString(), anyString(), anyInt(), any());
        assertThat(apps.review(host, room.getId(), first.id(), new KolinGeneratedAppService.ReviewRequest(PICTURE))).containsEntry("review", "ERROR").containsEntry("versionId", first.id());
        var second = apps.quick(host, room, worksheet(), "Покажи 24 на 37 через площадь ещё раз", null).version();
        doReturn(verdict("wrong", "Прямоугольники наложены")).when(ai).kolynVisualReview(anyString(), anyString(), anyString(), anyInt(), any());
        doReturn(quickReply("patch", null, List.of(Map.of("op", "set", "path", "/items/0/x", "value", "\"window.top\"")), "")).when(ai).kolinQuickScene(anyString(), anyString(), anyInt(), anyString(), any());
        var info = apps.review(host, room.getId(), second.id(), new KolinGeneratedAppService.ReviewRequest(PICTURE));
        assertThat(info).containsEntry("versionId", second.id()).containsEntry("review", "WRONG").containsEntry("status", "VALID").containsEntry("latestVersionId", second.id());
    }

    @Test void aCodeRepairRemainsReviewableAndDisablingReviewIsSilent() throws Exception {
        withQuick();
        UUID version = validVersion();
        doReturn(verdict("wrong", "Ромб нарисован с разными сторонами")).when(ai).kolynVisualReview(anyString(), anyString(), anyString(), anyInt(), any());
        doReturn(reply(app("Mindcrafti.state.subscribe(() => {});"))).when(ai).kolinGeneratedApp(anyString(), anyList(), anyString(), anyInt(), anyString(), any());
        var info = apps.review(host, room.getId(), version, new KolinGeneratedAppService.ReviewRequest(PICTURE));
        UUID repair = (UUID) info.get("versionId");
        assertThat(repair).isNotEqualTo(version);
        assertThat(info).containsEntry("requestKind", "REPAIR").containsEntry("review", null);
        var context = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(ai, timeout(5000).atLeastOnce()).kolinGeneratedApp(context.capture(), anyList(), anyString(), anyInt(), anyString(), any());
        assertThat(context.getValue()).contains("VISUAL_REVIEW").contains("Ромб нарисован с разными сторонами").contains("previousApp");
        org.springframework.test.util.ReflectionTestUtils.setField(apps, "visualReview", "off");
        try {
            UUID other = validVersion();
            assertThat(apps.review(host, room.getId(), other, new KolinGeneratedAppService.ReviewRequest(PICTURE)).get("review")).isNull();
            verify(ai, times(1)).kolynVisualReview(anyString(), anyString(), anyString(), anyInt(), any());
        } finally { org.springframework.test.util.ReflectionTestUtils.setField(apps, "visualReview", "on"); }
    }

    @Test void aStoredVersionCannotBeRewrittenEvenWithDirectSql() {
        UUID version = validVersion();
        assertThatThrownBy(() -> jdbc.update("UPDATE kolyn_generated_app_versions SET source_json='{\"js\":\"evil\"}' WHERE id=?", version)).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update("UPDATE kolyn_generated_app_versions SET runtime_version='9' WHERE id=?", version)).isInstanceOf(DataAccessException.class);
        apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("group", null));
        assertThatThrownBy(() -> jdbc.update("UPDATE kolyn_generated_app_versions SET status='INVALID' WHERE id=?", version)).isInstanceOf(DataAccessException.class);
        assertThat(store.storeSource(version, "x", "", "{}", "c".repeat(64), 2)).isFalse();
        assertThat(store.find(version).orElseThrow().sourceJson()).contains("Mindcrafti.state.subscribe");
    }

    @Test void placementIsExplicitIdempotentAndKeepsTheSourceOutOfTheBoardLog() {
        UUID version = validVersion();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM online_class_annotation_events", Integer.class)).isZero();
        var first = apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("student", student.getId()));
        var again = apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("student", student.getId()));
        assertThat(again).isEqualTo(first);
        var shared = apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("group", null));
        assertThat(shared.get("operationId")).isNotEqualTo(first.get("operationId"));
        var payloads = jdbc.queryForList("SELECT payload FROM online_class_annotation_events", String.class);
        assertThat(payloads).hasSize(2).allSatisfy(payload -> assertThat(payload).contains(version.toString()).doesNotContain("Mindcrafti").doesNotContain("<div>").hasSizeLessThan(400));
        assertThat(apps.info(host, room.getId(), version)).containsEntry("confirmed", true);
        assertThat((List<?>) apps.info(host, room.getId(), version).get("placements")).hasSize(2);
        assertThatThrownBy(() -> apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("student", stranger.getId()))).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("student", null))).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> apps.place(otherTeacher, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("group", null))).isInstanceOf(RuntimeException.class);
    }

    @Test void concurrentConfirmationsCreateExactlyOnePageAndOneObject() throws Exception {
        UUID version = validVersion();
        var pool = Executors.newFixedThreadPool(4); var gate = new CountDownLatch(1);
        var calls = new ArrayList<Future<Map<String,Object>>>();
        for (int i = 0; i < 4; i++) calls.add(pool.submit(() -> { gate.await(); return apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("group", null)); }));
        gate.countDown();
        var results = new HashSet<Map<String,Object>>();
        for (var call : calls) results.add(call.get(30, TimeUnit.SECONDS));
        pool.shutdownNow();
        assertThat(results).hasSize(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM online_class_annotation_events", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM kolyn_generated_app_placements", Integer.class)).isEqualTo(1);
    }

    @Test void stateUpdatesAreCheckedForSchemaRevisionRightsAndVersion() {
        UUID version = validVersion(), other = validVersion();
        var placed = apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("student", student.getId()));
        UUID add = (UUID) placed.get("operationId");
        UUID document = jdbc.queryForObject("SELECT document_id FROM kolyn_generated_app_placements WHERE version_id=?", UUID.class, version);

        // The pupil changes a value; the teacher builds on that revision.
        UUID first = update(pupil, document, version, Map.of("n", 16, "t", 0), add, add);
        UUID second = update(host, document, version, Map.of("n", 16, "t", 50), add, first);
        // Stale revision: someone was faster.
        assertThatThrownBy(() -> update(pupil, document, version, Map.of("n", 20, "t", 0), add, first)).isInstanceOf(ConflictException.class);
        // Outside the declared schema.
        assertThatThrownBy(() -> update(pupil, document, version, Map.of("n", 999, "t", 0), add, second)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> update(pupil, document, version, Map.of("n", 16, "t", 0, "html", "<script>"), add, second)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> update(pupil, document, version, Map.of("n", 16), add, second)).isInstanceOf(ConflictException.class);
        // Swapping the source version through a state update.
        assertThatThrownBy(() -> update(pupil, document, other, Map.of("n", 16, "t", 0), add, second)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> update(host, document, UUID.randomUUID(), Map.of("n", 16, "t", 0), add, second)).isInstanceOf(ConflictException.class);
        // Source smuggled beside the state.
        var smuggled = new LinkedHashMap<String,Object>(JSON.readValue(payload(version, Map.of("n", 16, "t", 0), add, second, 0.05), Map.class)); smuggled.put("js", "alert(1)");
        assertThatThrownBy(() -> annotations.append(pupil, room.getId(), document, new AnnotationOperationRequest(UUID.randomUUID(), AnnotationOperationType.UPDATE,
                JSON.writeValueAsString(smuggled)))).isInstanceOf(RuntimeException.class);
        // Only the teacher may move or resize; a pupil may not add an app at all, nor replace it with another shape.
        assertThatThrownBy(() -> annotations.append(pupil, room.getId(), document, new AnnotationOperationRequest(UUID.randomUUID(), AnnotationOperationType.UPDATE,
                payload(version, Map.of("n", 16, "t", 50), add, second, 0.1)))).isInstanceOf(ConflictException.class);
        UUID moved = UUID.randomUUID();
        annotations.append(host, room.getId(), document, new AnnotationOperationRequest(moved, AnnotationOperationType.UPDATE, payload(version, Map.of("n", 16, "t", 50), add, second, 0.1)));
        assertThatThrownBy(() -> annotations.append(pupil, room.getId(), document, new AnnotationOperationRequest(UUID.randomUUID(), AnnotationOperationType.ADD,
                JSON.writeValueAsString(KolinGeneratedAppSpec.shape(version, Map.of("n", 8, "t", 0), 1.4))))).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> annotations.append(pupil, room.getId(), document, new AnnotationOperationRequest(UUID.randomUUID(), AnnotationOperationType.UPDATE,
                "{\"kind\":\"text\",\"x\":0.2,\"y\":0.3,\"text\":\"gone\",\"size\":0.02,\"targetOperationId\":\"" + add + "\"}"))).isInstanceOf(ConflictException.class);
        // A participant of another lesson cannot write here at all.
        assertThatThrownBy(() -> update(outsider, document, version, Map.of("n", 16, "t", 0), add, moved)).isInstanceOf(RuntimeException.class);

        // Reopening the lesson replays exactly the accepted history, ending in the last accepted state.
        var replay = annotations.replay(pupil, room.getId(), document, 0);
        assertThat(replay).hasSize(4);
        assertThat(replay.get(3).payload()).contains("\"t\":50").contains("\"y\":0.1").contains(version.toString());
        // An exact resend of an accepted operation is answered from the log, not applied twice.
        annotations.append(host, room.getId(), document, new AnnotationOperationRequest(moved, AnnotationOperationType.UPDATE, payload(version, Map.of("n", 16, "t", 50), add, second, 0.1)));
        assertThat(annotations.replay(host, room.getId(), document, 0)).hasSize(4);
    }

    @Test void twoPeopleWritingAtOnceNeverLoseOrDuplicateARevision() throws Exception {
        UUID version = validVersion();
        UUID add = (UUID) apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("student", student.getId())).get("operationId");
        UUID document = jdbc.queryForObject("SELECT document_id FROM kolyn_generated_app_placements WHERE version_id=?", UUID.class, version);
        var pool = Executors.newFixedThreadPool(2);
        int accepted = 0;
        UUID base = add;
        for (int round = 0; round < 8; round++) {
            var gate = new CountDownLatch(1); UUID from = base; int n = 10 + round;
            var a = pool.submit(() -> { gate.await(); return update(host, document, version, Map.of("n", n, "t", 0), add, from); });
            var b = pool.submit(() -> { gate.await(); return update(pupil, document, version, Map.of("n", 8, "t", n), add, from); });
            gate.countDown();
            UUID winner = null; int ok = 0;
            for (var call : List.of(a, b)) try { winner = call.get(30, TimeUnit.SECONDS); ok++; } catch (ExecutionException refused) { assertThat(refused.getCause()).isInstanceOf(ConflictException.class); }
            assertThat(ok).isEqualTo(1); // exactly one of two writers on the same revision wins
            accepted++; base = winner;
        }
        pool.shutdownNow();
        var replay = annotations.replay(host, room.getId(), document, 0);
        assertThat(replay).hasSize(1 + accepted);
        assertThat(replay.get(replay.size() - 1).operationId()).isEqualTo(base);
    }

    @Test void sourceIsServedOnlyToTheOwnerAndToPeopleWhoMayOpenABoardThatHoldsTheApp() {
        UUID version = validVersion();
        assertThat(apps.source(host, room.getId(), version)).containsKeys("html", "js", "stateSchema", "requiredSelectors");
        // Not placed yet: a pupil cannot read a private draft, and nobody learns that it exists.
        assertThatThrownBy(() -> apps.source(pupil, room.getId(), version)).isInstanceOf(ResourceNotFoundException.class);
        apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("student", student.getId()));
        var served = apps.source(pupil, room.getId(), version);
        assertThat(served).containsKeys("html", "css", "js", "initialState").doesNotContainKeys("requiredSelectors", "goal", "teacherNote");
        assertThatThrownBy(() -> apps.source(outsider, room.getId(), version)).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> apps.source(pupil, UUID.randomUUID(), version)).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> apps.info(otherTeacher, room.getId(), version)).isInstanceOf(RuntimeException.class);
    }

    @Test void anEndedLessonKeepsItsAppsReadableButAcceptsNoNewPlacement() {
        UUID version = validVersion(), late = validVersion();
        var receipt = apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("group", null));
        room.end(Instant.now()); rooms.saveAndFlush(room);
        assertThat(apps.place(host, room.getId(), version, new KolinGeneratedAppService.PlacementRequest("group", null))).isEqualTo(receipt);
        assertThatThrownBy(() -> apps.place(host, room.getId(), late, new KolinGeneratedAppService.PlacementRequest("group", null))).isInstanceOf(ConflictException.class);
        assertThat(apps.source(host, room.getId(), version)).containsKey("js");
    }
}
