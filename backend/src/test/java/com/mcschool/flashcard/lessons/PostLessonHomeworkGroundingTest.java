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

    @Test void anUnquotedOrUnattributedSourceIsRejected(){
        Map<String,Object> evidence=Map.of("transcript","Melissa berechnet 2/3 + 1/3.");
        Map<String,Object> invented=Map.of("skills",List.of(Map.of("skill","Brüche","form","expression",
                "scope","","source","transcript","quote","Vitalina kürzt Brüche im Unterricht.")));
        assertThrows(IllegalStateException.class,()->PostLessonHomeworkGrounding.verify(invented,evidence));
    }

    @Test void savedApprovalIsVersionedAndAnyPostReviewChangeInvalidatesIt(){
        Map<String,Object> plan=new LinkedHashMap<>();
        plan.put("groundingVersion",1);plan.put("pedagogicalApproval",true);
        plan.put("primary",new LinkedHashMap<>(Map.of("lessonJson","approved math: 2+3","review",Map.of("tasks",List.of("2+3")))));
        plan.put("alternatives",List.of());
        plan.put("approvalFingerprint",PostLessonHomeworkGrounding.fingerprint(plan));
        assertDoesNotThrow(()->PostLessonHomeworkGrounding.requirePlanApproval(plan));
        ((Map<String,Object>)plan.get("primary")).put("lessonJson","changed math: triangle area");
        assertThrows(IllegalStateException.class,()->PostLessonHomeworkGrounding.requirePlanApproval(plan));
        assertThrows(IllegalStateException.class,()->PostLessonHomeworkGrounding.requireApproval(Map.of()));
    }

    @Test void typographyAndSpacingDifferencesStillMatchTheRealTranscript(){
        String transcript="Lehrer: Sonja, jetzt  kürzen wir den Bruch 6/8. Sonja: Das ist „drei Viertel“.\nLehrer: Gut!";
        assertTrue(PostLessonHomeworkGrounding.quoteFound("Lehrer: Sonja, jetzt kürzen wir den Bruch 6/8.",transcript));
        assertTrue(PostLessonHomeworkGrounding.quoteFound("Sonja: Das ist \"drei Viertel\"",transcript));
        assertTrue(PostLessonHomeworkGrounding.quoteFound("jetzt kürzen wir den Bruch ... Sonja: Das ist „drei Viertel“",transcript));
        assertFalse(PostLessonHomeworkGrounding.quoteFound("Sonja löst quadratische Gleichungen",transcript));
        assertFalse(PostLessonHomeworkGrounding.quoteFound("Sonja: Das ist ... jetzt kürzen wir den Bruch",transcript));
    }

    @Test void aFormattingOnlyScopeMistakeDoesNotDiscardAConfirmedSkill(){
        Map<String,Object> evidence=Map.of("transcript","Lehrer: Sonja, jetzt kürzen wir den Bruch 6/8.");
        Map<String,Object> answer=Map.of("skills",List.of(Map.of("skill","Brüche kürzen","form","expression",
                "scope","fractions","source","transcript","quote","jetzt kürzen wir den Bruch 6/8")));
        var accepted=PostLessonHomeworkGrounding.verify(answer,evidence);
        assertEquals(1,accepted.size());
        assertEquals("",accepted.get(0).get("scope"));
        assertEquals("intersections:linear,quadratic",
                PostLessonHomeworkGrounding.normalizeScope("graph","intersections: quadratic,Linear"));
    }

    @Test void rejectionReasonsAreReportedWithoutPrivateContent(){
        Map<String,Object> evidence=Map.of("transcript","Melissa berechnet 2/3 + 1/3.");
        Map<String,Object> answer=Map.of("skills",List.of(Map.of("skill","Brüche","form","algebra",
                "scope","","source","transcript","quote","Melissa berechnet 2/3 + 1/3.")));
        List<String> reasons=new ArrayList<>();
        assertThrows(IllegalStateException.class,()->PostLessonHomeworkGrounding.verify(answer,evidence,reasons));
        assertEquals(1,reasons.size());
        assertFalse(reasons.get(0).contains("Melissa"));
    }
}
