package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mcschool.flashcard.AbstractIntegrationTest;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.RecordingDriveApi.Quota;
import com.mcschool.flashcard.liveclasses.dto.BrowserRecordingDtos.*;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** The service for independent teachers: every teacher's videos go to that teacher's own Drive. */
@TestPropertySource(properties = {
        "app.online-classes.enabled=true",
        "app.product.mode=STUNDO",
        "app.browser-recording.enabled=true",
        "app.frontend.base-url=https://teachers.test"
})
class BrowserRecordingOwnDriveIntegrationTest extends AbstractIntegrationTest {

    private static final long GB = 1024L * 1024 * 1024;
    private static final Instant START = Instant.now().minus(5, ChronoUnit.MINUTES);
    private static final Instant END = START.plus(1, ChronoUnit.HOURS);

    @Autowired private BrowserRecordingService service;
    @Autowired private BrowserRecordingAdmin admin;
    @Autowired private RecordingDriveService drives;
    @Autowired private OnlineClassRecordingRepository recordings;
    @Autowired private OnlineClassRepository classes;
    @Autowired private OnlineClassParticipantRepository participants;
    @Autowired private UserRepository users;
    @Autowired private JdbcTemplate db;
    @MockitoBean private RecordingDriveApi google;

    @Test
    void aTeacherConnectsTheirOwnDriveAndDecidesAlone() {
        User owner = users.save(User.invitedTeacher("Teacher", "own-teacher@test.local", "ot1", END));
        User second = users.save(User.invitedTeacher("Other", "own-other@test.local", "ot2", END));
        User child = users.save(User.invitedStudent("Pupil", "own-pupil@test.local", owner, "os1", END));
        AuthenticatedUser teacher = new AuthenticatedUser(owner.getId(), owner.getEmail(), owner.getRole());
        AuthenticatedUser other = new AuthenticatedUser(second.getId(), second.getEmail(), second.getRole());
        OnlineClass created = OnlineClass.forStudent(owner, "own-event", "own-binding", "Maths", START, END, child);
        created.start(START);
        UUID classId = classes.save(created).getId();
        ClassTestSupport.admit(participants, created, child);

        when(google.configured()).thenReturn(true);
        when(google.authorizationUrl(anyString())).thenAnswer(call -> "https://accounts.test/?state=" + call.getArgument(0));
        when(google.exchangeCode("code")).thenReturn("own-refresh");
        when(google.accessToken("own-refresh")).thenReturn("own-access");
        when(google.quota("own-access")).thenReturn(new Quota(15 * GB, 2 * GB, "teacher@gmail.test"));
        when(google.createFolder(eq("own-access"), anyString(), any())).thenAnswer(call -> "folder-" + call.getArgument(1));
        when(google.newFileId("own-access")).thenReturn("own-file");
        when(google.startUpload(anyString(), anyString(), anyString(), anyString(), anyString(), anyString())).thenReturn("https://upload.test/own");

        Settings before = service.settings(teacher);
        assertThat(before.ownDrive()).isTrue();
        assertThat(before.allowed()).as("off until the teacher switches it on").isFalse();
        assertThat(before.available()).isFalse();
        assertThatThrownBy(admin::overview).as("no school page here").isInstanceOf(ResourceNotFoundException.class);

        String url = service.connectDrive(teacher).url();
        // A state that nobody was given, or one that Google refused, connects nothing.
        assertThat(drives.finishConnection("rec:" + UUID.randomUUID(), "code", null)).endsWith("recordingDrive=error");
        assertThat(drives.finishConnection(url.substring(url.indexOf("state=") + 6), "code", null))
                .isEqualTo("https://teachers.test/teacher/settings?recordingDrive=connected");
        assertThat(drives.finishConnection(url.substring(url.indexOf("state=") + 6), "code", null)).as("used once").endsWith("error");
        service.saveSettings(teacher, new SettingsRequest(null, true));
        service.setPupil(teacher, child.getId(), true);

        Settings after = service.settings(teacher);
        assertThat(after.available()).isTrue();
        assertThat(after.autoRecord()).isTrue();
        assertThat(after.drive().account()).isEqualTo("teacher@gmail.test");
        assertThat(after.drive().usedBytes()).isEqualTo(2 * GB);
        assertThat(service.settings(other).drive().connected()).as("another teacher's Drive is their own matter").isFalse();
        assertThat(service.settings(other).available()).isFalse();

        Started started = service.start(teacher, classId, "video/mp4", "https://evil.test");
        // Lesson recordings / year / month in the teacher's Drive; a foreign origin is never passed on to Google.
        verify(google).createFolder("own-access", "Lesson recordings", null);
        verify(google).startUpload(eq("own-access"), eq("own-file"), anyString(), eq("video/mp4"), anyString(), eq("https://teachers.test"));
        when(google.uploadedBytes("https://upload.test/own")).thenReturn(RecordingDriveApi.FINISHED);
        service.complete(teacher, classId, started.recordingId(), new CompleteRequest(1024, 30));
        assertThat(recordings.findById(started.recordingId()).orElseThrow().getDriveOwnerId()).isEqualTo(owner.getId());
        assertThat(service.links(teacher, classId, started.recordingId()).downloadUrl()).contains("own-file");

        // Deleting takes the file out of the teacher's Drive; disconnecting leaves the others where they are.
        service.delete(teacher, classId, started.recordingId());
        verify(google).deleteFile("own-access", "own-file");
        service.disconnectDrive(teacher);
        assertThat(service.settings(teacher).available()).isFalse();
        assertThat(db.queryForObject("SELECT count(*) FROM lesson_recording_drives WHERE user_id = ?", Integer.class, owner.getId())).isZero();
    }
}
