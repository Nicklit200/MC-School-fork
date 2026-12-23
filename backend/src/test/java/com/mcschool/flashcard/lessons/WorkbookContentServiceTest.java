package com.mcschool.flashcard.lessons;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class WorkbookContentServiceTest {
    private final ObjectMapper json=new ObjectMapper();

    @Test
    @SuppressWarnings("unchecked")
    void groupHomeworkSendsOnlyCurrentPupilsSettingsToProvider() throws Exception {
        HttpClient http=mock(HttpClient.class);
        HttpResponse<String> unavailable=mock(HttpResponse.class);
        when(unavailable.statusCode()).thenReturn(503);
        when(http.send(any(HttpRequest.class),any(HttpResponse.BodyHandler.class))).thenReturn(unavailable);
        var service=new WorkbookContentService("test","test",json,http);
        var prompts=List.of("Use apples","Use distances","");
        for(String prompt:prompts){
            var data=new java.util.LinkedHashMap<String,Object>();
            data.put("homeworkPrompt","School rules");
            PostLessonHomeworkJobService.applyHomeworkSettings(data,prompt,prompt.equals("Use apples"));
            assertThrows(IllegalStateException.class,()->service.generateHomework(data,"Group request",1,7,"Student"));
        }
        var captor=org.mockito.ArgumentCaptor.forClass(HttpRequest.class);
        verify(http,times(3)).send(captor.capture(),any(HttpResponse.BodyHandler.class));
        int index=0;
        for(var request:captor.getAllValues()){
            var bytes=new java.io.ByteArrayOutputStream();
            request.bodyPublisher().orElseThrow().subscribe(new java.util.concurrent.Flow.Subscriber<java.nio.ByteBuffer>() {
                public void onSubscribe(java.util.concurrent.Flow.Subscription subscription){subscription.request(Long.MAX_VALUE);}
                public void onNext(java.nio.ByteBuffer b){while(b.hasRemaining())bytes.write(b.get());}
                public void onError(Throwable error){fail(error);}
                public void onComplete(){}
            });
            String body=bytes.toString(java.nio.charset.StandardCharsets.UTF_8);
            assertTrue(body.contains("School rules") && body.contains("Group request"));
            assertEquals(index==0,body.contains("Use apples"));
            assertEquals(index==1,body.contains("Use distances"));
            assertEquals(index<2,body.contains("studentHomeworkPrompt"));
            assertEquals(index==0,body.contains("TODAY requires a brief German scaffold"));
            index++;
        }
    }

    @Test
    void missingConfigurationFailsWithoutCallingProvider() {
        HttpClient http=mock(HttpClient.class);
        var service=new WorkbookContentService("","configured-model",json,http);
        assertThrows(IllegalStateException.class,()->service.generate(Map.of(),"more graphs"));
        verifyNoInteractions(http);
    }

    @Test
    void rejectsRefusalAndIncompleteProviderOutput() {
        assertThrows(IllegalStateException.class,()->WorkbookContentService.outputText(Map.of("output",List.of(
                Map.of("content",List.of(Map.of("type","refusal","refusal","declined")))))));
        assertThrows(IllegalStateException.class,()->WorkbookContentService.outputText(Map.of("output",List.of())));
    }

    @Test
    @SuppressWarnings("unchecked")
    void acceptsStructuredContentAndRequiresRealQaAssertions() throws Exception {
        HttpClient http=mock(HttpClient.class);
        HttpResponse<String> response=mock(HttpResponse.class);
        when(http.send(any(HttpRequest.class),any(HttpResponse.BodyHandler.class))).thenReturn(response);
        when(response.statusCode()).thenReturn(200);
        var service=new WorkbookContentService("server-secret","configured-model",json,http);
        Map<String,Object> document=new java.util.LinkedHashMap<>(Map.of(
                "meta",Map.of("school","MINDCRAFTI SCHOOL","durationMinutes",60),
                "workbookPages",List.of(Map.of("blocks",List.of(Map.of("type","exercise","title","Expand")))),
                "teacherPages",List.of(Map.of("blocks",List.of(Map.of("type","solutions","items",List.of()))))));
        when(response.body()).thenReturn(providerResponse(document));
        assertThrows(IllegalArgumentException.class,()->service.generate(Map.of("calendarDurationMinutes",60),""));
        document.put("qa",Map.of("algebra",List.of(Map.of("kind","equivalence","expression","(x+3)^2","answer","x^2+6*x+9"))));
        when(response.body()).thenReturn(providerResponse(document));
        var output=service.generate(Map.of("calendarDurationMinutes",60),"Mehr Aufgaben");
        assertTrue(output.lessonJson().contains("qa"));
        assertEquals("Evidenced notes",output.lessonPlan());
        when(response.body()).thenReturn("{\"status\":\"incomplete\",\"output\":[]}");
        assertThrows(IllegalStateException.class,()->service.generate(Map.of(),""));
    }

    private String providerResponse(Map<String,Object> document) {
        String text=json.writeValueAsString(Map.of("lessonJson",json.writeValueAsString(document),
                "lessonPlan","Evidenced notes","difficulties",""));
        return json.writeValueAsString(Map.of("status","completed","output",List.of(
                Map.of("content",List.of(Map.of("type","output_text","text",text))))));
    }
}
