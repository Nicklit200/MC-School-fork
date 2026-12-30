package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mcschool.flashcard.AbstractIntegrationTest;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.RecordingDriveApi.DriveException;
import com.mcschool.flashcard.liveclasses.RecordingDriveApi.Quota;
import com.mcschool.flashcard.liveclasses.dto.BrowserRecordingDtos.*;
import com.mcschool.flashcard.liveclasses.provider.ClassRecordingProvider;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** The school site: recordings go to the Drive an administrator connected, and only when everything allows it. */
@TestPropertySource(properties = {
        "app.online-classes.enabled=true",
        "app.browser-recording.enabled=true",
        "app.frontend.base-url=https://school.test"
})
class BrowserRecordingIntegrationTest extends AbstractIntegrationTest {

    private static final long MB = 1024 * 1024;
    private static final long GB = 1024 * MB;
    private static final Instant START = Instant.now().minus(5, ChronoUnit.MINUTES);
    private static final Instant END = START.plus(1, ChronoUnit.HOURS);
    private static final String SESSION = "https://upload.test/session-1";

    @Autowired private BrowserRecordingService service;
    @Autowired private BrowserRecordingAdmin admin;
    @Autowired private RecordingDriveService drives;
    @Autowired private OnlineClassRecordingRepository recordings;
    @Autowired private OnlineClassRepository classes;
    @Autowired private OnlineClassParticipantRepository participants;
    @Autowired private UserRepository users;
    @Autowired private JdbcTemplate db;
    @MockitoBean private RecordingDriveApi google;
    @MockitoBean private ClassRecordingProvider paidRecording;

    private AuthenticatedUser teacher;
    private AuthenticatedUser otherTeacher;
    private AuthenticatedUser pupil;
    private UUID administrator;
    private UUID classId;

    @BeforeEach
    void seed() {
        User owner = users.save(User.invitedTeacher("Teacher: One", "teacher@test.local", "t1", END));
        User second = users.save(User.invitedTeacher("Other", "other@test.local", "t2", END));
        User child = users.save(User.invitedStudent("Pupil", "pupil@test.local", owner, "s1", END));
        administrator = users.save(User.bootstrapAdmin("Admin", "admin@test.local", "x")).getId();
        teacher = principal(owner);
        otherTeacher = principal(second);
        pupil = principal(child);
        OnlineClass created = OnlineClass.forStudent(owner, "event-1", "binding-1", "Maths", START, END, child);
        created.start(START);
        classId = classes.save(created).getId();
        ClassTestSupport.admit(participants, created, child);
        db.update("UPDATE online_class_participants SET last_joined_at = now(), last_left_at = NULL WHERE user_id = ?", child.getId());

        // The one row of the school's switch outlives the clean-up between tests.
        db.update("UPDATE lesson_recording_policy SET enabled = FALSE");
        when(google.configured()).thenReturn(true);
        when(google.authorizationUrl(anyString())).thenAnswer(call -> "https://accounts.test/?state=" + call.getArgument(0));
        when(google.exchangeCode("code")).thenReturn("refresh-token");
        when(google.accessToken("refresh-token")).thenReturn("access-token");
        when(google.quota("access-token")).thenReturn(new Quota(15 * GB, 5 * GB, "school@test.local"));
        when(google.createFolder(eq("access-token"), anyString(), any())).thenAnswer(call -> "folder-" + call.getArgument(1));
        when(google.newFileId("access-token")).thenReturn("file-1");
        when(google.startUpload(anyString(), anyString(), anyString(), anyString(), anyString(), anyString())).thenReturn(SESSION);
    }

    private static AuthenticatedUser principal(User user) {
        return new AuthenticatedUser(user.getId(), user.getEmail(), user.getRole());
    }

    /** An administrator connects the school's Drive: the state Google hands back is the only key to it. */
    private void connect() {
        String url = admin.connectDrive(administrator).url();
        assertThat(drives.finishConnection(url.substring(url.indexOf("state=") + 6), "code", null))
                .isEqualTo("https://school.test/admin/recordings?recordingDrive=connected");
    }

    private void allowEverything() {
        connect();
        admin.setEnabled(true);
        admin.setTeacher(teacher.id(), true);
        service.setPupil(teacher, pupil.id(), true);
    }

    private Started begin() {
        return service.start(teacher, classId, "video/webm;codecs=vp9,opus", "https://school.test");
    }

    private ClassFeatureState notice() {
        return classes.findById(classId).orElseThrow().getRecordingState();
    }

    @Test
    void nothingIsRecordedUntilSwitchTeacherDriveAndConsentComeTogether() {
        assertThat(service.settings(teacher).available()).as("off for everyone at first").isFalse();
        assertThat(admin.overview().enabled()).isFalse();
        assertThat(admin.overview().teachers()).noneMatch(AdminTeacher::allowed);

        admin.setEnabled(true);
        admin.setTeacher(teacher.id(), true);
        assertThat(service.state(teacher, classId).available()).as("no Drive yet").isFalse();
        connect();
        assertThat(service.state(teacher, classId).available()).isTrue();
        // Not the host of this lesson: the access check refuses before anything is told.
        assertThatThrownBy(() -> service.state(otherTeacher, classId)).isInstanceOf(RuntimeException.class);

        // A teacher cannot allow themselves on the school site.
        service.saveSettings(otherTeacher, new SettingsRequest(null, true));
        assertThat(service.settings(otherTeacher).allowed()).isFalse();
        assertThatThrownBy(() -> service.connectDrive(teacher)).isInstanceOf(ResourceNotFoundException.class);

        assertThat(service.state(teacher, classId).pupils()).singleElement().satisfies(item -> assertThat(item.allowed()).isFalse());
        assertThat(service.state(pupil, classId).pupils()).as("a pupil learns nothing about others").isEmpty();
        assertThatThrownBy(this::begin).isInstanceOf(ConflictException.class).hasMessageContaining("not agreed");
        assertThatThrownBy(() -> service.setPupil(otherTeacher, pupil.id(), true)).isInstanceOf(ResourceNotFoundException.class);
        service.setPupil(teacher, pupil.id(), true);
        assertThat(service.settings(teacher).pupils()).singleElement().satisfies(item -> assertThat(item.allowed()).isTrue());

        begin();
        assertThat(notice()).isEqualTo(ClassFeatureState.ACTIVE);
        verify(paidRecording, never()).startRoomRecording(anyString(), anyString());

        admin.setEnabled(false);
        assertThat(service.state(teacher, classId).available()).as("the general switch").isFalse();
    }

    @Test
    void theVideoGoesToTheSchoolsDriveInTheTeachersMonthFolder() {
        allowEverything();
        Started started = begin();
        ArgumentCaptor<String> name = ArgumentCaptor.forClass(String.class);
        verify(google).startUpload(eq("access-token"), eq("file-1"), name.capture(), eq("video/webm"), eq("folder-" + String.format("%02d", java.time.LocalDate.now(java.time.ZoneId.of("Europe/Berlin")).getMonthValue())), eq("https://school.test"));
        assertThat(name.getValue()).endsWith(" Maths.webm");
        // Mindcrafti / Recordings / teacher / year / month, with nothing in the name that a folder cannot carry.
        verify(google).createFolder("access-token", "Mindcrafti", null);
        verify(google).createFolder("access-token", "Recordings", "folder-Mindcrafti");
        verify(google).createFolder("access-token", "Teacher One", "folder-Recordings");
        assertThat(db.queryForObject("SELECT count(*) FROM lesson_recording_drive_folders", Integer.class)).isEqualTo(5);

        // The teacher's browser gets the session and nothing else; no token is ever handed out.
        when(google.uploadedBytes(SESSION)).thenReturn(8 * MB);
        Target target = service.target(teacher, classId, started.recordingId());
        assertThat(target.url()).isEqualTo(SESSION);
        assertThat(target.uploadedBytes()).isEqualTo(8 * MB);
        assertThatThrownBy(() -> service.target(pupil, classId, started.recordingId())).isInstanceOf(RuntimeException.class);

        assertThatThrownBy(() -> service.complete(teacher, classId, started.recordingId(), new CompleteRequest(9 * MB, 60)))
                .isInstanceOf(ConflictException.class).hasMessageContaining("not arrived");
        when(google.uploadedBytes(SESSION)).thenReturn(9 * MB);
        when(google.finishUpload(SESSION, 9 * MB)).thenReturn(true);
        service.complete(teacher, classId, started.recordingId(), new CompleteRequest(9 * MB, 60));
        // A lost answer makes the browser ask again.
        service.complete(teacher, classId, started.recordingId(), new CompleteRequest(9 * MB, 60));
        OnlineClassRecording saved = recordings.findById(started.recordingId()).orElseThrow();
        assertThat(saved.getStatus()).isEqualTo(RecordingStatus.READY);
        assertThat(saved.getDriveFileId()).isEqualTo("file-1");
        assertThat(saved.getDriveOwnerId()).isEqualTo(administrator);
        assertThat(saved.getStorageObjectKey()).as("nothing of it lies in our own storage").isNull();
        assertThat(saved.getDeleteAfter()).as("the owner of the Drive decides").isNull();
        assertThat(notice()).isEqualTo(ClassFeatureState.INACTIVE);

        // The administrator watches, downloads and deletes; the teacher has no way into the school's Drive.
        AdminRecording listed = admin.overview().recordings().get(0);
        assertThat(listed.links().viewUrl()).isEqualTo("https://drive.google.com/file/d/file-1/view");
        assertThat(listed.teacherName()).isEqualTo("Teacher: One");
        assertThatThrownBy(() -> service.links(teacher, classId, started.recordingId())).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.delete(teacher, classId, started.recordingId())).isInstanceOf(ConflictException.class);
        admin.delete(started.recordingId());
        verify(google).deleteFile("access-token", "file-1");
        assertThat(admin.overview().recordings()).isEmpty();
    }

    @Test
    void theTeacherCancelsARunningRecordingAndAFullDriveTakesNoNewOne() {
        allowEverything();
        Started started = begin();
        service.delete(teacher, classId, started.recordingId());
        verify(google).cancelUpload(SESSION);
        verify(google, never()).deleteFile(anyString(), anyString());
        assertThat(notice()).isEqualTo(ClassFeatureState.INACTIVE);

        when(google.quota("access-token")).thenReturn(new Quota(15 * GB, 15 * GB - 100 * MB, "school@test.local"));
        assertThatThrownBy(this::begin).isInstanceOf(ConflictException.class).hasMessageContaining("full");
        Drive drive = admin.overview().drive();
        assertThat(drive.full()).isTrue();
        assertThat(drive.account()).isEqualTo("school@test.local");
        assertThat(drive.limitBytes()).isEqualTo(15 * GB);
        assertThat(service.settings(teacher).drive().account()).as("a teacher is not told whose Drive it is").isNull();

        // A folder the owner removed in Drive is made anew.
        when(google.quota("access-token")).thenReturn(new Quota(null, 5 * GB, "school@test.local"));
        when(google.startUpload(anyString(), anyString(), anyString(), anyString(), anyString(), anyString()))
                .thenThrow(new DriveException(DriveException.Kind.NOT_FOUND, "gone")).thenReturn(SESSION);
        begin();

        admin.disconnectDrive();
        verify(google).revoke("refresh-token");
        assertThat(service.state(teacher, classId).available()).isFalse();
        assertThat(db.queryForObject("SELECT count(*) FROM lesson_recording_drives", Integer.class)).isZero();
    }

    @Test
    void aReloadedPageLeavesAnUploadThatCanStillBeFinished() {
        allowEverything();
        Started first = begin();
        Started second = service.start(teacher, classId, "video/mp4;codecs=avc1.42E01F,mp4a.40.2", null);
        assertThat(service.heartbeat(teacher, classId, first.recordingId()).running()).isFalse();
        assertThat(service.heartbeat(teacher, classId, second.recordingId()).running()).isTrue();
        when(google.uploadedBytes(SESSION)).thenReturn(RecordingDriveApi.FINISHED);
        service.complete(teacher, classId, first.recordingId(), new CompleteRequest(MB, 60));
        assertThat(recordings.findById(first.recordingId()).orElseThrow().getStatus()).isEqualTo(RecordingStatus.READY);
        assertThat(notice()).as("the second one still runs").isEqualTo(ClassFeatureState.ACTIVE);
    }

    @Test
    void anAbandonedUploadIsClosedWithWhatArrived() {
        allowEverything();
        Started started = begin();
        db.update("UPDATE online_class_recordings SET last_activity_at = now() - interval '3 minutes'");
        service.clearSilentNotices();
        assertThat(notice()).isEqualTo(ClassFeatureState.INACTIVE);
        assertThat(service.finishAbandoned()).as("the browser may still come back").isZero();

        db.update("UPDATE online_class_recordings SET last_activity_at = now() - interval '13 hours'");
        when(google.uploadedBytes(SESSION)).thenReturn(16 * MB);
        when(google.finishUpload(SESSION, 16 * MB)).thenReturn(true);
        assertThat(service.finishAbandoned()).isEqualTo(1);
        OnlineClassRecording saved = recordings.findById(started.recordingId()).orElseThrow();
        assertThat(saved.getStatus()).isEqualTo(RecordingStatus.READY);
        assertThat(saved.isIncomplete()).isTrue();
        assertThat(saved.getByteSize()).isEqualTo(16 * MB);

        // A session Google has dropped ends as a failed recording instead of being asked for ever.
        Started lost = begin();
        db.update("UPDATE online_class_recordings SET last_activity_at = now() - interval '13 hours' WHERE id = ?", lost.recordingId());
        when(google.uploadedBytes(SESSION)).thenThrow(new DriveException(DriveException.Kind.NOT_FOUND, "gone"));
        assertThat(service.finishAbandoned()).isEqualTo(1);
        assertThat(recordings.findById(lost.recordingId()).orElseThrow().getStatus()).isEqualTo(RecordingStatus.FAILED);
        verify(google, never()).fileSize(isNull(), anyString());
    }
}
