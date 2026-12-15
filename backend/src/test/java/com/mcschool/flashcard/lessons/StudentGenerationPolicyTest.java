package com.mcschool.flashcard.lessons;

import static org.junit.jupiter.api.Assertions.*;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class StudentGenerationPolicyTest {
    private final ObjectMapper json = new ObjectMapper();

    @Test void noPolicyLeavesExistingSchoolRulesAlone() {
        assertEquals("", StudentGenerationPolicy.instructions(Map.of()));
        assertFalse(StudentGenerationPolicy.germanOnly(Map.of()));
    }

    @Test void germanOnlyTakesPrecedenceButKeepsEarlyScaffold() {
        String instructions=StudentGenerationPolicy.instructions(Map.of(
                "studentGenerationPrompt","Nur Deutsch","germanOnlyMaterials",true));
        assertTrue(instructions.contains("exclusively German"));
        assertTrue(instructions.contains("short scaffold"));
        assertTrue(instructions.contains("takes priority"));
    }

    @Test void rejectsRussianHintsOnAnyPupilPage() {
        String source="""
            {"meta":{"school":"MINDCRAFTI","subject":"MATHEMATIK"},
             "workbookPages":[{"title":"Terme","blocks":[{"type":"callout","text":"Сложи коэффициенты"}]}]}
            """;
        assertThrows(IllegalArgumentException.class, () -> StudentGenerationPolicy.enforceGerman(json,source));
    }

    @Test void normalizesNativeDiagramLanguageWithoutChangingTeacherNotes() throws Exception {
        String source="""
            {"workbookPages":[{"title":"Graph","blocks":[{"type":"visualTask","spec":{"type":"graph","language":"ru"}}]}],
             "teacherPages":[{"title":"Ответы"}]}
            """;
        String checked=StudentGenerationPolicy.enforceGerman(json,source);
        assertTrue(checked.contains("\"language\":\"de\""));
        assertTrue(checked.contains("Ответы"));
    }
}
