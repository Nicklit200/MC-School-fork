package com.mcschool.flashcard.users;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "users")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User {

    @Id
    private UUID id;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    @Column(length = 255)
    private String email;

    @Column(length = 60)
    private String username;

    @Column(name = "password_hash", length = 100)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "preferred_language", nullable = false, length = 5)
    private Language preferredLanguage;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id")
    private User teacher;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private User parent;

    @Column(name = "invitation_token", length = 100)
    private String invitationToken;

    @Column(name = "invitation_expires_at")
    private Instant invitationExpiresAt;

    @Column(name = "google_drive_folder_url", length = 1000)
    private String googleDriveFolderUrl;

    @Column(name = "google_drive_homework_folder_id", length = 1000)
    private String googleDriveHomeworkFolderId;

    @Column(name = "google_drive_transcript_folder_id", length = 1000)
    private String googleDriveTranscriptFolderId;

    @Column(name = "google_drive_trial_transcript_folder_id", length = 1000)
    private String googleDriveTrialTranscriptFolderId;

    @Column(name = "chatgpt_project_url", length = 2000)
    private String chatGptProjectUrl;

    @Column
    private Integer grade;

    @Column(name = "school_type", length = 40)
    private String schoolType;

    @Column(name = "learning_pace", length = 20)
    private String learningPace;

    @Column(name = "learning_strengths", columnDefinition = "text")
    private String learningStrengths;

    @Column(name = "learning_difficulties", columnDefinition = "text")
    private String learningDifficulties;

    @Column(name = "explanation_style", columnDefinition = "text")
    private String explanationStyle;

    @Column(name = "learning_notes", columnDefinition = "text")
    private String learningNotes;

    @Column(name = "student_homework_prompt", columnDefinition = "text")
    private String studentHomeworkPrompt;

    public void updateHomeworkSettings(String prompt) {
        if (role != Role.STUDENT) throw new IllegalStateException("Only students have homework settings");
        studentHomeworkPrompt = normalizeOptionalValue(prompt);
    }

    public boolean isHomeworkGermanOnly() {
        if (studentHomeworkPrompt == null) return false;
        // A clear all-days directive also enables the strict PDF language check.
        // Ordinary mentions of German terminology must not change the default.
        return studentHomeworkPrompt.lines().map(String::strip).anyMatch(line ->
                line.matches("(?iu)^(?:все (?:7 |семь )?дн(?:и|ей)|вся домаш(?:ка|няя работа))\\s+(?:только |полностью )?на немецком(?: языке)?[.!]?$")
                || line.matches("(?iu)^(?:alle (?:7 |sieben )?tage (?:nur |komplett )?auf deutsch|german only|nur deutsch)[.!]?$"));
    }

    @Column(name = "ai_lesson_pilot_enabled", nullable = false)
    private boolean aiLessonPilotEnabled;

    @Column(name = "ai_preparation_time", nullable = false, length = 5)
    private String aiPreparationTime = "10:00";

    @Column(name = "google_calendar_refresh_token", columnDefinition = "text")
    private String googleCalendarRefreshToken;

    @Column(name = "google_calendar_oauth_state", length = 120)
    private String googleCalendarOauthState;

    @Column(name = "google_calendar_oauth_state_expires_at")
    private Instant googleCalendarOauthStateExpiresAt;

    @Column(nullable = false)
    private boolean archived;

    @Column(name = "is_trial_guest", nullable = false)
    private boolean trialGuest;

    /** Tokens issued before this moment are no longer accepted. */
    @Column(name = "credentials_changed_at")
    private Instant credentialsChangedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    @Column(nullable = false)
    private Long version;

    private User(String fullName, String email, Role role) {
        this.id = UUID.randomUUID();
        this.fullName = fullName;
        this.email = email;
        this.role = role;
        this.preferredLanguage = Language.RU;
    }

    public void changeLanguage(Language language) { this.preferredLanguage = language; }

    public void changeFullName(String fullName) {
        if (fullName == null || fullName.isBlank()) throw new IllegalArgumentException("Full name is required");
        this.fullName = fullName.trim();
    }

    public void assignUsername(String username) {
        if (this.role != Role.STUDENT && this.role != Role.PARENT) {
            throw new IllegalStateException("Only students and parents can have a school username");
        }
        if (username == null || username.isBlank()) throw new IllegalArgumentException("Username is required");
        this.username = username.trim();
    }

    public void changePasswordHash(String passwordHash) {
        if (passwordHash == null || passwordHash.isBlank()) throw new IllegalArgumentException("Password hash is required");
        this.passwordHash = passwordHash;
        this.credentialsChangedAt = Instant.now();
    }

    /**
     * Students are managed by the school from the moment they are created.
     * ACTIVE here means the teacher can fully work with the account. A null password
     * simply means the student cannot log in yet.
     */
    public void enableManagedStudent() {
        if (this.role != Role.STUDENT) throw new IllegalStateException("Only students can be managed this way");
        if (this.archived) throw new IllegalStateException("Archived accounts cannot be enabled");
        this.status = UserStatus.ACTIVE;
        this.invitationToken = null;
        this.invitationExpiresAt = null;
    }

    public void deactivateManagedStudent() {
        if (this.role != Role.STUDENT) throw new IllegalStateException("Only students can be made inactive");
        if (this.archived) throw new IllegalStateException("Archived accounts cannot be made inactive");
        this.status = UserStatus.INACTIVE;
        this.invitationToken = null;
        this.invitationExpiresAt = null;
    }

    public void reactivateManagedStudent() {
        if (this.role != Role.STUDENT) throw new IllegalStateException("Only students can be reactivated");
        if (this.archived) throw new IllegalStateException("Archived accounts cannot be reactivated");
        this.status = UserStatus.ACTIVE;
        this.invitationToken = null;
        this.invitationExpiresAt = null;
    }

    public void assignParentOwner(User teacher) {
        if (this.role != Role.PARENT) throw new IllegalStateException("Only parent accounts can have a managing teacher");
        if (teacher == null || teacher.getRole() != Role.TEACHER) throw new IllegalArgumentException("Teacher account is required");
        if (this.teacher != null && !this.teacher.getId().equals(teacher.getId())) {
            throw new IllegalStateException("Parent account is already managed by another teacher");
        }
        this.teacher = teacher;
    }

    public void reassignParentOwner(User teacher) {
        if (this.role != Role.PARENT) throw new IllegalStateException("Only parent accounts can have a managing teacher");
        if (teacher == null || teacher.getRole() != Role.TEACHER || teacher.isArchived()
                || teacher.getStatus() != UserStatus.ACTIVE) {
            throw new IllegalArgumentException("An active teacher account is required");
        }
        this.teacher = teacher;
    }

    public void reassignTeacher(User teacher) {
        if (this.role != Role.STUDENT) throw new IllegalStateException("Only students can be reassigned");
        if (teacher == null || teacher.getRole() != Role.TEACHER || teacher.isArchived()
                || teacher.getStatus() != UserStatus.ACTIVE) {
            throw new IllegalArgumentException("An active teacher account is required");
        }
        this.teacher = teacher;
    }

    public void setParentSchoolCredentials(String username, String passwordHash) {
        if (this.role != Role.PARENT) throw new IllegalStateException("Only parent accounts can receive parent credentials");
        if (username == null || username.isBlank()) throw new IllegalArgumentException("Username is required");
        if (passwordHash == null || passwordHash.isBlank()) throw new IllegalArgumentException("Password hash is required");
        this.username = username.trim();
        this.passwordHash = passwordHash;
        this.credentialsChangedAt = Instant.now();
        this.status = UserStatus.ACTIVE;
        this.invitationToken = null;
        this.invitationExpiresAt = null;
    }

    public void linkParent(User parent) {
        if (this.role != Role.STUDENT) throw new IllegalStateException("Only students can have a parent account");
        if (parent == null || parent.getRole() != Role.PARENT) throw new IllegalArgumentException("Parent account is required");
        this.parent = parent;
    }

    public void changeGoogleDriveFolderUrl(String googleDriveFolderUrl) { this.googleDriveFolderUrl = normalizeOptionalValue(googleDriveFolderUrl); }
    public void changeGoogleDriveHomeworkFolderId(String folderId) { this.googleDriveHomeworkFolderId = normalizeOptionalValue(folderId); }
    public void changeGoogleDriveTranscriptFolderId(String folderId) { this.googleDriveTranscriptFolderId = normalizeOptionalValue(folderId); }
    public void changeGoogleDriveTrialTranscriptFolderId(String folderId) { this.googleDriveTrialTranscriptFolderId = normalizeOptionalValue(folderId); }

    public void configureAiLessonPilot(boolean enabled, String preparationTime) {
        this.aiLessonPilotEnabled = enabled;
        this.aiPreparationTime = preparationTime == null || preparationTime.isBlank() ? "10:00" : preparationTime.trim();
    }

    public void changeChatGptProjectUrl(String projectUrl) {
        String normalized = normalizeOptionalValue(projectUrl);
        if (normalized != null && !(normalized.startsWith("https://chatgpt.com/") || normalized.startsWith("https://www.chatgpt.com/"))) {
            throw new IllegalArgumentException("ChatGPT project URL must be a chatgpt.com link");
        }
        this.chatGptProjectUrl = normalized;
    }

    public void changeLearningProfile(Integer grade, String schoolType, String learningPace,
                                      String learningStrengths, String learningDifficulties,
                                      String explanationStyle, String learningNotes) {
        if (this.role != Role.STUDENT) throw new IllegalStateException("Only students can have a learning profile");
        if (grade != null && (grade < 1 || grade > 13)) throw new IllegalArgumentException("Grade must be between 1 and 13");
        this.grade = grade;
        this.schoolType = normalizeOptionalValue(schoolType);
        this.learningPace = normalizeOptionalValue(learningPace);
        this.learningStrengths = normalizeOptionalValue(learningStrengths);
        this.learningDifficulties = normalizeOptionalValue(learningDifficulties);
        this.explanationStyle = normalizeOptionalValue(explanationStyle);
        this.learningNotes = normalizeOptionalValue(learningNotes);
    }

    /** A trial visitor's grade picks the skill map their trial lesson is reviewed against. */
    public void changeTrialGrade(int grade) {
        if (!trialGuest) throw new IllegalStateException("Only a trial guest can set a trial grade");
        if (grade < 1 || grade > 13) throw new IllegalArgumentException("Grade must be between 1 and 13");
        this.grade = grade;
    }

    public void beginGoogleCalendarOauth(String state, Instant expiresAt) {
        if (role != Role.TEACHER) throw new IllegalStateException("Only teachers can connect Google Calendar");
        this.googleCalendarOauthState = state;
        this.googleCalendarOauthStateExpiresAt = expiresAt;
    }

    public boolean isGoogleCalendarOauthStateValid(String state, Instant now) {
        return state != null && state.equals(this.googleCalendarOauthState)
                && googleCalendarOauthStateExpiresAt != null && now.isBefore(googleCalendarOauthStateExpiresAt);
    }

    public void connectGoogleCalendar(String refreshToken) {
        if (role != Role.TEACHER) throw new IllegalStateException("Only teachers can connect Google Calendar");
        if (refreshToken == null || refreshToken.isBlank()) throw new IllegalArgumentException("Google refresh token is required");
        this.googleCalendarRefreshToken = refreshToken;
        this.googleCalendarOauthState = null;
        this.googleCalendarOauthStateExpiresAt = null;
    }

    public void disconnectGoogleCalendar() {
        this.googleCalendarRefreshToken = null;
        this.googleCalendarOauthState = null;
        this.googleCalendarOauthStateExpiresAt = null;
    }

    private String normalizeOptionalValue(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }

    public void assignEmail(String email) { this.email = email; }

    public static User bootstrapAdmin(String fullName, String email, String passwordHash) {
        User user = new User(fullName, email, Role.ADMIN);
        user.passwordHash = passwordHash;
        user.status = UserStatus.ACTIVE;
        return user;
    }

    public static User invitedTeacher(String fullName, String email, String invitationToken, Instant invitationExpiresAt) {
        User user = new User(fullName, email, Role.TEACHER);
        user.status = UserStatus.INVITED;
        user.invitationToken = invitationToken;
        user.invitationExpiresAt = invitationExpiresAt;
        return user;
    }

    public static User activeTeacher(String fullName, String email, String username, String passwordHash) {
        User user = new User(fullName, email, Role.TEACHER);
        user.username = username;
        user.passwordHash = passwordHash;
        user.status = UserStatus.ACTIVE;
        user.invitationToken = null;
        user.invitationExpiresAt = null;
        return user;
    }

    public static User managedStudent(String fullName, User teacher) {
        User user = new User(fullName, null, Role.STUDENT);
        user.status = UserStatus.ACTIVE;
        user.teacher = teacher;
        return user;
    }

    /** Short-lived named visitor: no email, login, password or permanent school profile. */
    public static User trialGuest(String fullName, User teacher) {
        User guest = managedStudent(fullName, teacher);
        guest.trialGuest = true;
        return guest;
    }

    /** Legacy factory kept for compatibility with old data/tests. New student creation uses managedStudent. */
    public static User invitedStudent(String fullName, String email, User teacher, String invitationToken, Instant invitationExpiresAt) {
        User user = new User(fullName, email, Role.STUDENT);
        user.status = UserStatus.INVITED;
        user.teacher = teacher;
        user.invitationToken = invitationToken;
        user.invitationExpiresAt = invitationExpiresAt;
        return user;
    }

    public static User invitedParent(String fullName, String email, String invitationToken, Instant invitationExpiresAt) {
        User user = new User(fullName, email, Role.PARENT);
        user.status = UserStatus.INVITED;
        user.invitationToken = invitationToken;
        user.invitationExpiresAt = invitationExpiresAt;
        return user;
    }

    public static User activeParent(String fullName, String username, String passwordHash, User teacher) {
        User user = new User(fullName, null, Role.PARENT);
        user.username = username;
        user.passwordHash = passwordHash;
        user.status = UserStatus.ACTIVE;
        user.teacher = teacher;
        return user;
    }

    public void restoreAsInvitedStudent(String fullName, User teacher, String invitationToken, Instant invitationExpiresAt) {
        if (this.role != Role.STUDENT || !this.archived) throw new IllegalStateException("Only archived student accounts can be restored");
        this.fullName = fullName;
        this.teacher = teacher;
        this.passwordHash = null;
        this.status = UserStatus.INVITED;
        this.invitationToken = invitationToken;
        this.invitationExpiresAt = invitationExpiresAt;
        this.archived = false;
    }

    public void activate(String passwordHash) {
        if (this.status != UserStatus.INVITED) throw new IllegalStateException("Only INVITED accounts can be activated");
        if (this.archived) throw new IllegalStateException("Archived accounts cannot be activated");
        this.passwordHash = passwordHash;
        this.status = UserStatus.ACTIVE;
        this.invitationToken = null;
        this.invitationExpiresAt = null;
    }

    /** Whether a sign-in from {@code issuedAt} is older than the current password. Tokens carry whole seconds. */
    public boolean isRevoked(Instant issuedAt) {
        return credentialsChangedAt != null && (issuedAt == null
                || issuedAt.isBefore(credentialsChangedAt.truncatedTo(java.time.temporal.ChronoUnit.SECONDS)));
    }

    public void archive() {
        this.archived = true;
        this.passwordHash = null;
        this.invitationToken = null;
        this.invitationExpiresAt = null;
        this.googleCalendarRefreshToken = null;
        this.googleCalendarOauthState = null;
        this.googleCalendarOauthStateExpiresAt = null;
    }

    public void releaseTeacherLoginIdentity() {
        if (this.role != Role.TEACHER) {
            throw new IllegalStateException("Only teacher accounts can release teacher login identity");
        }
        this.email = null;
        this.username = null;
    }

    public boolean isInvitationExpired(Instant now) { return invitationExpiresAt != null && now.isAfter(invitationExpiresAt); }
}
