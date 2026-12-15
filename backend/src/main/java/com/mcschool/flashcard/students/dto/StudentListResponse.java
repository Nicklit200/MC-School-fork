package com.mcschool.flashcard.students.dto;

import com.mcschool.flashcard.users.Language;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserStatus;
import java.util.UUID;

/** Teacher-owned student row, including optional linked parent account. */
public record StudentListResponse(
        UUID id,
        String fullName,
        String email,
        String username,
        Role role,
        UserStatus status,
        Language preferredLanguage,
        String invitationToken,
        String googleDriveFolderUrl,
        String googleDriveHomeworkFolderId,
        String googleDriveTranscriptFolderId,
        String chatGptProjectUrl,
        Integer grade,
        String schoolType,
        String learningPace,
        String learningStrengths,
        String learningDifficulties,
        String explanationStyle,
        String learningNotes,
        String studentGenerationPrompt,
        boolean germanOnlyMaterials,
        UUID parentId,
        String parentFullName,
        String parentEmail,
        UserStatus parentStatus,
        String parentInvitationToken
) {
    public StudentListResponse(UUID id, String fullName, String email, String username, Role role, UserStatus status,
            Language preferredLanguage, String invitationToken, String googleDriveFolderUrl, String googleDriveHomeworkFolderId,
            String googleDriveTranscriptFolderId, String chatGptProjectUrl, Integer grade, String schoolType, String learningPace,
            String learningStrengths, String learningDifficulties, String explanationStyle, String learningNotes, UUID parentId,
            String parentFullName, String parentEmail, UserStatus parentStatus, String parentInvitationToken) {
        this(id, fullName, email, username, role, status, preferredLanguage, invitationToken, googleDriveFolderUrl,
                googleDriveHomeworkFolderId, googleDriveTranscriptFolderId, chatGptProjectUrl, grade, schoolType, learningPace,
                learningStrengths, learningDifficulties, explanationStyle, learningNotes, null, false, parentId, parentFullName,
                parentEmail, parentStatus, parentInvitationToken);
    }

    public static StudentListResponse from(User student) {
        User parent = student.getParent();
        return new StudentListResponse(
                student.getId(),
                student.getFullName(),
                student.getEmail(),
                student.getUsername(),
                student.getRole(),
                student.getStatus(),
                student.getPreferredLanguage(),
                student.getStatus() == UserStatus.INVITED ? student.getInvitationToken() : null,
                student.getGoogleDriveFolderUrl(),
                student.getGoogleDriveHomeworkFolderId(),
                student.getGoogleDriveTranscriptFolderId(),
                student.getChatGptProjectUrl(),
                student.getGrade(),
                student.getSchoolType(),
                student.getLearningPace(),
                student.getLearningStrengths(),
                student.getLearningDifficulties(),
                student.getExplanationStyle(),
                student.getLearningNotes(),
                student.getStudentGenerationPrompt(),
                student.isGermanOnlyMaterials(),
                parent == null ? null : parent.getId(),
                parent == null ? null : parent.getFullName(),
                parent == null ? null : parent.getEmail(),
                parent == null ? null : parent.getStatus(),
                parent != null && parent.getStatus() == UserStatus.INVITED ? parent.getInvitationToken() : null
        );
    }
}
