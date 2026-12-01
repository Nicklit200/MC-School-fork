package com.mcschool.flashcard.lessons;

import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class PostLessonHomeworkGroundingTest {
    private Map<String,Object> skill(String id,String form,String scope,String quote){
        return Map.of("id",id,"skill","Brüche kürzen","form",form,"scope",scope,
                "source","transcript","quote",quote);
    }
    private Map<String,Object> task(String kind,String reference,Object visual){
        return Map.of("kind",kind,"sourceReference",reference,"visual",visual==null?Map.of():visual);
    }

    @Test void fractionsCannotAuthorizeGeometryOrAnotherGraphSkill(){
        var confirmed=List.of(skill("S1","expression","","Vitalina kürzt den Bruch 6/8."));
        assertTrue(PostLessonHomeworkGrounding.permitted(task("expression","S1",null),confirmed));
        var triangle=Map.of("type","geometry","figure","triangle","objective","area");
        assertFalse(PostLessonHomeworkGrounding.permitted(task("visual","S1",triangle),confirmed));
        assertFalse(PostLessonHomeworkGrounding.permitted(task("expression","S2",null),confirmed));
    }

    private Map<String,Object> worked(String source,String example){
        return Map.of("skills",List.of(Map.of("skill","Scheitelpunkt bestimmen","form","graph",
                "scope","extrema:quadratic","source",source,"example",example)));
    }

    @Test void transcriptParaphraseDoesNotRequireLiteralQuoteOrMastery(){
        var evidence=Map.<String,Object>of("transcript","At 12:32 the teacher helped the pupil find the lowest point of the parabola.");
        var selected=PostLessonHomeworkGrounding.verify(
                worked("transcript","12:32 - found the vertex together"),evidence);
        assertEquals(1,selected.size());
        assertEquals("extrema:quadratic",selected.get(0).get("scope"));
    }

    @Test void handwrittenPersonalBoardIsValidWithoutTextExtraction(){
        var evidence=Map.<String,Object>of("_completedBoardPdfFiles",List.of(
                Map.of("source","personal-workbook","base64","fixture")));
        assertEquals(1,PostLessonHomeworkGrounding.verify(
                worked("completedBoardPdf","Page 3: pupil drew parabola and marked its vertex"),evidence).size());
    }

    @Test void originalWorksheetOrSharedBoardAloneCannotAuthorizeHomework(){
        var evidence=Map.<String,Object>of("_lessonWorksheetPdfBase64","fixture","lessonWorksheetText","Parabolas",
                "monthlyPlan","Quadratics","_completedBoardPdfFiles",List.of(
                        Map.of("source","shared","base64","fixture")));
        assertFalse(PostLessonHomeworkGrounding.hasActualWorkSource(evidence));
        assertThrows(IllegalStateException.class,()->PostLessonHomeworkGrounding.verify(
                worked("completedBoardPdf","Vertex on page 3"),evidence));
        assertThrows(IllegalStateException.class,()->PostLessonHomeworkGrounding.verify(
                worked("transcript","The pupil solved the exercise"),evidence));
    }

    @Test void actualWorkContextExcludesUnworkedCurriculumAndSharedBoard(){
        var evidence=Map.<String,Object>of("transcript","actual work","lessonPlan","future work",
                "_lessonWorksheetPdfBase64","original","_completedBoardPdfFiles",List.of(
                        Map.of("source","shared","base64","shared"),Map.of("source","personal","base64","own")));
        var actual=PostLessonHomeworkGrounding.actualWorkEvidence(evidence);
        assertFalse(actual.containsKey("lessonPlan"));
        assertFalse(actual.containsKey("_lessonWorksheetPdfBase64"));
        assertEquals(List.of(Map.of("source","personal","base64","own")),actual.get("_completedBoardPdfFiles"));
    }

    @Test void savedApprovalIsVersionedAndAnyPostReviewChangeInvalidatesIt(){
        Map<String,Object> plan=new LinkedHashMap<>();
        plan.put("groundingVersion",PostLessonHomeworkGrounding.VERSION);plan.put("pedagogicalApproval",true);
        plan.put("primary",new LinkedHashMap<>(Map.of("lessonJson","approved math: 2+3","review",Map.of("tasks",List.of("2+3")))));
        plan.put("alternatives",List.of());
        plan.put("approvalFingerprint",PostLessonHomeworkGrounding.fingerprint(plan));
        assertDoesNotThrow(()->PostLessonHomeworkGrounding.requirePlanApproval(plan));
        ((Map<String,Object>)plan.get("primary")).put("lessonJson","changed math: triangle area");
        assertThrows(IllegalStateException.class,()->PostLessonHomeworkGrounding.requirePlanApproval(plan));
        assertThrows(IllegalStateException.class,()->PostLessonHomeworkGrounding.requireApproval(Map.of()));
    }
}
