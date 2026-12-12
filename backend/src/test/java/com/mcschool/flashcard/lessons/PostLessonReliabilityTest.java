package com.mcschool.flashcard.lessons;

import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class PostLessonReliabilityTest {
    @Test void onlyCompletePublicationIsSuccessful(){
        assertEquals("FAILED",PostLessonHomeworkJobService.publicationState(5,7));
        assertEquals("FAILED",PostLessonHomeworkJobService.publicationState(13,14));
        assertEquals("FAILED",PostLessonHomeworkJobService.publicationState(0,0));
        assertEquals("FAILED",PostLessonHomeworkJobService.publicationState(8,7));
        assertEquals("PUBLISHED",PostLessonHomeworkJobService.publicationState(7,7));
    }

    @Test void onlyOutputLimitIsRetriedWithLargerBudget(){
        assertTrue(PostLessonSkillAnalysisService.outputLimit(Map.of("status","incomplete",
                "incomplete_details",Map.of("reason","max_output_tokens"))));
        assertFalse(PostLessonSkillAnalysisService.outputLimit(Map.of("status","incomplete",
                "incomplete_details",Map.of("reason","content_filter"))));
        assertFalse(PostLessonSkillAnalysisService.outputLimit(Map.of("status","completed")));
    }
}
