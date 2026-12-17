package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.skills.SkillBoardService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.groups.StudentGroupMemberRepository;
import com.mcschool.flashcard.liveclasses.OnlineClass;
import com.mcschool.flashcard.liveclasses.OnlineClassAccessService;
import com.mcschool.flashcard.liveclasses.OnlineClassRepository;
import com.mcschool.flashcard.liveclasses.OnlineClassStatus;
import com.mcschool.flashcard.skills.SkillEvidenceService;
import com.mcschool.flashcard.skills.SkillMasteryService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.UserRepository;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PostLessonSkillReviewTest {
    @Test
    void retryOnlyResumesFailedOwnedEndedClassWithoutDeletingResults() {
        JdbcTemplate jdbc=mock(JdbcTemplate.class);
        OnlineClassAccessService access=mock(OnlineClassAccessService.class);
        var service=new PostLessonSkillReviewService(jdbc,new ObjectMapper(),
                mock(PlatformTransactionManager.class),mock(OnlineClassRepository.class),access,
                mock(LessonParticipantsService.class),mock(StudentGroupMemberRepository.class),
                mock(UserRepository.class),mock(SkillBoardService.class),mock(SkillMasteryService.class),
                mock(SkillEvidenceService.class),mock(LessonPreparationRepository.class),
                mock(PostLessonSkillAnalysisService.class));
        UUID classId=UUID.randomUUID();
        var teacher=new AuthenticatedUser(UUID.randomUUID(),null,Role.TEACHER);
        var room=mock(OnlineClass.class);
        var owner=mock(com.mcschool.flashcard.users.User.class);
        when(owner.getId()).thenReturn(teacher.id());
        when(room.getTeacher()).thenReturn(owner);
        try {
            when(access.requireHost(teacher,classId)).thenThrow(
                    new ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
            assertThatThrownBy(()->service.retry(teacher,classId)).hasMessageContaining("404");
            verifyNoInteractions(jdbc);
            doReturn(room).when(access).requireHost(teacher,classId);
            assertThatThrownBy(()->service.retry(teacher,classId)).hasMessageContaining("409");
            verifyNoInteractions(jdbc);
            when(room.getStatus()).thenReturn(OnlineClassStatus.ENDED);
            when(jdbc.update(anyString(),eq(classId),eq(teacher.id()))).thenReturn(1,0);
            assertThat(service.retry(teacher,classId)).containsEntry("state","QUEUED");
            assertThatThrownBy(()->service.retry(teacher,classId)).hasMessageContaining("409");
            verify(jdbc,times(2)).update(argThat(sql->sql.contains("state='FAILED'")
                    && sql.contains("teacher_id=?") && sql.contains("attempts=0")
                    && !sql.contains("DELETE") && !sql.contains("roster_json")),
                    eq(classId),eq(teacher.id()));
            verifyNoMoreInteractions(jdbc);
        } finally { service.close(); }
    }

    @Test
    @SuppressWarnings("unchecked")
    void outputExhaustionRetriesTwiceWithLargerBudgetsButDoesNotLoop() throws Exception {
        HttpClient http=mock(HttpClient.class);
        HttpResponse<String> limited=mock(HttpResponse.class);
        HttpResponse<String> done=mock(HttpResponse.class);
        when(limited.statusCode()).thenReturn(200);
        when(limited.body()).thenReturn("{\"status\":\"incomplete\",\"incomplete_details\":{\"reason\":\"max_output_tokens\"}}");
        when(done.statusCode()).thenReturn(200);
        when(done.body()).thenReturn("{\"status\":\"completed\"}");
        when(http.send(any(HttpRequest.class),org.mockito.ArgumentMatchers.<HttpResponse.BodyHandler<String>>any()))
                .thenReturn(limited,done,limited,limited,limited);
        var analyzer=new PostLessonSkillAnalysisService("test-key","test-model",new ObjectMapper(),http);
        assertThat(analyzer.requestAnalysis(Map.of("model","test-model"))).containsEntry("status","completed");
        assertThatThrownBy(()->analyzer.requestAnalysis(Map.of("model","test-model")))
                .hasMessage("SKILL_REVIEW_AI_OUTPUT_LIMIT");
        verify(http,times(5)).send(any(HttpRequest.class),org.mockito.ArgumentMatchers.<HttpResponse.BodyHandler<String>>any());
    }

    @Test
    @SuppressWarnings("unchecked")
    void modelThatRefusesTheLargestBudgetKeepsTheOutputLimitCode() throws Exception {
        HttpClient http=mock(HttpClient.class);
        HttpResponse<String> limited=mock(HttpResponse.class);
        HttpResponse<String> refused=mock(HttpResponse.class);
        when(limited.statusCode()).thenReturn(200);
        when(limited.body()).thenReturn("{\"status\":\"incomplete\",\"incomplete_details\":{\"reason\":\"max_output_tokens\"}}");
        when(refused.statusCode()).thenReturn(400);
        when(http.send(any(HttpRequest.class),org.mockito.ArgumentMatchers.<HttpResponse.BodyHandler<String>>any()))
                .thenReturn(limited,limited,refused);
        var analyzer=new PostLessonSkillAnalysisService("test-key","test-model",new ObjectMapper(),http);
        assertThatThrownBy(()->analyzer.requestAnalysis(Map.of("model","test-model")))
                .hasMessage("SKILL_REVIEW_AI_OUTPUT_LIMIT");
    }

    private static SkillBoardService.Node allowed() {
        return new SkillBoardService.Node("skill-fractions","skill","Дроби",
                "Brüche","Сложение дробей","1/4+1/6","Math 6",
                "blue",0,0,false);
    }

    private static Map<String,Object> proposal(String skillId,int confidence,int examples) {
        return Map.of(
                "skillId",skillId,
                "autonomy","INDEPENDENT",
                "correctness","CORRECT",
                "origin","WRITING",
                "correctExamples",examples,
                "confidence",confidence,
                "explanation","Ученик самостоятельно правильно привёл две дроби к общему знаменателю",
                "excerpt","Страница 4: 1/4 + 1/6 = 5/12");
    }

    @Test
    void modelCannotInventSkillIdsOrReturnConfidentScoresWithoutEvidence() {
        var result=PostLessonSkillAnalysisService.validate(
                Map.of("observations",List.of(
                        proposal("invented-skill",99,5),
                        proposal("skill-fractions",92,2),
                        proposal("skill-fractions",99,2))),
                List.of(allowed()));
        assertThat(result).hasSize(1);
        assertThat(result.get(0).skillId()).isEqualTo("skill-fractions");
        assertThat(result.get(0).confidence()).isEqualTo(92);
    }

    @Test
    void illegibleOrUnattributedWritingCannotBePresentedAsEvidence() {
        var invalid=new java.util.HashMap<String,Object>(proposal("skill-fractions",99,2));
        invalid.put("excerpt","??");
        var dubious=new java.util.HashMap<String,Object>(proposal("skill-fractions",80,2));
        var hallucination=new java.util.HashMap<String,Object>(proposal("skill-fractions",99,2));
        hallucination.put("correctness","UNCERTAIN");
        assertThat(PostLessonSkillAnalysisService.validate(
                Map.of("observations",List.of(invalid,dubious,hallucination)),List.of(allowed())))
                .isEmpty();
    }

    @Test
    void firstObservationSetsAStartingLevelAndLaterLessonsOnlyRaiseIt() {
        var independent=new PostLessonSkillAnalysisService.Observation(
                "skill-fractions","INDEPENDENT","CORRECT","WRITING",2,98,
                "Two independently solved equations","Page 4: 1/4 + 1/6 = 5/12");
        var hinted=new PostLessonSkillAnalysisService.Observation("skill-fractions",
                "HINTED","CORRECT","WRITING",2,99,"Teacher hinted first","page 4: solution with help");
        var explained=new PostLessonSkillAnalysisService.Observation("skill-fractions",
                "AFTER_EXPLANATION","CORRECT","STUDENT_SPEECH",1,95,"After the explanation","[t=10s] 5/12");
        var wrong=new PostLessonSkillAnalysisService.Observation("skill-fractions",
                "INDEPENDENT","INCORRECT","WRITING",2,99,"Wrong answers","page 4: denominator error");
        // Starting levels.
        assertThat(PostLessonSkillReviewService.masteryAfter(null,hinted)).isEqualTo(30);
        assertThat(PostLessonSkillReviewService.masteryAfter(null,explained)).isEqualTo(40);
        assertThat(PostLessonSkillReviewService.masteryAfter(null,independent)).isEqualTo(60);
        assertThat(PostLessonSkillReviewService.masteryAfter(null,wrong)).isEqualTo(15);
        // Working more independently than before raises the level.
        assertThat(PostLessonSkillReviewService.masteryAfter(30,explained)).isEqualTo(40);
        assertThat(PostLessonSkillReviewService.masteryAfter(40,independent)).isEqualTo(60);
        // Repeated independent success keeps growing, never to 100% automatically.
        assertThat(PostLessonSkillReviewService.masteryAfter(60,independent)).isEqualTo(65);
        assertThat(PostLessonSkillReviewService.masteryAfter(93,independent)).isEqualTo(95);
        assertThat(PostLessonSkillReviewService.masteryAfter(95,independent)).isNull();
        assertThat(PostLessonSkillReviewService.masteryAfter(100,independent)).isNull();
        // A weaker lesson or a mistake never lowers the percentage.
        assertThat(PostLessonSkillReviewService.masteryAfter(50,hinted)).isNull();
        assertThat(PostLessonSkillReviewService.masteryAfter(50,wrong)).isNull();
        // An observation that shows nothing does not touch the map.
        assertThat(PostLessonSkillReviewService.masteryAfter(null,
                new PostLessonSkillAnalysisService.Observation("skill-fractions",
                    "UNKNOWN","CORRECT","WRITING",1,99,"Unclear","page 4"))).isNull();
    }

    @Test
    void evidenceRequiresCorrectPupilBoardAndExactInkPage() {
        String personal="personal-workbook-00000000-0000-4000-8000-000000000001";
        var falsePage=new java.util.HashMap<String,Object>(proposal("skill-fractions",99,2));
        falsePage.put("sourceBoardId",personal);
        falsePage.put("pageNumber",3);
        var realPage=new java.util.HashMap<String,Object>(proposal("skill-fractions",99,2));
        realPage.put("sourceBoardId",personal);
        realPage.put("pageNumber",4);
        var otherPupil=new java.util.HashMap<String,Object>(proposal("skill-fractions",99,2));
        otherPupil.put("sourceBoardId","personal-workbook-00000000-0000-4000-8000-000000000002");
        otherPupil.put("pageNumber",4);
        var mixed=Map.<String,Object>of("observations",List.of(falsePage,otherPupil,realPage));
        assertThat(PostLessonSkillAnalysisService.validateVerified(mixed,List.of(allowed()),
                java.util.Set.of(personal+"#4"),java.util.Set.of(personal),false))
                .extracting(PostLessonSkillAnalysisService.Observation::pageNumber)
                .containsExactly(4);
        assertThat(PostLessonSkillAnalysisService.validateVerified(mixed,List.of(allowed()),
                java.util.Set.of(),java.util.Set.of(personal),false)).isEmpty();
    }

    @Test
    void teacherSpeechCannotProveStudentMastery() {
        var speech=new java.util.HashMap<String,Object>(proposal("skill-fractions",99,2));
        speech.put("origin","STUDENT_SPEECH");
        speech.put("sourceBoardId","");
        speech.put("pageNumber",0);
        assertThat(PostLessonSkillAnalysisService.validateVerified(
                Map.of("observations",List.of(speech)),List.of(allowed()),
                java.util.Set.of(),java.util.Set.of(),false)).isEmpty();
        assertThat(PostLessonSkillAnalysisService.validateVerified(
                Map.of("observations",List.of(speech)),List.of(allowed()),
                java.util.Set.of(),java.util.Set.of(),true)).hasSize(1);
    }

    @Test
    void lowCertaintyAndNonSkillCatalogNodesAreRejected() {
        var topic=new SkillBoardService.Node("topic-fractions","topic","Brüche","Brüche",
                "chapter","","","orange",0,0,false);
        var archived=new SkillBoardService.Node("skill-fractions","skill","Brüche","Brüche",
                "archived","","","orange",0,0,true);
        assertThat(PostLessonSkillAnalysisService.validate(Map.of("observations",
                List.of(proposal("topic-fractions",99,4),proposal("skill-fractions",99,4))),
                List.of(topic,archived))).isEmpty();
    }

    @Test
    void longTranscriptsPreserveEveryAnswerWithoutSilentInitialWindowTruncation() {
        String line="STUDENT [t=123s]: Я решил -2 умножить на -2 и получил 4.\n";
        String transcript=line.repeat(900)+"STUDENT [t=5376s]: END_OF_LESSON_ANSWER\n";
        assertThat(transcript.length()).isGreaterThan(18000);
        assertThat(PostLessonSkillAnalysisService.transcriptChunks(transcript))
                .hasSize(1).first().asString().contains("END_OF_LESSON_ANSWER");
    }

    @Test
    void oversizedTranscriptsSplitAtSpeakerLinesAndDoNotDropLateEvidence() {
        String line="STUDENT [t=123s]: A verified, chronological math solution.\n";
        String transcript=line.repeat(2600)+"STUDENT [t=9899s]: LATE_VERIFIED_ANSWER\n";
        var chunks=PostLessonSkillAnalysisService.transcriptChunks(transcript);
        assertThat(chunks).hasSizeGreaterThan(1);
        assertThat(String.join("",chunks)).isEqualTo(transcript);
        assertThat(chunks.get(chunks.size()-1)).contains("LATE_VERIFIED_ANSWER");
        assertThat(chunks).allMatch(chunk->chunk.length()<=
                PostLessonSkillAnalysisService.MAX_TRANSCRIPT_CHUNK_CHARS);
        assertThatThrownBy(()->PostLessonSkillAnalysisService.transcriptChunks(line.repeat(4200)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("SKILL_REVIEW_TRANSCRIPT_TOO_LONG");
    }

    @Test
    void earlyHelpAndLaterSingleIndependentAnswerAreSavedWithoutDoubleCounting() {
        var first=new PostLessonSkillAnalysisService.Observation(
                "g5-2-4","AFTER_EXPLANATION","CORRECT","STUDENT_SPEECH",0,95,
                "Разобрал пример только после объяснения преподавателя",
                "[t=10s] Верно, минус пять","",0);
        var last=new PostLessonSkillAnalysisService.Observation(
                "g5-2-4","INDEPENDENT","CORRECT","STUDENT_SPEECH",1,98,
                "Позже самостоятельно решил другой пример",
                "[t=3500s] 30 плюс минус 24 будет шесть","",0);
        var merged=PostLessonSkillAnalysisService.consolidateStages(List.of(
                new PostLessonSkillAnalysisService.AnalysisResult(List.of(first),"Сначала требовалась помощь."),
                new PostLessonSkillAnalysisService.AnalysisResult(List.of(last),"Позже ответил верно.")));
        assertThat(merged.observations()).hasSize(1);
        var result=merged.observations().get(0);
        assertThat(result.correctExamples()).isEqualTo(1);
        assertThat(result.explanation()).contains("Ранее:","Позже:");
        assertThat(merged.lessonSummary()).contains("Сначала","Позже");
        // Independent with one example: above a weaker earlier level, the map moves up.
        assertThat(PostLessonSkillReviewService.masteryAfter(45,result)).isEqualTo(60);
    }

    @Test
    void laterWrongAnswerIsNotOverriddenByEarlierCorrectOne() {
        var first=new PostLessonSkillAnalysisService.Observation(
                "g5-2-4","INDEPENDENT","CORRECT","STUDENT_SPEECH",2,96,
                "Два независимо выполненных ранних примера","[t=10s] -5","",0);
        var last=new PostLessonSkillAnalysisService.Observation(
                "g5-2-4","NOT_YET","INCORRECT","STUDENT_SPEECH",0,97,
                "Позже перепутал правило сложения и умножения",
                "[t=2000s] Минус на минус это плюс","",0);
        var merged=PostLessonSkillAnalysisService.consolidateStages(List.of(
                new PostLessonSkillAnalysisService.AnalysisResult(List.of(first),""),
                new PostLessonSkillAnalysisService.AnalysisResult(List.of(last),"")));
        assertThat(PostLessonSkillReviewService.masteryAfter(45,merged.observations().get(0))).isNull();
        assertThat(PostLessonSkillReviewService.masteryAfter(null,merged.observations().get(0))).isEqualTo(15);
        assertThat(merged.observations().get(0).correctness()).isEqualTo("INCORRECT");
    }

    @Test
    void workerPersistsOnlyBoundedFailureIdentifiers() {
        assertThat(PostLessonSkillReviewService.safeFailureCode(
                new IllegalStateException("SKILL_REVIEW_AI_OUTPUT_LIMIT")))
                .isEqualTo("SKILL_REVIEW_AI_OUTPUT_LIMIT");
        assertThat(PostLessonSkillReviewService.safeFailureCode(
                new IllegalStateException("SKILL_REVIEW_AI_HTTP_429")))
                .isEqualTo("SKILL_REVIEW_AI_HTTP_429");
        assertThat(PostLessonSkillReviewService.safeFailureCode(
                new IllegalStateException("SKILL_REVIEW_AI_HTTP_401")))
                .isEqualTo("SKILL_REVIEW_AI_HTTP_401");
        assertThat(PostLessonSkillReviewService.safeFailureCode(
                new IllegalStateException("SKILL_REVIEW_TRANSCRIPT_TOO_LONG")))
                .isEqualTo("SKILL_REVIEW_TRANSCRIPT_TOO_LONG");
        assertThat(PostLessonSkillReviewService.safeFailureCode(
                new IllegalStateException("Secret transcript data")))
                .isEqualTo("ANALYSIS_OR_STORAGE_FAILED");
    }

    @Test
    void writingIsMergedIntoBurstsPerWriterAndPageOnTheLessonClock() {
        var pupil=new java.util.ArrayList<>(List.of(
                new PostLessonSkillReviewService.InkSecond(false,"wb",3,600,2),
                new PostLessonSkillReviewService.InkSecond(true,"wb",3,610,1),
                new PostLessonSkillReviewService.InkSecond(false,"wb",4,640,1),
                new PostLessonSkillReviewService.InkSecond(false,"wb",3,690,3),
                new PostLessonSkillReviewService.InkSecond(false,"wb",3,781,1)));
        java.util.Collections.shuffle(pupil,new java.util.Random(7));
        assertThat(PostLessonSkillReviewService.writingTimeline(pupil)).isEqualTo("""
                t=600s-690s PUPIL wrote wb#3 (5 strokes)
                t=610s-610s TEACHER wrote on this pupil's board wb#3 (1 strokes)
                t=640s-640s PUPIL wrote wb#4 (1 strokes)
                t=781s-781s PUPIL wrote wb#3 (1 strokes)
                """);
        assertThat(PostLessonSkillReviewService.writingTimeline(List.of())).isEmpty();
    }

    @Test
    void writingTimelineIsBoundedAndSaysSo() {
        var many=new java.util.ArrayList<PostLessonSkillReviewService.InkSecond>();
        for(int i=0;i<PostLessonSkillReviewService.MAX_WRITING_LINES+5;i++)
            many.add(new PostLessonSkillReviewService.InkSecond(false,"wb",1,i*1000L,1));
        String text=PostLessonSkillReviewService.writingTimeline(many);
        assertThat(text.lines()).hasSize(PostLessonSkillReviewService.MAX_WRITING_LINES+1);
        assertThat(text).endsWith("(later writing omitted)\n");
    }

    @Test
    void firstVersionEvidenceKeysKeepTheirOriginalFormat() {
        var classId=java.util.UUID.fromString("00000000-0000-0000-0000-000000000001");
        assertThat(PostLessonSkillReviewService.evidenceKey(classId,"s1",1))
                .isEqualTo("post-lesson:00000000-0000-0000-0000-000000000001:s1");
        assertThat(PostLessonSkillReviewService.evidenceKey(classId,"s1",2))
                .isEqualTo("post-lesson-v2:00000000-0000-0000-0000-000000000001:s1");
        assertThat(PostLessonSkillReviewService.firstName("  Алина Петрова ")).isEqualTo("Алина");
    }

    @Test
    void timingReachesTheModelOnlyWhenRecorded() {
        assertThat(PostLessonSkillAnalysisService.timingContext(
                PostLessonSkillAnalysisService.LessonTimeline.NONE)).isEmpty();
        String text=PostLessonSkillAnalysisService.timingContext(
                new PostLessonSkillAnalysisService.LessonTimeline("t=600s-690s PUPIL wrote wb#3 (5 strokes)\n",
                        List.of("Алина"," ","Алина","Мелисса")));
        assertThat(text).contains("WRITING TIMELINE").contains("SAME clock as the transcript")
                .contains("t=600s-690s PUPIL wrote wb#3")
                .contains("teacher lines addressed to them").contains("Алина, Мелисса");
    }
}
