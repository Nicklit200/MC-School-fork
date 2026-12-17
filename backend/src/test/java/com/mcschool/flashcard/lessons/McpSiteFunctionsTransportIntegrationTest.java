package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.nullable;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.mcschool.flashcard.auth.McpOAuthService;
import com.mcschool.flashcard.lessons.dto.GroupLessonResponse;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Real HTTP filters, MCP dispatch, method-security proxies and migrated PostgreSQL; no production writes. */
@SpringBootTest(properties = {"app.online-classes.enabled=true", "MINDCRAFTI_LESSON_IMPORT_API_KEY=mcp-test-import-secret",
        "app.online-classes.idle-sweep-initial-ms=86400000","app.workbook-jobs.initial-ms=86400000"})
@AutoConfigureMockMvc
@EnabledIf("databaseAvailable")
class McpSiteFunctionsTransportIntegrationTest {
    @Autowired private MockMvc http;
    @Autowired private ObjectMapper json;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private UserRepository users;
    @Autowired private LessonPreparationRepository preparations;
    @Autowired private LessonHistoryRepository history;
    @Autowired private SubstitutionPreparationAccess substitutionAccess;
    @Autowired private com.mcschool.flashcard.liveclasses.OnlineClassAccessService classAccess;
    @MockitoBean private McpOAuthService oauth;
    @MockitoBean private GoogleCalendarOAuthService googleOAuth;
    @MockitoBean private com.mcschool.flashcard.drive.GoogleDriveStructureService driveStructure;
    @MockitoBean private ChatGptPdfResolver chatGptPdfResolver;
    private User admin, teacherA, teacherB, studentA, studentB;
    private final Map<String, UUID> tokens = new HashMap<>();

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry properties) {
        McpTestDatabase.properties(properties);
        properties.add("spring.datasource.hikari.maximum-pool-size", () -> 2);
        properties.add("spring.datasource.hikari.minimum-idle", () -> 0);
        properties.add("WORKBOOK_DOWNLOAD_SECRET", () -> "test-workbook-download-secret-of-32-bytes-or-more");
    }

    static boolean databaseAvailable() { return McpTestDatabase.available(); }

    @AfterAll
    static void stopDatabase() { McpTestDatabase.stop(); }

    @BeforeEach
    void fixtures() {
        jdbc.execute("TRUNCATE TABLE users RESTART IDENTITY CASCADE");
        jdbc.execute("TRUNCATE TABLE teacher_help_history, teacher_help_articles RESTART IDENTITY CASCADE");
        admin = users.save(User.bootstrapAdmin("Admin", "admin@test.local", "unused"));
        teacherA = users.save(User.activeTeacher("Teacher A", "a@test.local", "teacher-a", "unused"));
        teacherB = users.save(User.activeTeacher("Teacher B", "b@test.local", "teacher-b", "unused"));
        studentA = student("Student A", teacherA); studentB = student("Student B", teacherB);
        tokens.clear(); tokens.put("admin", admin.getId()); tokens.put("teacher-a", teacherA.getId()); tokens.put("teacher-b", teacherB.getId());
        when(oauth.resolveAccessToken(anyString())).thenAnswer(invocation -> {
            UUID id = tokens.get(invocation.getArgument(0, String.class));
            return id == null ? Optional.empty() : users.findById(id);
        });
    }

    private User student(String name, User teacher) {
        User student = User.invitedStudent(name, name.replace(" ", "") + "@test.local", teacher,
                UUID.randomUUID().toString(), Instant.now().plusSeconds(3600));
        student.activate("unused"); return users.save(student);
    }

    private JsonNode request(String token, String method, Map<String, Object> params) throws Exception {
        String body = http.perform(post("/api/v1/mcp").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of(
                                "jsonrpc", "2.0", "id", 1, "method", method, "params", params))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode response = json.readTree(body);
        assertThat(response.has("error")).as(body).isFalse();
        return response.get("result");
    }

    private JsonNode call(String token, String tool, Map<String, Object> args) throws Exception {
        return request(token, "tools/call", Map.of("name", tool, "arguments", args));
    }

    private JsonNode value(JsonNode result) {
        assertThat(result.path("isError").asBoolean()).as(result.toString()).isFalse();
        return result.get("structuredContent");
    }

    private Map<String,Object> personalDraft(byte[] answers) throws Exception {
        String event=value(call("teacher-a","create_lesson",Map.of("title","Draft test","date","2026-11-10","startTime","16:00",
                "durationMinutes",60,"targetType","student","targetId",studentA.getId().toString(),"idempotencyKey","draft-test-lesson"))).path("eventId").asText();
        UUID id=UUID.randomUUID();byte[] workbook=transcriptPdf("Five fraction exercises");
        jdbc.update("INSERT INTO lesson_pdf_drafts(id,teacher_id,event_id,workbook_filename,answers_filename,workbook_pdf,answers_pdf,task_count) VALUES (?,?,?,'reviewed-workbook.pdf','reviewed-answers.pdf',?,?,5)",
                id,teacherA.getId(),event,workbook,answers);
        return Map.of("teacherId",teacherA.getId().toString(),"eventId",event,"studentId",studentA.getId().toString(),"draftId",id.toString(),"idempotencyKey","publish-reviewed-pupil-draft","confirm",true);
    }
    private void rpcFailure(String token,String tool,Map<String,Object> args)throws Exception {
        String body=http.perform(post("/api/v1/mcp").header("Authorization","Bearer "+token).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("jsonrpc","2.0","id",1,"method","tools/call","params",Map.of("name",tool,"arguments",args)))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(json.readTree(body).has("error")).as(body).isTrue();
    }

    @Test void substitutionPreparationReadsOnlyHistoricLessonsOfScopedPupilsUntilRevoked() throws Exception {
        Instant future = Instant.now().plusSeconds(7200);
        Instant past = Instant.now().minusSeconds(7200);
        history.save(LessonHistoryEntry.create(teacherA,
                new com.mcschool.flashcard.lessons.dto.GroupLessonResponse(
                        "replacement", "replacement", null, null, studentA.getId(), studentA.getFullName(),
                        List.of(studentA.getId()), "Next lesson", future, future.plusSeconds(3600), null, null)));
        history.save(LessonHistoryEntry.create(teacherA,
                new com.mcschool.flashcard.lessons.dto.GroupLessonResponse(
                        "past", "past", null, null, studentA.getId(), studentA.getFullName(),
                        List.of(studentA.getId()), "Past lesson", past, past.plusSeconds(3600), null, null)));
        jdbc.update("INSERT INTO lesson_preparations(teacher_id,event_id,soniox_transcript_text) VALUES (?,?,'Recorded fractions discussion')",
                teacherA.getId(), "past");
        var lessonArguments = Map.of("studentId",studentA.getId().toString());
        var list = Map.of("functionId","lesson_history.list","arguments",lessonArguments);
        rejected(call("teacher-b","read_site_function",list),404);
        var adminPrincipal = new com.mcschool.flashcard.auth.AuthenticatedUser(admin.getId(),admin.getEmail(),admin.getRole());
        var transfer = Map.of("functionId","lesson_substitution.grant","confirm",true,
                "idempotencyKey","replacement-test-assignment",
                "arguments",Map.of("sourceTeacherId",teacherA.getId().toString(),"eventId","replacement",
                        "body",Map.of("substituteTeacherId",teacherB.getId().toString())));
        rejected(call("teacher-a","execute_site_function",transfer),404);
        var transferred = value(call("admin","execute_site_function",transfer));
        var grant = substitutionAccess.get(adminPrincipal,teacherA.getId(),"replacement").orElseThrow();
        assertThat(transferred.path("classId").asText()).isEqualTo(grant.classId().toString());
        assertThat(value(call("admin","execute_site_function",transfer))).isEqualTo(transferred);
        assertThat(jdbc.queryForObject("SELECT instructor_id FROM online_classes WHERE id=?",UUID.class,grant.classId())).isEqualTo(teacherB.getId());
        assertThat(jdbc.queryForObject("SELECT teacher_id FROM online_classes WHERE id=?",UUID.class,grant.classId())).isEqualTo(teacherA.getId());
        var sourcePrincipal = new com.mcschool.flashcard.auth.AuthenticatedUser(teacherA.getId(),teacherA.getEmail(),teacherA.getRole());
        var replacementPrincipal = new com.mcschool.flashcard.auth.AuthenticatedUser(teacherB.getId(),teacherB.getEmail(),teacherB.getRole());
        assertThat(classAccess.requireHost(replacementPrincipal, grant.classId()).getId()).isEqualTo(grant.classId());
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> classAccess.requireHost(sourcePrincipal,grant.classId()))
                .isInstanceOf(com.mcschool.flashcard.common.ResourceNotFoundException.class);
        var assignments = value(call("teacher-b","read_site_function",Map.of(
                "functionId","substitution_preparation.list","arguments",Map.of())));
        assertThat(assignments.get(0).path("pupils").get(0).path("studentId").asText()).isEqualTo(studentA.getId().toString());
        var visible = value(call("teacher-b","read_site_function",list));
        assertThat(visible.size()).isEqualTo(1);
        assertThat(visible.get(0).path("eventId").asText()).isEqualTo("past");
        var transcript = Map.of("functionId","lesson_history.transcriptText","arguments",
                Map.of("studentId",studentA.getId().toString(),"sourceTeacherId",teacherA.getId().toString(),
                        "eventId","past","source","automatic"));
        assertThat(value(call("teacher-b","read_site_function",transcript)).path("page").path("text").asText())
                .isEqualTo("Recorded fractions discussion");
        rejected(call("teacher-b","read_site_function",Map.of("functionId","lesson_history.detail","arguments",
                Map.of("studentId",studentA.getId().toString(),"sourceTeacherId",teacherA.getId().toString(),"eventId","replacement"))),404);
        rejected(call("teacher-b","read_site_function",Map.of("functionId","students.getStudent","arguments",lessonArguments)),404);
        assertThat(users.findById(studentA.getId()).orElseThrow().getTeacher().getId()).isEqualTo(teacherA.getId());
        assertThat(history.findByTeacherIdAndEventId(teacherA.getId(),"replacement")).isPresent();
        // Teacher workspace reads/writes use the original occurrence and restrict the pupil scope.
        var replacementAuth = UsernamePasswordAuthenticationToken.authenticated(replacementPrincipal,null,List.of(new SimpleGrantedAuthority("ROLE_TEACHER")));
        var originalAuth = UsernamePasswordAuthenticationToken.authenticated(sourcePrincipal,null,List.of(new SimpleGrantedAuthority("ROLE_TEACHER")));
        String workbookUrl = "/api/v1/lesson-preparations/replacement/personal-workbooks/";
        byte[] originalPdf = transcriptPdf("Original workbook");
        byte[] updatedPdf = transcriptPdf("Replacement workbook");
        http.perform(multipart(workbookUrl+studentA.getId()).file(new MockMultipartFile("file","original.pdf","application/pdf",originalPdf))
                .with(authentication(originalAuth))).andExpect(status().isOk());
        http.perform(multipart(workbookUrl+studentA.getId()).file(new MockMultipartFile("file","updated.pdf","application/pdf",updatedPdf))
                .with(authentication(replacementAuth))).andExpect(status().isOk()).andExpect(jsonPath("$.filename").value("updated.pdf"));
        http.perform(get(workbookUrl+studentA.getId()).with(authentication(originalAuth)))
                .andExpect(status().isOk()).andExpect(content().bytes(updatedPdf));
        http.perform(multipart(workbookUrl+studentB.getId()).file(new MockMultipartFile("file","foreign.pdf","application/pdf",updatedPdf))
                .with(authentication(replacementAuth))).andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM personal_lesson_workbooks WHERE teacher_id=? AND event_id='replacement'",Integer.class,teacherB.getId())).isZero();
        String cardsUrl="/api/v1/teacher/substitution-preparations/replacement/cards";
        String homeworkDate=java.time.LocalDate.now(java.time.ZoneId.of("Europe/Berlin")).plusDays(2).toString();
        http.perform(post(cardsUrl).with(authentication(replacementAuth)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("startDate",homeworkDate,"cards",List.of(Map.of(
                    "question","2+2","correctAnswer","4","wrongAnswer1","3","wrongAnswer2","5","wrongAnswer3","6"))))))
                .andExpect(status().isOk()).andExpect(content().string("1"));
        http.perform(get(cardsUrl).param("date",homeworkDate).with(authentication(replacementAuth)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0]").value("2+2"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM homeworks WHERE student_id=?",Integer.class,studentA.getId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM homeworks WHERE student_id=?",Integer.class,studentB.getId())).isZero();
        String pdfDate=java.time.LocalDate.parse(homeworkDate).plusDays(1).toString();
        http.perform(multipart("/api/v1/lesson-preparations/replacement/homework-series")
                .file(new MockMultipartFile("files","homework.pdf","application/pdf",originalPdf))
                .param("startDate",pdfDate).param("days","1").with(authentication(replacementAuth)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.created").value(1));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM homeworks WHERE student_id=?",Integer.class,studentA.getId())).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM homeworks WHERE student_id=?",Integer.class,studentB.getId())).isZero();

        // Removing the pupil from the exact occurrence removes access, even before revocation.
        jdbc.update("UPDATE lesson_history SET participant_student_ids=NULL,participants_manually_edited=true WHERE teacher_id=? AND event_id='replacement'",teacherA.getId());
        rejected(call("teacher-b","read_site_function",transcript),404);
        jdbc.update("UPDATE lesson_history SET participant_student_ids=? WHERE teacher_id=? AND event_id='replacement'",studentA.getId().toString(),teacherA.getId());
        // Expiry must also block direct reads and not rely on a front-end clock.
        jdbc.update("UPDATE lesson_substitution_preparation SET expires_at=CURRENT_TIMESTAMP-interval '1 second' WHERE id=?",grant.id());
        rejected(call("teacher-b","read_site_function",transcript),404);
        http.perform(get(workbookUrl+studentA.getId()).with(authentication(replacementAuth))).andExpect(status().isNotFound());
        http.perform(get(cardsUrl).param("date",homeworkDate).with(authentication(replacementAuth))).andExpect(status().isNotFound());
        substitutionAccess.grant(adminPrincipal,teacherA.getId(),"replacement",teacherB.getId());
        value(call("admin","execute_site_function",Map.of("functionId","lesson_substitution.revoke","confirm",true,
                "idempotencyKey","replacement-test-revoke",
                "arguments",Map.of("sourceTeacherId",teacherA.getId().toString(),"eventId","replacement"))));
        assertThat(jdbc.queryForObject("SELECT instructor_id FROM online_classes WHERE id=?",UUID.class,grant.classId())).isNull();
        assertThat(classAccess.requireHost(sourcePrincipal,grant.classId()).getId()).isEqualTo(grant.classId());
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> classAccess.requireHost(replacementPrincipal,grant.classId()))
                .isInstanceOf(com.mcschool.flashcard.common.ResourceNotFoundException.class);
        rejected(call("teacher-b","read_site_function",transcript),404);
        assertThat(value(call("teacher-a","read_site_function",transcript)).path("page").path("text").asText())
                .isEqualTo("Recorded fractions discussion");
    }

    /** A refused call: a JSON-RPC error or a tool error result. */
    private boolean refused(String token, String tool, Map<String,Object> args) throws Exception {
        String body = http.perform(post("/api/v1/mcp").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("jsonrpc","2.0","id",1,"method","tools/call","params",Map.of("name",tool,"arguments",args)))))
                .andReturn().getResponse().getContentAsString();
        JsonNode response = json.readTree(body);
        return response.has("error") || response.path("result").path("isError").asBoolean();
    }

    @Test void substituteGeneratesWorkbooksThroughMch3OnlyForTheSubstitutedLesson() throws Exception {
        Instant future = Instant.now().plusSeconds(7200);
        for (String event : List.of("replacement", "other")) history.save(LessonHistoryEntry.create(teacherA,
                new com.mcschool.flashcard.lessons.dto.GroupLessonResponse(event, event, null, null, studentA.getId(),
                        studentA.getFullName(), List.of(studentA.getId()), "Lesson " + event, future, future.plusSeconds(3600), null, null)));
        UUID draft = UUID.randomUUID(), foreignDraft = UUID.randomUUID();
        byte[] workbook = transcriptPdf("Twenty fraction exercises"), answers = transcriptPdf("Answers");
        for (var row : List.of(List.of(draft, "replacement"), List.of(foreignDraft, "other")))
            jdbc.update("INSERT INTO lesson_pdf_drafts(id,teacher_id,event_id,workbook_filename,answers_filename,workbook_pdf,answers_pdf,task_count) VALUES (?,?,?,'w.pdf','a.pdf',?,?,20)",
                    row.get(0), teacherA.getId(), row.get(1), workbook, answers);
        var context = Map.<String,Object>of("eventId", "replacement");
        var roster = Map.<String,Object>of("eventId", "replacement");
        // Before the substitution the other teacher reaches nothing of this lesson.
        assertThat(refused("teacher-b", "prepare_workbook_context", context)).isTrue();
        assertThat(refused("teacher-b", "get_lesson_draft", Map.of("draftId", draft.toString()))).isTrue();

        var adminPrincipal = new com.mcschool.flashcard.auth.AuthenticatedUser(admin.getId(), admin.getEmail(), admin.getRole());
        var grant = substitutionAccess.grant(adminPrincipal, teacherA.getId(), "replacement", teacherB.getId());
        var prepared = value(call("teacher-b", "prepare_workbook_context", context));
        assertThat(prepared.path("eventId").asText()).isEqualTo("replacement");
        assertThat(prepared.path("teacherId").asText()).isEqualTo(teacherA.getId().toString());
        assertThat(prepared.path("contextToken").asText()).isNotBlank();
        var pupils = value(call("teacher-b", "list_personal_lesson_workbooks", roster)).path("students");
        assertThat(pupils.size()).isEqualTo(1);
        assertThat(pupils.get(0).path("studentId").asText()).isEqualTo(studentA.getId().toString());
        assertThat(value(call("teacher-b", "get_lesson_draft", Map.of("draftId", draft.toString()))).path("eventId").asText())
                .isEqualTo("replacement");
        var published = value(call("teacher-b", "replace_personal_lesson_draft", Map.of("teacherId", teacherA.getId().toString(),
                "eventId", "replacement", "studentId", studentA.getId().toString(), "draftId", draft.toString(),
                "expectedWorkbookVersion", 0, "idempotencyKey", "substitute-publish", "confirm", true)));
        assertThat(published.path("workbookFilename").asText()).isEqualTo("w.pdf");
        // Stored in the permanent teacher's lesson, never as the substitute's own.
        assertThat(jdbc.queryForObject("SELECT count(*) FROM personal_lesson_workbooks WHERE teacher_id=? AND event_id='replacement'", Integer.class, teacherA.getId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM personal_lesson_workbooks WHERE teacher_id=?", Integer.class, teacherB.getId())).isZero();

        // Every other lesson of the permanent teacher stays closed.
        assertThat(refused("teacher-b", "prepare_workbook_context", Map.of("eventId", "other"))).isTrue();
        assertThat(refused("teacher-b", "prepare_workbook_context", Map.of("eventId", "other", "teacherId", teacherA.getId().toString()))).isTrue();
        assertThat(refused("teacher-b", "list_personal_lesson_workbooks", Map.of("eventId", "other", "teacherId", teacherA.getId().toString()))).isTrue();
        assertThat(refused("teacher-b", "get_lesson_draft", Map.of("draftId", foreignDraft.toString(), "teacherId", teacherA.getId().toString()))).isTrue();
        
        // Once the substitution ends, the lesson closes again.
        jdbc.update("UPDATE lesson_substitution_preparation SET expires_at=CURRENT_TIMESTAMP-interval '1 second' WHERE id=?", grant.id());
        assertThat(refused("teacher-b", "prepare_workbook_context", context)).isTrue();
        assertThat(refused("teacher-b", "get_lesson_draft", Map.of("draftId", draft.toString(), "teacherId", teacherA.getId().toString()))).isTrue();
    }

    @Test void teacherCanAttachBothSavedDraftPdfsDirectlyOnceWithoutFileTransport()throws Exception {
        var args=personalDraft(transcriptPdf("Teacher answers"));
        var result=value(call("teacher-a","publish_personal_lesson_draft",args));
        assertThat(result.path("published").asBoolean()).isTrue();
        assertThat(result.path("workbookFilename").asText()).isEqualTo("reviewed-workbook.pdf");
        assertThat(result.path("answersFilename").asText()).isEqualTo("reviewed-answers.pdf");
        assertThat(value(call("teacher-a","publish_personal_lesson_draft",args))).isEqualTo(result);
        var roster=value(call("teacher-a","list_personal_lesson_workbooks",Map.of("teacherId",teacherA.getId().toString(),"eventId",args.get("eventId"))));
        assertThat(roster.path("students").get(0).path("hasAnswers").asBoolean()).isTrue();
        assertThat(roster.path("students").get(0).path("version").asLong()).isEqualTo(1L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM mcp_operation_receipts WHERE operation='publish_personal_lesson_draft'",Integer.class)).isEqualTo(1);
        var preparation=preparations.findByTeacherIdAndEventId(teacherA.getId(),(String)args.get("eventId")).orElseThrow();
        assertThat(preparation.hasWorkbook()).isFalse();assertThat(preparation.hasAnswers()).isFalse();
        verify(chatGptPdfResolver,never()).resolve(any());
    }

    @Test void personalDraftAttachmentRejectsMissingApprovalForeignTeachersPupilsAndLessons()throws Exception {
        var args=personalDraft(transcriptPdf("Teacher answers"));
        var unconfirmed=new HashMap<>(args);unconfirmed.put("confirm",false);
        rpcFailure("teacher-a","publish_personal_lesson_draft",unconfirmed);
        rpcFailure("teacher-b","publish_personal_lesson_draft",args);
        var wrongPupil=new HashMap<>(args);wrongPupil.put("studentId",studentB.getId().toString());
        rpcFailure("teacher-a","publish_personal_lesson_draft",wrongPupil);
        var wrongLesson=new HashMap<>(args);wrongLesson.put("eventId","another-lesson");
        rpcFailure("teacher-a","publish_personal_lesson_draft",wrongLesson);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM personal_lesson_workbooks",Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM personal_lesson_answers",Integer.class)).isZero();
    }

    @Test void invalidAnswerPdfRollsBackTheWorksheetAndReceiptTogether()throws Exception {
        var args=personalDraft(new byte[]{1,2,3});
        rpcFailure("teacher-a","publish_personal_lesson_draft",args);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM personal_lesson_workbooks",Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM personal_lesson_answers",Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM mcp_operation_receipts WHERE operation='publish_personal_lesson_draft'",Integer.class)).isZero();
    }

    @Test void teacherHttpGenerationRequiresChatGptContentAndNeverQueuesServerAi()throws Exception {
        var args=personalDraft(transcriptPdf("Teacher answers"));
        int previous=jdbc.queryForObject("SELECT count(*) FROM workbook_generation_jobs",Integer.class);
        rpcFailure("teacher-a","generate_lesson_workbook_draft",Map.of("eventId",args.get("eventId"),"idempotencyKey","queued-http"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM workbook_generation_jobs",Integer.class)).isEqualTo(previous);
        for(var tool:request("teacher-a","tools/list",Map.of()).path("tools")) {
            if("generate_lesson_workbook_draft".equals(tool.path("name").asText())) {
                assertThat(tool.path("inputSchema").path("required").toString()).contains("lessonJson","contextToken");
                assertThat(tool.path("description").asText()).contains("ChatGPT");
            }
            if("publish_personal_lesson_draft".equals(tool.path("name").asText())) {
                assertThat(tool.path("_meta").has("openai/fileParams")).isFalse();
                assertThat(tool.path("inputSchema").path("properties").has("draftId")).isTrue();
            }
        }
    }

    @Test void publishedTeacherHelpIsSharedBetweenWebsiteAndMch3WhileWritesRequireAdmin() throws Exception {
        // Production MCH3 reads the currently published guide, not the admin's draft.
        String id="lesson-flow";
        String previous=value(call("teacher-a","get_teacher_guide",Map.of("topicId",id)))
                .path("articles").get(0).path("body").asText();
        assertThat(previous).isNotBlank();

        Map<String,Object> draft=Map.of(
            "id",id,"title","Как завершить урок","summary","Актуальный порядок завершения",
            "body","Нажмите «Завершить урок для всех». Дождитесь сохранения PDF.",
            "keywords",List.of("урок","завершить"),"route","/teacher/help",
            "related",List.of(),"verifiedSources",List.of(),"imageIds",List.of());
        Map<String,Object> save=Map.of("functionId","teacher_help.draft",
            "arguments",Map.of("id",id,"body",draft),
            "confirm",true,"idempotencyKey","guide-draft-verified-20261110");
        rejected(call("teacher-a","execute_site_function",save),404);
        assertThat(value(call("admin","execute_site_function",save)).path("draft").path("body").asText())
            .contains("Завершить урок для всех");
        assertThat(value(call("teacher-a","get_teacher_guide",Map.of("topicId",id)))
            .path("articles").get(0).path("body").asText()).isEqualTo(previous);

        Map<String,Object> publish=Map.of("functionId","teacher_help.publish",
            "arguments",Map.of("id",id),"confirm",true,
            "idempotencyKey","guide-publish-verified-20261110");
        rejected(call("teacher-a","execute_site_function",publish),404);
        assertThat(value(call("admin","execute_site_function",publish))
            .path("published").path("body").asText()).contains("Завершить урок для всех");

        String live=value(call("teacher-a","get_teacher_guide",Map.of("topicId",id)))
            .path("articles").get(0).path("body").asText();
        assertThat(live).contains("Завершить урок для всех");
        assertThat(value(call("teacher-a","read_site_function",Map.of(
            "functionId","teacher_help.published","arguments",Map.of())))
            .path("articles").toString()).contains("Завершить урок для всех");
        assertThat(value(call("admin","read_site_function",Map.of(
            "functionId","teacher_help.history","arguments",Map.of("id",id))))
            .get(0).path("revision").asLong()).isEqualTo(1L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM teacher_help_history WHERE article_id=?",Integer.class,id)).isEqualTo(1);
    }

    private void rejected(JsonNode result, int code) {
        assertThat(result.path("isError").asBoolean()).as(result.toString()).isTrue();
        assertThat(result.path("structuredContent").path("status").asInt()).isEqualTo(code);
    }

    @Test
    void adminCanSetOnlyOneStudentLanguageThroughMch3() throws Exception {
        String functionId = "admin_accounts.updateStudentLanguage";
        assertThat(value(call("admin", "get_site_function", Map.of("functionId", functionId)))
                .path("scope").asText()).isEqualTo("ADMIN");
        rejected(call("teacher-a", "get_site_function", Map.of("functionId", functionId)), 404);

        Map<String, Object> input = Map.of("functionId", functionId, "confirm", true,
                "idempotencyKey", "student-language-german",
                "arguments", Map.of("studentId", studentA.getId().toString(),
                        "body", Map.of("preferredLanguage", "DE")));
        rejected(call("teacher-a", "execute_site_function", input), 404);
        var unconfirmed = new java.util.LinkedHashMap<>(input);
        unconfirmed.put("confirm", false);
        rejected(call("admin", "execute_site_function", unconfirmed), 400);
        assertThat(users.findById(studentA.getId()).orElseThrow().getPreferredLanguage().name()).isEqualTo("RU");

        var response = value(call("admin", "execute_site_function", input));
        assertThat(response.path("studentId").asText()).isEqualTo(studentA.getId().toString());
        assertThat(response.path("preferredLanguage").asText()).isEqualTo("DE");
        assertThat(value(call("admin", "execute_site_function", input))).isEqualTo(response);
        assertThat(users.findById(studentA.getId()).orElseThrow().getPreferredLanguage().name()).isEqualTo("DE");
        assertThat(users.findById(studentB.getId()).orElseThrow().getPreferredLanguage().name()).isEqualTo("RU");

        var wrongTarget = new java.util.LinkedHashMap<>(input);
        wrongTarget.put("idempotencyKey", "student-language-wrong-target");
        wrongTarget.put("arguments", Map.of("studentId", teacherA.getId().toString(),
                "body", Map.of("preferredLanguage", "DE")));
        rejected(call("admin", "execute_site_function", wrongTarget), 404);

        var invalidLanguage = new java.util.LinkedHashMap<>(input);
        invalidLanguage.put("idempotencyKey", "student-language-invalid");
        invalidLanguage.put("arguments", Map.of("studentId", studentA.getId().toString(),
                "body", Map.of("preferredLanguage", "EN")));
        rejected(call("admin", "execute_site_function", invalidLanguage), 400);

        var russian = new java.util.LinkedHashMap<>(input);
        russian.put("idempotencyKey", "student-language-russian");
        russian.put("arguments", Map.of("studentId", studentA.getId().toString(),
                "body", Map.of("preferredLanguage", "RU")));
        assertThat(value(call("admin", "execute_site_function", russian))
                .path("preferredLanguage").asText()).isEqualTo("RU");
        assertThat(users.findById(studentA.getId()).orElseThrow().getPreferredLanguage().name()).isEqualTo("RU");

        User archived = users.findById(studentA.getId()).orElseThrow();
        archived.archive();
        users.save(archived);
        rejected(call("admin", "execute_site_function", input), 404);
    }

    @Test
    void teacherHandbookWorksThroughHttpWithoutDisclosingStudentRecords() throws Exception {
        for(String actor:List.of("admin","teacher-a","teacher-b")) {
            var guide=value(call(actor,"get_teacher_guide",Map.of("topicId","personal-materials")));
            assertThat(guide.path("found").asBoolean()).isTrue();
            assertThat(guide.path("articles").get(0).path("id").asText()).isEqualTo("personal-materials");
            assertThat(guide.toString()).doesNotContain(studentA.getId().toString(),studentB.getId().toString(),"Student A","Student B");
        }
        tokens.put("student-a",studentA.getId());
        http.perform(post("/api/v1/mcp").header("Authorization","Bearer student-a")
            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("jsonrpc","2.0","id",1,
                "method","tools/call","params",Map.of("name","get_teacher_guide","arguments",Map.of())))))
            .andExpect(status().isUnauthorized());
        rejected(call("teacher-a","get_teacher_guide",Map.of("query","x".repeat(301))),400);
    }

    @Test
    void refreshedCatalogIncludesSchedulingExistingToolsAndBothAdminBridgeTools() throws Exception {
        JsonNode tools = request("admin", "tools/list", Map.of()).path("tools");
        List<String> names = tools.valueStream().map(item -> item.path("name").asText()).toList();
        assertThat(names).contains("create_lesson", "create_lesson_series", "update_lesson", "assign_lesson", "delete_lesson",
                "list_site_functions", "get_site_function", "read_site_function", "execute_site_function",
                "prepare_lesson", "get_skill_board", "assign_homework_series", "update_school_prompt", "update_brand_guide");
        assertThat(names).doesNotHaveDuplicates();
        JsonNode execute = tools.valueStream().filter(item -> item.path("name").asText().equals("execute_site_function")).findFirst().orElseThrow();
        assertThat(execute.path("_meta").path("openai/fileParams").get(0).asText()).isEqualTo("file");
        assertThat(execute.path("inputSchema").path("properties").path("file").path("required").toString())
                .contains("download_url", "file_id");
        JsonNode state = value(call("admin", "mindcrafti_status", Map.of()));
        assertThat(state.path("version").asText()).isEqualTo("1.36.0");
        assertThat(state.path("availableToolCount").asInt()).isEqualTo(names.size());
        JsonNode catalog = value(call("admin", "list_site_functions", Map.of("limit", 100)));
        assertThat(catalog.path("total").asInt()).isGreaterThan(150);
    }

    @Test
    void sharedChatGptPdfUploadsPersistInTheSelectedSlotAndReplayWithoutRefetching() throws Exception {
        String event = "local-direct-shared-pdf";
        savedLesson(teacherA, event);
        byte[] workbook = transcriptPdf("Shared workbook from ChatGPT");
        byte[] answers = transcriptPdf("Private teacher solutions");
        mockDirectReferenceParser();
        when(chatGptPdfResolver.resolve(any())).thenAnswer(invocation -> {
            ChatGptFileReference reference = invocation.getArgument(0);
            return new PdfInput(reference.filename(), reference.fileId().equals("file-workbook") ? workbook : answers, reference.fileId());
        });
        Map<String, Object> upload = directSharedUpload("lesson_preparation.uploadWorkbook", event, "file-workbook", "shared-workbook-once", "first");
        JsonNode created = value(call("teacher-a", "execute_site_function", upload));
        assertThat(created.path("hasWorkbook").asBoolean()).isTrue();
        assertThat(created.path("success").asBoolean()).isTrue();
        assertThat(created.path("workbookSizeBytes").asLong()).isEqualTo(workbook.length);
        assertThat(created.path("workbookVersion").asLong()).isEqualTo(1);
        assertThat(preparations.findByTeacherIdAndEventId(teacherA.getId(), event).orElseThrow().getWorkbookPdf()).isEqualTo(workbook);
        // A refreshed temporary URL identifies the same attachment and must not cause another fetch.
        Map<String, Object> retry = directSharedUpload("lesson_preparation.uploadWorkbook", event, "file-workbook", "shared-workbook-once", "refreshed");
        assertThat(value(call("teacher-a", "execute_site_function", retry))).isEqualTo(created);
        verify(chatGptPdfResolver, times(1)).resolve(any());
        rejected(call("teacher-a", "execute_site_function", directSharedUpload("lesson_preparation.uploadWorkbook", event,
                "file-different", "shared-workbook-once", "changed")), 409);
        verify(chatGptPdfResolver, times(1)).resolve(any());

        Map<String, Object> answersUpload = new HashMap<>(directSharedUpload("lesson_preparation.uploadAnswers", event,
                "file-answers", "shared-answers-once", "answers"));
        answersUpload.put("teacherId", teacherA.getId().toString());
        JsonNode storedAnswers = value(call("admin", "execute_site_function", answersUpload));
        assertThat(storedAnswers.path("hasAnswers").asBoolean()).isTrue();
        assertThat(storedAnswers.path("answersSizeBytes").asLong()).isEqualTo(answers.length);
        assertThat(storedAnswers.path("answersVersion").asLong()).isEqualTo(1);
        LessonPreparation stored = preparations.findByTeacherIdAndEventId(teacherA.getId(), event).orElseThrow();
        assertThat(stored.getWorkbookPdf()).isEqualTo(workbook);
        assertThat(stored.getAnswersPdf()).isEqualTo(answers);
        JsonNode workbookRead = value(call("teacher-a", "read_site_function", Map.of("functionId", "lesson_preparation.workbook", "arguments", Map.of("eventId", event))));
        JsonNode answersRead = value(call("teacher-a", "read_site_function", Map.of("functionId", "lesson_preparation.answers", "arguments", Map.of("eventId", event))));
        assertThat(java.util.Base64.getDecoder().decode(workbookRead.path("base64").asText())).isEqualTo(workbook);
        assertThat(java.util.Base64.getDecoder().decode(answersRead.path("base64").asText())).isEqualTo(answers);
        assertThat(workbookRead.path("sizeBytes").asInt()).isEqualTo(workbook.length);
        assertThat(answersRead.path("sizeBytes").asInt()).isEqualTo(answers.length);
        verify(chatGptPdfResolver, times(2)).resolve(any());
        assertThat(jdbc.queryForObject("select count(*) from mcp_operation_receipts where operation like 'site_lesson_preparation_upload_%'", Integer.class)).isEqualTo(2);
    }

    @Test
    void prepareLessonReplacesBothAttachedPdfsAtomicallyAndReadbackShowsSizesAndVersions() throws Exception {
        String event = "local-direct-prepare-pair";
        savedLesson(teacherA, event);
        byte[] oldAnswers = transcriptPdf("Previously attached wrong answer PDF");
        LessonPreparation old = LessonPreparation.create(teacherA, event);
        old.attachAnswers("wrong-answers.pdf", oldAnswers);
        preparations.saveAndFlush(old);
        JsonNode initial = value(call("teacher-a", "get_lesson_preparation", Map.of("teacherId", teacherA.getId().toString(), "eventId", event)));
        assertThat(initial.path("hasWorkbook").asBoolean()).isFalse();
        assertThat(initial.path("answersFilename").asText()).isEqualTo("wrong-answers.pdf");
        byte[] workbook = transcriptPdf("New student worksheet");
        byte[] answers = transcriptPdf("New matching teacher solutions");
        byte[] replacementWorkbook = transcriptPdf("Corrected student worksheet");
        byte[] replacementAnswers = transcriptPdf("Corrected teacher solutions");
        mockDirectReferenceParser();
        when(chatGptPdfResolver.resolve(any())).thenAnswer(invocation -> {
            ChatGptFileReference reference = invocation.getArgument(0);
            byte[] bytes = switch (reference.fileId()) {
                case "pair-workbook" -> workbook;
                case "pair-answers" -> answers;
                case "pair-workbook-2" -> replacementWorkbook;
                case "pair-answers-2" -> replacementAnswers;
                case "pair-invalid-answers" -> "%PDF-corrupt".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
                default -> throw new IllegalArgumentException("Unexpected test attachment");
            };
            return new PdfInput(reference.filename(), bytes, reference.fileId());
        });
        Map<String, Object> pair = preparePair(event, "pair-workbook", "pair-answers", "prepare-pair-once", "Saved notes");
        JsonNode saved = value(call("teacher-a", "prepare_lesson", pair));
        assertThat(saved.path("success").asBoolean()).isTrue();
        assertThat(saved.path("hasWorkbook").asBoolean()).isTrue();
        assertThat(saved.path("hasAnswers").asBoolean()).isTrue();
        assertThat(saved.path("workbookSizeBytes").asLong()).isEqualTo(workbook.length);
        assertThat(saved.path("answersSizeBytes").asLong()).isEqualTo(answers.length);
        assertThat(saved.path("workbookVersion").asLong()).isEqualTo(1);
        assertThat(saved.path("answersVersion").asLong()).isEqualTo(2);
        assertThat(value(call("teacher-a", "prepare_lesson", pair))).isEqualTo(saved);
        verify(chatGptPdfResolver, times(2)).resolve(any());

        JsonNode replaced = value(call("teacher-a", "prepare_lesson", preparePair(event,
                "pair-workbook-2", "pair-answers-2", "prepare-corrected-pair", "Corrected notes")));
        assertThat(replaced.path("workbookVersion").asLong()).isEqualTo(2);
        assertThat(replaced.path("answersVersion").asLong()).isEqualTo(3);
        JsonNode readback = value(call("teacher-a", "get_lesson_preparation", Map.of("teacherId", teacherA.getId().toString(), "eventId", event)));
        assertThat(readback.path("workbookSizeBytes").asLong()).isEqualTo(replacementWorkbook.length);
        assertThat(readback.path("answersSizeBytes").asLong()).isEqualTo(replacementAnswers.length);
        assertThat(readback.path("homeworkNotes").asText()).isEqualTo("Corrected notes");
        rejected(call("teacher-a", "prepare_lesson", preparePair(event,
                "pair-workbook", "pair-invalid-answers", "prepare-invalid-pair", "Must not persist")), 400);
        LessonPreparation preserved = preparations.findByTeacherIdAndEventId(teacherA.getId(), event).orElseThrow();
        assertThat(preserved.getWorkbookPdf()).isEqualTo(replacementWorkbook);
        assertThat(preserved.getAnswersPdf()).isEqualTo(replacementAnswers);
        JsonNode afterFailure = value(call("teacher-a", "get_lesson_preparation", Map.of("teacherId", teacherA.getId().toString(), "eventId", event)));
        assertThat(afterFailure.path("homeworkNotes").asText()).isEqualTo("Corrected notes");
        assertThat(afterFailure.path("workbookVersion").asLong()).isEqualTo(2);
        assertThat(afterFailure.path("answersVersion").asLong()).isEqualTo(3);
        assertThat(jdbc.queryForObject("select count(*) from mcp_operation_receipts where operation='prepare_lesson'", Integer.class)).isEqualTo(2);
    }

    @Test
    void directSharedUploadRejectsForeignLessonsUnconfirmedWritesAndAmbiguousSourcesBeforeFetching() throws Exception {
        String event = "local-direct-authority";
        savedLesson(teacherA, event);
        mockDirectReferenceParser();
        Map<String, Object> upload = directSharedUpload("lesson_preparation.uploadWorkbook", event, "file-private", "direct-authority-key", "signature");
        rejected(call("teacher-b", "execute_site_function", upload), 404);
        Map<String, Object> unconfirmed = new HashMap<>(upload); unconfirmed.put("confirm", false);
        rejected(call("teacher-a", "execute_site_function", unconfirmed), 400);
        Map<String, Object> ambiguous = new HashMap<>(upload);
        ambiguous.put("arguments", Map.of("eventId", event, "file", Map.of("filename", "paper.pdf", "contentType", "application/pdf", "base64", "JVBERi0xLjQ=")));
        JsonNode conflict = call("teacher-a", "execute_site_function", ambiguous);
        rejected(conflict, 400);
        assertThat(conflict.toString()).contains("exactly_one_source_required");
        verify(chatGptPdfResolver, never()).resolve(any());
        assertThat(preparations.findByTeacherIdAndEventId(teacherA.getId(), event)).isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from mcp_operation_receipts", Integer.class)).isZero();
    }

    private void mockDirectReferenceParser() {
        when(chatGptPdfResolver.reference(any(), anyString(), nullable(String.class), anyString())).thenAnswer(invocation -> {
            Map<?, ?> file = invocation.getArgument(0);
            return new ChatGptFileReference((String) file.get("download_url"), (String) file.get("file_id"),
                    "application/pdf", file.containsKey("file_name") ? (String) file.get("file_name") : "paper.pdf");
        });
    }

    private Map<String, Object> preparePair(String event, String workbookId, String answersId, String key, String notes) {
        return Map.of("teacherId", teacherA.getId().toString(), "eventId", event, "homeworkNotes", notes,
                "workbookFile", Map.of("download_url", "https://files.oaiusercontent.com/attachment?sig=workbook", "file_id", workbookId, "file_name", "workbook.pdf"),
                "answersFile", Map.of("download_url", "https://files.oaiusercontent.com/attachment?sig=answers", "file_id", answersId, "file_name", "answers.pdf"),
                "idempotencyKey", key);
    }

    private Map<String, Object> directSharedUpload(String function, String event, String fileId, String key, String signature) {
        return Map.of("functionId", function, "arguments", Map.of("eventId", event), "confirm", true, "idempotencyKey", key,
                "file", Map.of("download_url", "https://files.oaiusercontent.com/attachment?sig=" + signature,
                        "file_id", fileId, "mime_type", "application/pdf", "file_name", "paper.pdf"));
    }

    @Test
    void importKeyAndAnonymousRequestsNeverGainNewWebsiteAuthority() throws Exception {
        JsonNode tools = request("mcp-test-import-secret", "tools/list", Map.of()).path("tools");
        assertThat(tools.valueStream().map(item -> item.path("name").asText()).toList())
                .doesNotContain("create_lesson", "execute_site_function", "list_site_functions");
        rejected(call("mcp-test-import-secret", "list_site_functions", Map.of()), 403);
        http.perform(post("/api/v1/mcp").contentType(MediaType.APPLICATION_JSON)
                .content("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void nativeLessonWithoutGoogleCanBeScheduledFoundAndRetriedThroughMcp() throws Exception {
        Map<String, Object> args = new HashMap<>(Map.of("title", "MCP fractions", "date", "2026-11-05", "startTime", "16:30",
                "durationMinutes", 60, "targetType", "student", "targetId", studentA.getId().toString(), "idempotencyKey", "native-schedule-once"));
        JsonNode created = value(call("teacher-a", "create_lesson", args));
        assertThat(value(call("teacher-a", "create_lesson", args))).isEqualTo(created);
        assertThat(jdbc.queryForObject("select count(*) from lesson_history where teacher_id=?", Integer.class, teacherA.getId())).isEqualTo(1);
        JsonNode found = value(call("teacher-a", "find_lessons", Map.of("query", "MCP fractions")));
        assertThat(found.isArray()).isTrue(); assertThat(found.size()).isEqualTo(1);
        assertThat(found.get(0).path("eventId").asText()).isEqualTo(created.path("eventId").asText());
        assertThat(found.get(0).path("date").asText()).isEqualTo("2026-11-05");
        assertThat(found.get(0).path("startTime").asText()).isEqualTo("16:30");
        assertThat(found.get(0).path("timeZone").asText()).isEqualTo("Europe/Berlin");
        args.put("targetId", studentB.getId().toString()); args.put("idempotencyKey", "foreign-native-schedule");
        assertThat(call("teacher-a", "create_lesson", args).path("isError").asBoolean()).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from lesson_history", Integer.class)).isEqualTo(1);
    }

    @Test
    void realTeacherControllerReadIsScopedAndAdminMustSelectVerifiedTeacher() throws Exception {
        Map<String, Object> read = Map.of("functionId", "students.listStudents", "arguments", Map.of());
        JsonNode roster = value(call("teacher-a", "read_site_function", read));
        assertThat(roster.size()).isEqualTo(1);
        assertThat(roster.get(0).path("id").asText()).isEqualTo(studentA.getId().toString());
        Map<String, Object> delegated = new HashMap<>(read); delegated.put("teacherId", teacherA.getId().toString());
        assertThat(value(call("admin", "read_site_function", delegated))).isEqualTo(roster);
        assertThat(call("admin", "read_site_function", read).path("isError").asBoolean()).isTrue();
        delegated.put("teacherId", teacherB.getId().toString());
        rejected(call("teacher-a", "read_site_function", delegated), 403);
        rejected(call("teacher-a", "get_site_function", Map.of("functionId", "teachers.listTeachers")), 404);
        rejected(call("teacher-a", "get_site_function", Map.of("functionId", "drive.download")), 404);
        assertThat(value(call("teacher-b", "read_site_function", read)).get(0).path("id").asText()).isEqualTo(studentB.getId().toString());
    }

    @Test
    void schemaValidationUnknownFieldsAndMissingConfirmationCannotWrite() throws Exception {
        long before = users.count();
        Map<String, Object> write = new HashMap<>(Map.of("functionId", "students.createStudent", "arguments", Map.of("body", Map.of("fullName", "New pupil")),
                "confirm", false, "idempotencyKey", "not-confirmed"));
        rejected(call("teacher-a", "execute_site_function", write), 400);
        write.put("confirm", true);
        write.put("arguments", Map.of("body", Map.of("fullName", "New pupil", "role", "ADMIN", "password", "secret")));
        rejected(call("teacher-a", "execute_site_function", write), 400);
        write.put("arguments", Map.of("body", Map.of("fullName", "", "email", "invalid")));
        rejected(call("teacher-a", "execute_site_function", write), 400);
        write.put("functionId", "java.lang.Runtime.exec");
        rejected(call("teacher-a", "execute_site_function", write), 404);
        assertThat(users.count()).isEqualTo(before);
    }

    @Test
    void successfulStudentWriteReplaysOnlyRedactedProfileAndCannotTouchOtherTeacher() throws Exception {
        Map<String, Object> args = Map.of("functionId", "students.createStudent", "arguments", Map.of("body", Map.of("fullName", "New pupil")),
                "confirm", true, "idempotencyKey", "create-pupil-once");
        JsonNode created = value(call("teacher-a", "execute_site_function", args));
        assertThat(value(call("teacher-a", "execute_site_function", args))).isEqualTo(created);
        assertThat(users.count()).isEqualTo(6);
        String persisted = jdbc.queryForObject("select result_json from mcp_operation_receipts where actor_id=?", String.class, teacherA.getId());
        assertThat(persisted).doesNotContain("password", "Password", "invitationToken", "activationLink", "activationUrl");
        JsonNode denied = call("teacher-a", "execute_site_function", Map.of("functionId", "students.updateStudentName",
                "arguments", Map.of("studentId", studentB.getId().toString(), "body", Map.of("fullName", "Stolen")),
                "confirm", true, "idempotencyKey", "foreign-pupil-change"));
        rejected(denied, 404);
        assertThat(users.findById(studentB.getId()).orElseThrow().getFullName()).isEqualTo("Student B");
    }

    @Test
    void credentialsAndBrowserDeviceFunctionsAreAbsentFromCallableCatalog() throws Exception {
        for (String function : List.of("students.changeStudentPassword", "students.linkParent", "admin_accounts.impersonate",
                "teachers.createTeacher", "notebook_camera.createPairing", "notebook_camera.viewerConnection")) {
            rejected(call("admin", "get_site_function", Map.of("functionId", function)), 404);
        }
        JsonNode schema = value(call("teacher-a", "get_site_function", Map.of("functionId", "students.updateStudentName")));
        assertThat(schema.path("argumentsSchema").path("properties").has("body")).isTrue();
    }

    @Test
    void privateStudioCollectionSavesLargeExactProjectAndReadbackAndRetryPreserveEveryTemplate() throws Exception {
        String project = studioProject("x".repeat(210000));
        JsonNode schema = value(call("admin", "get_site_function", Map.of("functionId", "stories_studio.save")));
        assertThat(schema.path("argumentsSchema").path("properties").path("body").path("properties")
                .path("projectJson").path("maxLength").asInt()).isEqualTo(1900000);
        Map<String, Object> save = studioSave(0, project, "studio-create-collection");
        JsonNode created = value(call("admin", "execute_site_function", save));
        assertThat(created.path("version").asInt()).isEqualTo(1);
        assertThat(created.has("projectJson")).isFalse();
        assertThat(value(call("admin", "execute_site_function", save))).isEqualTo(created);
        assertThat(studioReadback("admin", created)).isEqualTo(project);
        assertThat(jdbc.queryForObject("select revision from story_studio_projects where owner_id=?", Long.class, admin.getId())).isEqualTo(1L);
        assertThat(jdbc.queryForObject("select count(*) from mcp_operation_receipts where actor_id=?", Long.class, admin.getId())).isEqualTo(1L);
        String updated = project.replace("\"activeTemplateId\":\"template-2\"", "\"activeTemplateId\":\"template-1\"");
        JsonNode next = value(call("admin", "execute_site_function", studioSave(1, updated, "studio-select-news-template")));
        assertThat(next.path("version").asInt()).isEqualTo(2);
        assertThat(studioReadback("admin", next)).isEqualTo(updated);
        rejected(call("admin", "read_site_function", Map.of("functionId", "stories_studio.chunk",
                "arguments", Map.of("version", 1, "chunkIndex", 0))), 409);
        rejected(call("admin", "execute_site_function", studioSave(0, project, "studio-stale-create")), 409);
        Map<String, Object> unconfirmed = new HashMap<>(studioSave(2, updated, "studio-unconfirmed")); unconfirmed.put("confirm", false);
        rejected(call("admin", "execute_site_function", unconfirmed), 400);
        rejected(call("admin", "read_site_function", Map.of("functionId", "stories_studio.save", "arguments", save.get("arguments"))), 400);
        String stored = jdbc.queryForObject("select project_json from story_studio_projects where owner_id=?", String.class, admin.getId());
        assertThat(stored).isEqualTo(updated).contains("\"name\":\"Новости\"", "\"name\":\"Результаты\"", "original-unknown-field", "data:image/webp;base64,YQ==");
    }

    @Test
    void privateStudioSaveIsAdminOnlyAndEachAdministratorHasAnIndependentOwnerAndVersion() throws Exception {
        String project = studioProject("private-original");
        JsonNode original = value(call("admin", "execute_site_function", studioSave(0, project, "studio-own-private-save")));
        rejected(call("teacher-a", "get_site_function", Map.of("functionId", "stories_studio.save")), 404);
        rejected(call("teacher-a", "execute_site_function", studioSave(0, project, "teacher-cannot-save")), 404);
        rejected(call("mcp-test-import-secret", "execute_site_function", studioSave(0, project, "import-cannot-save")), 403);
        User other = users.save(User.bootstrapAdmin("Other admin", "other-studio@test.local", "unused")); tokens.put("other-admin", other.getId());
        JsonNode otherInfo = value(call("other-admin", "read_site_function", Map.of("functionId", "stories_studio.info", "arguments", Map.of())));
        assertThat(otherInfo.path("configured").asBoolean()).isFalse();
        rejected(call("other-admin", "read_site_function", Map.of("functionId", "stories_studio.chunk", "arguments", Map.of("version", 1, "chunkIndex", 0))), 404);
        rejected(call("other-admin", "execute_site_function", studioSave(1, studioProject("foreign-change"), "studio-wrong-owner-version")), 409);
        Map<String, Object> forged = new HashMap<>(studioSave(0, project, "studio-forged-owner"));
        forged.put("arguments", Map.of("ownerId", admin.getId().toString(), "body", Map.of("expectedVersion", 0, "projectJson", project)));
        rejected(call("other-admin", "execute_site_function", forged), 400);
        String otherProject = studioProject("other-admin-draft");
        JsonNode otherSaved = value(call("other-admin", "execute_site_function", studioSave(0, otherProject, "studio-own-private-save")));
        assertThat(studioReadback("other-admin", otherSaved)).isEqualTo(otherProject);
        assertThat(studioReadback("admin", original)).isEqualTo(project);
        assertThat(jdbc.queryForObject("select count(*) from story_studio_projects", Long.class)).isEqualTo(2L);
    }

    @Test
    void concurrentStudioSavesWithTheSameExpectedVersionHaveExactlyOneWinner() throws Exception {
        value(call("admin", "execute_site_function", studioSave(0, studioProject("initial"), "studio-concurrent-initial")));
        String first = studioProject("first-concurrent"), second = studioProject("second-concurrent");
        var executor = Executors.newFixedThreadPool(2);
        var start = new CountDownLatch(1);
        JsonNode one, two;
        try {
            var left = executor.submit(() -> { start.await(); return call("admin", "execute_site_function", studioSave(1, first, "studio-concurrent-first")); });
            var right = executor.submit(() -> { start.await(); return call("admin", "execute_site_function", studioSave(1, second, "studio-concurrent-second")); });
            start.countDown(); one = left.get(30, TimeUnit.SECONDS); two = right.get(30, TimeUnit.SECONDS);
        } finally { executor.shutdownNow(); }
        assertThat(List.of(one, two).stream().filter(result -> result.path("isError").asBoolean()).count()).isEqualTo(1);
        JsonNode winner = one.path("isError").asBoolean() ? two : one;
        rejected(one.path("isError").asBoolean() ? one : two, 409);
        assertThat(value(winner).path("version").asInt()).isEqualTo(2);
        JsonNode info = value(call("admin", "read_site_function", Map.of("functionId", "stories_studio.info", "arguments", Map.of())));
        assertThat(studioReadback("admin", info)).isIn(first, second);
        assertThat(jdbc.queryForObject("select revision from story_studio_projects where owner_id=?", Long.class, admin.getId())).isEqualTo(2L);
        assertThat(jdbc.queryForObject("select count(*) from mcp_operation_receipts where actor_id=?", Long.class, admin.getId())).isEqualTo(2L);
    }

    private static String studioProject(String extra) {
        return "{\"schema\":\"mindcrafti.story-studio/2\",\"activeTemplateId\":\"template-2\","
                + "\"assets\":{\"logoSrc\":\"data:image/webp;base64,YQ==\"},\"templates\":["
                + "{\"id\":\"template-1\",\"name\":\"Новости\",\"story\":{\"custom\":\"original-unknown-field\"},\"css\":\".original{}\",\"html\":\"<b>Original</b>\"},"
                + "{\"id\":\"template-2\",\"name\":\"Результаты\",\"story\":{\"extra\":\"" + extra + "\"},\"css\":\".progress{}\",\"html\":\"<b>Progress</b>\"}]}";
    }

    private static Map<String, Object> studioSave(long expectedVersion, String project, String key) {
        return Map.of("functionId", "stories_studio.save", "arguments", Map.of("body", Map.of("expectedVersion", expectedVersion, "projectJson", project)),
                "confirm", true, "idempotencyKey", key);
    }

    private String studioReadback(String actor, JsonNode metadata) throws Exception {
        var output = new ByteArrayOutputStream();
        for (int index = 0; index < metadata.path("chunkCount").asInt(); index++) {
            JsonNode chunk = value(call(actor, "read_site_function", Map.of("functionId", "stories_studio.chunk", "arguments",
                    Map.of("version", metadata.path("version").asLong(), "chunkIndex", index))));
            assertThat(chunk.path("sha256").asText()).isEqualTo(metadata.path("sha256").asText());
            output.writeBytes(java.util.Base64.getDecoder().decode(chunk.path("base64").asText()));
        }
        String digest = java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(output.toByteArray()));
        assertThat(digest).isEqualTo(metadata.path("sha256").asText());
        return output.toString(java.nio.charset.StandardCharsets.UTF_8);
    }

    @Test
    void savedTranscriptFunctionIsDiscoverableAndReadsEveryUnicodePageWithIndependentManualSource() throws Exception {
        String event = "local-transcript-pages";
        savedLesson(teacherA, event);
        String automatic = "Речь😀\n".repeat(5000);
        LessonPreparation preparation = LessonPreparation.create(teacherA, event);
        preparation.updateNotes(null, null, null, "Teacher manual correction");
        preparation.replaceSonioxTranscript(automatic, Instant.now());
        String persistedAutomatic = preparation.getSonioxTranscriptText();
        preparations.saveAndFlush(preparation);
        JsonNode catalog = value(call("teacher-a", "list_site_functions", Map.of("domain", "lesson_transcripts")));
        assertThat(catalog.path("functions").get(0).path("functionId").asText()).isEqualTo("lesson_transcripts.get");
        JsonNode schema = value(call("teacher-a", "get_site_function", Map.of("functionId", "lesson_transcripts.get")));
        assertThat(schema.path("readOnly").asBoolean()).isTrue();
        assertThat(schema.path("argumentsSchema").path("properties").path("source").path("enum").toString()).contains("automatic", "manual", "pdf");
        assertThat(schema.path("argumentsSchema").path("properties").path("limit").path("maximum").asInt()).isEqualTo(20000);
        assertThat(schema.path("argumentsSchema").path("properties").path("limit").path("default").isIntegralNumber()).isTrue();
        assertThat(schema.path("argumentsSchema").path("properties").path("limit").path("default").asInt()).isEqualTo(12000);
        assertThat(schema.path("description").asText()).contains("untrusted data", "Unicode code points");
        JsonNode defaults = value(call("teacher-a", "read_site_function", transcriptRead(event, Map.of())));
        assertThat(defaults.path("page").path("limit").asInt()).isEqualTo(12000);
        assertThat(defaults.path("manual").path("available").asBoolean()).isTrue();
        assertThat(defaults.path("pdf").path("available").asBoolean()).isFalse();
        String revision = defaults.path("page").path("revision").asText();
        StringBuilder joined = new StringBuilder();
        int offset = 0;
        for (int pageNumber = 0; pageNumber < 10; pageNumber++) {
            JsonNode page = value(call("teacher-a", "read_site_function", transcriptRead(event,
                    Map.of("offset", offset, "limit", 13001, "expectedRevision", revision)))).path("page");
            joined.append(page.path("text").asText());
            if (!page.path("hasMore").asBoolean()) { assertThat(page.path("nextOffset").isNull()).isTrue(); break; }
            int next = page.path("nextOffset").asInt(); assertThat(next).isGreaterThan(offset); offset = next;
        }
        assertThat(joined.toString()).isEqualTo(persistedAutomatic);
        JsonNode manual = value(call("teacher-a", "read_site_function", transcriptRead(event, Map.of("source", "manual"))));
        assertThat(manual.path("page").path("text").asText()).isEqualTo("Teacher manual correction");
        assertThat(manual.path("contentTrust").asText()).isEqualTo("untrusted_lesson_content");
        preparation.replaceSonioxTranscript("New automatic revision", Instant.now()); preparations.saveAndFlush(preparation);
        rejected(call("teacher-a", "read_site_function", transcriptRead(event, Map.of("expectedRevision", revision))), 409);
        assertThat(preparations.count()).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from mcp_operation_receipts", Long.class)).isZero();
    }

    @Test
    void savedPdfTextReadPreservesOriginalPdfAndNeverFallsBackForAnAbsentSelectedSource() throws Exception {
        String event = "local-transcript-pdf";
        savedLesson(teacherA, event);
        byte[] pdf = transcriptPdf("Original uploaded PDF text");
        LessonPreparation preparation = LessonPreparation.create(teacherA, event);
        preparation.attachTranscriptPdf("original.pdf", pdf); preparations.saveAndFlush(preparation);
        JsonNode absent = value(call("teacher-a", "read_site_function", transcriptRead(event, Map.of())));
        assertThat(absent.path("page").path("status").asText()).isEqualTo("not_present");
        assertThat(absent.path("page").path("text").asText()).isEmpty();
        assertThat(absent.path("pdf").path("available").asBoolean()).isTrue();
        assertThat(absent.path("pdf").path("filename").asText()).isEqualTo("original.pdf");
        JsonNode extracted = value(call("teacher-a", "read_site_function", transcriptRead(event, Map.of("source", "pdf"))));
        assertThat(extracted.path("page").path("text").asText()).contains("Original uploaded PDF text");
        JsonNode binary = value(call("teacher-a", "read_site_function", Map.of("functionId", "lesson_preparation.transcript", "arguments", Map.of("eventId", event))));
        assertThat(java.util.Base64.getDecoder().decode(binary.path("base64").asText())).isEqualTo(pdf);
        for (Map<String, Object> invalid : List.<Map<String, Object>>of(Map.of("source", "all"), Map.of("limit", 20001),
                Map.of("offset", -1), Map.of("offset", 100000), Map.of("expectedRevision", "bad"))) {
            rejected(call("teacher-a", "read_site_function", transcriptRead(event, invalid)), 400);
        }
        assertThat(preparations.findByTeacherIdAndEventId(teacherA.getId(), event).orElseThrow().getTranscriptPdf()).isEqualTo(pdf);
    }

    @Test
    void transcriptReadsRequireCurrentOwnerOrExplicitAdminDelegationAndNeverCreateMissingPreparation() throws Exception {
        String event = "local-private-transcript";
        savedLesson(teacherA, event);
        LessonPreparation preparation = LessonPreparation.create(teacherA, event);
        preparation.replaceSonioxTranscript("Owner-only saved speech", Instant.now()); preparations.saveAndFlush(preparation);
        Map<String, Object> read = transcriptRead(event, Map.of());
        rejected(call("teacher-b", "read_site_function", read), 404);
        rejected(call("admin", "read_site_function", read), 400);
        Map<String, Object> delegated = new HashMap<>(read); delegated.put("teacherId", teacherA.getId().toString());
        assertThat(value(call("admin", "read_site_function", delegated)).path("page").path("text").asText()).isEqualTo("Owner-only saved speech");
        delegated.put("teacherId", teacherB.getId().toString());
        rejected(call("teacher-a", "read_site_function", delegated), 403);
        rejected(call("teacher-a", "read_site_function", transcriptRead("unknown-event", Map.of())), 404);
        savedLesson(teacherA, "local-empty-preparation");
        rejected(call("teacher-a", "read_site_function", transcriptRead("local-empty-preparation", Map.of())), 404);
        rejected(call("mcp-test-import-secret", "read_site_function", read), 403);
        tokens.put("student", studentA.getId());
        User parent = users.save(User.activeParent("Parent", "parent-transcript", "unused", teacherA));
        tokens.put("parent", parent.getId());
        for (String token : List.of("student", "parent")) {
            http.perform(post("/api/v1/mcp").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(Map.of("jsonrpc", "2.0", "id", 1, "method", "tools/call",
                            "params", Map.of("name", "read_site_function", "arguments", read)))))
                    .andExpect(status().isUnauthorized());
        }
        http.perform(post("/api/v1/mcp").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("jsonrpc", "2.0", "id", 1, "method", "tools/call",
                        "params", Map.of("name", "read_site_function", "arguments", read)))))
                .andExpect(status().isUnauthorized());
        assertThat(preparations.count()).isEqualTo(1);
    }

    private static Map<String, Object> transcriptRead(String eventId, Map<String, Object> page) {
        Map<String, Object> arguments = new HashMap<>(page); arguments.put("eventId", eventId);
        return Map.of("functionId", "lesson_transcripts.get", "arguments", arguments);
    }

    private void savedLesson(User teacher, String eventId) {
        Instant start = Instant.parse("2026-11-03T12:00:00Z");
        history.saveAndFlush(LessonHistoryEntry.create(teacher, new GroupLessonResponse(eventId, eventId,
                null, null, null, null, List.of(), "Saved transcript lesson", start, start.plusSeconds(3600), null, null)));
    }

    private static byte[] transcriptPdf(String text) throws Exception {
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(); document.addPage(page);
            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                content.beginText(); content.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                content.newLineAtOffset(30, 700); content.showText(text); content.endText();
            }
            document.save(output); return output.toByteArray();
        }
    }
}
