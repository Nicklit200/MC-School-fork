package com.mcschool.flashcard.lessons;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;

class PostLessonHomeworkTaskPlanTest {
    private final ObjectMapper json=new ObjectMapper();

    private Map<String,Object> task(String kind,String title,String expression,String variable,Object visual){
        Map<String,Object> t=new LinkedHashMap<>();
        t.put("kind",kind);t.put("title",title);t.put("description","");
        t.put("expression",expression);t.put("variable",variable);t.put("visual",visual);
        t.put("restrictions",List.of());t.put("sourceReference","Synthetic regression fixture");
        t.put("evidenceStatus","UNCLEAR");return t;
    }
    private Map<String,Object> expression(String value){
        return task("expression","Berechne oder vereinfache",value,"",null);
    }
    private Map<String,Object> day(int n,Map<String,Object>... tasks){
        return Map.of("day",n,"topic","Mathematik","subtitle","Übungsaufgaben",
                "hint",n<5?"Beachte die Rechenregeln.":"","tasks",List.of(tasks));
    }
    @SuppressWarnings("unchecked")
    private List<Map<String,Object>> series(List<Map<String,Object>> days) throws Exception{
        return PostLessonHomeworkTaskPlan.compileSeries(json,Map.of("days",days),
                days.stream().map(d->((Number)d.get("day")).intValue()).toList(),7,"",
                Map.of("preferredLanguage","DE"));
    }

    @Test void producesSevenDistinctSinglePageHomeworkInputsAndOrdinaryLessonFixture() throws Exception {
        var graph=Map.of("type","graph","objective","zeros",
                "series",List.of(Map.of("kind","quadratic","parameters",List.of(1,0,-4),"denominator",List.of())),
                "xRange",List.of(-4,4),"yRange",List.of(-5,8));
        var geometry=Map.of("type","geometry","figure","cuboid","objective","volume",
                "vertices",List.of(),"parameters",List.of(3,4,5),"index",0);
        var days=List.of(
                day(1,expression("2/3+5/6"),expression("3/4-1/8")),
                day(2,expression("2^3+3^2")),
                day(3,expression("sqrt(49)+sqrt(16)")),
                day(4,task("equation","Löse die Gleichung","3*x+2=11","x",null)),
                day(5,task("equation","Löse die Gleichung","x^2=9","x",null)),
                day(6,task("visual","Nullstellen","","",graph)),
                day(7,task("visual","Volumen","","",geometry)));
        var plans=series(days);
        assertEquals(7,plans.size());
        Path dir=Path.of("target","homework-generator-smoke");
        Files.createDirectories(dir);
        for(var plan:plans){
            var primary=(Map<?,?>)plan.get("primary");
            String source=(String)primary.get("lessonJson");
            Map<?,?> doc=json.readValue(source,Map.class);
            assertEquals(1,((List<?>)doc.get("workbookPages")).size());
            assertEquals(List.of(),doc.get("teacherPages"));
            assertTrue(OwnerWorkbookPdfRenderService.studentOnlyHomework((Map<String,Object>)doc));
            Files.writeString(dir.resolve("homework-"+plan.get("day")+".json"),source);
        }
        // The same renderer must still create two documents for an ordinary lesson.
        String ordinary="""
            {"meta":{"school":"MINDCRAFTI SCHOOL","subject":"MATHEMATIK","group":"Test","date":"2026-11-28","durationMinutes":30},
             "workbookPages":[{"title":"Terme","subtitle":"Vereinfache","blocks":[
               {"type":"exercise","number":1,"title":"Fasse zusammen","rows":[{"label":"","math":{"latex":"2x+3x"},"work":true}],"writeLines":6}]}],
             "teacherPages":[{"title":"Antworten","subtitle":"","blocks":[{"type":"solutions","section":"1","title":"Lösung","items":[{"label":"1","math":{"latex":"5x"}}]}]}],
             "qa":{"algebra":[{"number":1,"kind":"equivalence","expression":"2*x+3*x","answer":"5*x","restrictions":[]}]}}
            """;
        Map<String,Object> doc=json.readValue(ordinary,Map.class);
        assertEquals(1,OwnerWorkbookPdfRenderService.validateDocument(doc));
        assertFalse(OwnerWorkbookPdfRenderService.studentOnlyHomework(doc));
        Files.writeString(dir.resolve("lesson.json"),ordinary);
    }

    @Test void rejectsSameExpressionWithDifferentFormatting() {
        assertThrows(IllegalArgumentException.class,()->series(List.of(day(1,expression("2*x+3")),day(2,expression("2x + 3")))));
        assertThrows(IllegalArgumentException.class,()->series(List.of(
                day(1,task("equation","Löse","2*x=6","x",null)),
                day(2,task("equation","Löse","6=2x","x",null)))));
    }

    @Test void serverOwnsDisplayedMathAndDoesNotAcceptTexOrAnswers(){
        assertEquals(Map.of("latex","\\frac{2}{3} + {x}^{2} ="),
                PostLessonHomeworkMath.student("2/3+x^2","equivalence",""));
        assertThrows(IllegalArgumentException.class,()->PostLessonHomeworkMath.student("\\frac{2}{3}","equivalence",""));
        assertThrows(IllegalArgumentException.class,()->PostLessonHomeworkMath.student("1+2=3","equivalence",""));
    }

    @Test void sevenDaysUseOneProviderRequestAndRenderingDoesNotCallProvider() throws Exception {
        var fake=org.mockito.Mockito.mock(java.net.http.HttpClient.class);
        @SuppressWarnings("unchecked") var response=(java.net.http.HttpResponse<String>)org.mockito.Mockito.mock(java.net.http.HttpResponse.class);
        List<Map<String,Object>> days=new ArrayList<>();
        for(int day=1;day<=7;day++)days.add(day(day,expression(day+"+10")));
        org.mockito.Mockito.when(response.statusCode()).thenReturn(200);
        org.mockito.Mockito.when(response.body()).thenReturn(json.writeValueAsString(Map.of("status","completed","output",
                List.of(Map.of("content",List.of(Map.of("type","output_text","text",json.writeValueAsString(Map.of("days",days)))))))));
        org.mockito.Mockito.when(fake.send(org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class),
                org.mockito.ArgumentMatchers.<java.net.http.HttpResponse.BodyHandler<String>>any())).thenReturn(response);
        var renderer=org.mockito.Mockito.mock(OwnerWorkbookPdfRenderService.class);
        org.mockito.Mockito.when(renderer.renderHomeworkStudio(org.mockito.ArgumentMatchers.anyString())).thenReturn(
                new OwnerWorkbookPdfRenderService.StudioRender(new byte[200],new byte[0],1,0,Map.of("mathPassed",true,"layoutPassed",true)));
        var service=new PostLessonHomeworkContentService("fake-key","fake-model",json,renderer,fake);
        // A different pupil discussed graphs in the group. This pupil practised arithmetic.
        var evidence=Map.<String,Object>of("preferredLanguage","DE",
                "transcript","Teacher to pupil A: Graph Parabel Nullstellen Scheitelpunkt. Graph zeichnen.",
                "personalTeacherNotes","Practise arithmetic with this pupil.",
                "lessonWorksheetText","Addition und Subtraktion");
        var plans=service.prepareTaskSeries(evidence,List.of(1,2,3,4,5,6,7),7,"",stage->{});
        assertEquals(7,plans.size());
        for(var plan:plans)assertEquals(0,service.renderPreparedDay(plan,stage->{}).pdf().teacherPages());
        org.mockito.Mockito.verify(fake,org.mockito.Mockito.times(1)).send(
                org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class),
                org.mockito.ArgumentMatchers.<java.net.http.HttpResponse.BodyHandler<String>>any());
        org.mockito.Mockito.verify(renderer,org.mockito.Mockito.times(7)).renderHomeworkStudio(org.mockito.ArgumentMatchers.anyString());
        assertFalse(PostLessonHomeworkContentService.repairableTaskContent("WORKBOOK_RENDER_LAYOUT_QA"));
        assertTrue(PostLessonHomeworkContentService.repairableTaskContent("WORKBOOK_RENDER_MATH_QA"));
    }

    @Test void twoGroupCapacityIsBounded(){
        assertEquals(2,PostLessonHomeworkJobService.MAX_PARALLEL_JOBS);
        assertEquals(4,PostLessonHomeworkJobService.MAX_PUPILS_PER_JOB);
        assertEquals(4,PostLessonHomeworkContentService.MAX_PARALLEL_AI);
        assertEquals(3,PostLessonHomeworkContentService.MAX_PARALLEL_HOMEWORK_PDF);
    }
    @Test void invalidDayDoesNotDiscardOtherDays() throws Exception {
        var invalid=task("expression","Kürze den Bruch","1/2+1/3","",null);
        var result=PostLessonHomeworkTaskPlan.compilePartial(json,Map.of("days",List.of(
                day(1,expression("2/3+5/6")),day(2,invalid),day(3,expression("3/4-1/8")))),
                List.of(1,2,3),7,"",Map.of("preferredLanguage","DE"));
        assertEquals(List.of(1,3),result.accepted().stream().map(p->p.get("day")).toList());
        assertEquals(Map.of(2,"HOMEWORK_CONTENT_TITLE_MISMATCH_SIMPLE_FRACTION_REQUIRED"),result.rejected());
    }

    @Test void sourceReferencesDoNotInvalidateOtherwiseCorrectTasks() throws Exception {
        var arithmetic=expression("2/3+5/6");
        arithmetic.put("sourceReference","Worksheet page 1: "+"context ".repeat(80)+"\n");
        assertEquals(1,series(List.of(day(1,arithmetic))).size());
    }

    @Test void germanOnlyHomeworkRejectsRussianHintsForTheSelectedStudent() throws Exception {
        var germanDay=day(1,expression("2/3+5/6"));
        var russianHintDay=new LinkedHashMap<>(germanDay);
        russianHintDay.put("hint","Сначала приведи дроби к общему знаменателю.");
        var germanEvidence=Map.<String,Object>of("preferredLanguage","DE","homeworkGermanOnly",true);

        var rejected=PostLessonHomeworkTaskPlan.compilePartial(json,Map.of("days",List.of(russianHintDay)),
                List.of(1),7,"",germanEvidence);
        assertTrue(rejected.accepted().isEmpty());
        assertEquals(Map.of(1,"HOMEWORK_GERMAN_REQUIRED"),rejected.rejected());

        var german=PostLessonHomeworkTaskPlan.compilePartial(json,Map.of("days",List.of(germanDay)),
                List.of(1),7,"",germanEvidence);
        assertEquals(1,german.accepted().size());

        var russian=PostLessonHomeworkTaskPlan.compilePartial(json,Map.of("days",List.of(russianHintDay)),
                List.of(1),7,"",Map.of("preferredLanguage","RU"));
        assertEquals(1,russian.accepted().size());
    }

    @Test void visualDuplicateAcrossSeparateRequestsIsRejected() throws Exception {
        var graph=Map.of("type","graph","objective","zeros",
                "series",List.of(Map.of("kind","quadratic","parameters",List.of(1,0,-4),"denominator",List.of())),
                "xRange",List.of(-4,4),"yRange",List.of(-5,8));
        var first=series(List.of(day(1,task("visual","Nullstellen","","",graph)))).get(0);
        Map<?,?> review=(Map<?,?>)((Map<?,?>)first.get("primary")).get("review");
        var history=List.of(Map.of("day",1,"tasks",review.get("tasks")));
        var modified=new LinkedHashMap<String,Object>(graph);
        modified.put("xRange",List.of(-5,5));
        var result=PostLessonHomeworkTaskPlan.compilePartial(json,
                Map.of("days",List.of(day(2,task("visual","Nullstellen ablesen","","",modified)))),
                List.of(2),7,"",Map.of("preferredLanguage","DE","previousGeneratedHomework",history));
        assertTrue(result.accepted().isEmpty());
        assertEquals(PostLessonHomeworkSeriesDiversity.REPEATED_EXPRESSION,result.rejected().get(2));
    }

    @SuppressWarnings("unchecked")
    private java.net.http.HttpResponse<String> reply(List<Map<String,Object>> days) throws Exception {
        var response=(java.net.http.HttpResponse<String>)org.mockito.Mockito.mock(java.net.http.HttpResponse.class);
        org.mockito.Mockito.when(response.statusCode()).thenReturn(200);
        org.mockito.Mockito.when(response.body()).thenReturn(json.writeValueAsString(Map.of("status","completed",
                "output",List.of(Map.of("content",List.of(Map.of("type","output_text",
                        "text",json.writeValueAsString(Map.of("days",days)))))))));
        return response;
    }

    @Test void retriesOnlyRejectedDaysAndCheckpointsBeforeNextRequest() throws Exception {
        var fake=org.mockito.Mockito.mock(java.net.http.HttpClient.class);
        var renderer=org.mockito.Mockito.mock(OwnerWorkbookPdfRenderService.class);
        var first=reply(List.of(day(1,expression("2+11")),day(2,expression("2+11")),day(3,expression("4+11"))));
        var second=reply(List.of(day(2,expression("3+11"))));
        List<Integer> saved=new ArrayList<>();
        var requests=new java.util.concurrent.atomic.AtomicInteger();
        org.mockito.Mockito.when(fake.send(org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class),
                org.mockito.ArgumentMatchers.<java.net.http.HttpResponse.BodyHandler<String>>any()))
                .thenAnswer(call->{
                    if(requests.incrementAndGet()==1)return first;
                    assertEquals(List.of(1,3),saved,"Valid plans must be persisted before the repair request");
                    java.net.http.HttpRequest request=call.getArgument(0);
                    var bytes=new java.io.ByteArrayOutputStream();
                    var complete=new java.util.concurrent.CompletableFuture<Void>();
                    request.bodyPublisher().orElseThrow().subscribe(new java.util.concurrent.Flow.Subscriber<java.nio.ByteBuffer>(){
                        public void onSubscribe(java.util.concurrent.Flow.Subscription subscription){subscription.request(Long.MAX_VALUE);}
                        public void onNext(java.nio.ByteBuffer buffer){byte[] b=new byte[buffer.remaining()];buffer.get(b);bytes.writeBytes(b);}
                        public void onError(Throwable error){complete.completeExceptionally(error);}
                        public void onComplete(){complete.complete(null);}
                    });
                    complete.get(5,java.util.concurrent.TimeUnit.SECONDS);
                    Map<?,?> payload=json.readValue(bytes.toString(java.nio.charset.StandardCharsets.UTF_8),Map.class);
                    Map<?,?> context=json.readValue((String)payload.get("input"),Map.class);
                    assertEquals(List.of(2),context.get("requestedDays"));
                    assertEquals(2,((List<?>)context.get("previousGeneratedHomework")).size());
                    return second;
                });
        var service=new PostLessonHomeworkContentService("fake-key","fake-model",json,renderer,fake);
        service.prepareTaskSeriesIncremental(Map.of("preferredLanguage","DE"),List.of(1,2,3),7,"",
                stage->{},2,accepted->accepted.forEach(plan->saved.add(((Number)plan.get("day")).intValue())));
        assertEquals(List.of(1,3,2),saved);
        assertEquals(2,requests.get());
    }

    @Test void repeatedFailureKeepsTheAlreadyAcceptedDays() throws Exception {
        var fake=org.mockito.Mockito.mock(java.net.http.HttpClient.class);
        var renderer=org.mockito.Mockito.mock(OwnerWorkbookPdfRenderService.class);
        var first=reply(List.of(day(1,expression("2+11")),day(2,expression("2+11"))));
        var second=reply(List.of(day(2,expression("2+11"))));
        org.mockito.Mockito.when(fake.send(org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class),
                org.mockito.ArgumentMatchers.<java.net.http.HttpResponse.BodyHandler<String>>any())).thenReturn(first,second);
        var service=new PostLessonHomeworkContentService("fake-key","fake-model",json,renderer,fake);
        List<Integer> saved=new ArrayList<>();
        assertThrows(IllegalStateException.class,()->service.prepareTaskSeriesIncremental(
                Map.of("preferredLanguage","DE"),List.of(1,2),7,"",stage->{},2,
                accepted->accepted.forEach(plan->saved.add(((Number)plan.get("day")).intValue()))));
        assertEquals(List.of(1),saved);
    }

}
