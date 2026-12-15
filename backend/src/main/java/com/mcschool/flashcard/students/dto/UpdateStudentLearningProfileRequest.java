package com.mcschool.flashcard.students.dto;

public record UpdateStudentLearningProfileRequest(
        Integer grade,
        String schoolType,
        String learningPace,
        String learningStrengths,
        String learningDifficulties,
        String explanationStyle,
        String learningNotes,
        String studentGenerationPrompt,
        Boolean germanOnlyMaterials
) {
    public UpdateStudentLearningProfileRequest(Integer grade, String schoolType, String learningPace,
            String learningStrengths, String learningDifficulties, String explanationStyle, String learningNotes) {
        this(grade, schoolType, learningPace, learningStrengths, learningDifficulties, explanationStyle, learningNotes, null, null);
    }
}
