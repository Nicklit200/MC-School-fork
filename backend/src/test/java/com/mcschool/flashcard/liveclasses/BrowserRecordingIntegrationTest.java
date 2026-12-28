package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mcschool.flashcard.AbstractIntegrationTest;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.dto.BrowserRecordingDtos.*;
import com.mcschool.flashcard.liveclasses.provider.ClassArtifactStorage;
import com.mcschool.flashcard.liveclasses.provider.ClassArtifactStorage.StoredPart;
import com.mcschool.flashcard.liveclasses.provider.ClassRecordingProvider;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** Consent, limits, upload and access of recordings that the teacher's browser makes. */
@TestPropertySource(properties = {
        "app.online-classes.enabled=true",
        "app.product.mode=STUNDO",
        "app.browser-recording.enabled=true",
        "app.browser-recording.teacher-limit-mb=20"
})
class BrowserRecordingIntegrationTest extends AbstractIntegrationTest {

    private static final long MB = 1024 * 1024;
    private static final Instant START = Instant.now().minus(5, ChronoUnit.MINUTES);
    private static final Instant END = START.plus(1, ChronoUnit.HOURS);

    @Autowired private BrowserRecordingService service;
    @Autowired private ClassRetentionService retention;
    @Autowired private OnlineClassRecordingRepository recordings;
    @Autowired private OnlineClassRepository classes;
    @Autowired private OnlineClassParticipantRepository participants;
    @Autowired private UserRepository users;
    @Autowired private JdbcTemplate db;
    @MockitoBean private ClassArtifactStorage storage;
    @MockitoBean private ClassRecordingProvider paidRecording;

    private AuthenticatedUser teacher;
    private AuthenticatedUser otherTeacher;
    private AuthenticatedUser pupil;
    private AuthenticatedUser stranger;
    private UUID classId;

    @BeforeEach
    void seed() {
        User owner = users.save(User.invitedTeacher("Teacher", "teacher@test.local", "t1", END));
        User second = users.save(User.invitedTeacher("Other", "other@test.local", "t2", END));
        User child = users.save(User.invitedStudent("Pupil", "pupil@test.local", owner, "s1", END));
        User outsider = users.save(User.invitedStudent("Outsider", "outsider@test.local", owner, "s2", END));
        teacher = principal(owner);
        otherTeacher = principal(second);
        pupil = principal(child);
        stranger = principal(outsider);
        OnlineClass created = OnlineClass.forStudent(owner, "event-1", "binding-1", "Maths", START, END, child);
        created.start(START);
        classId = classes.save(created).getId();
        ClassTestSupport.admit(participants, created, child);
        connect(true);

        when(storage.isConfigured()).thenReturn(true);
        when(storage.buildObjectKey(anyString(), anyString())).thenAnswer(call -> "classes/" + UUID.randomUUID() + "/" + call.getArgument(1));
        when(storage.startUpload(anyString(), anyString())).thenAnswer(call -> "upload-" + UUID.randomUUID());
        when(storage.signUploadPart(anyString(), anyString(), anyInt(), anyLong(), any())).thenReturn("https://storage.invalid/part?sig=1");
        when(storage.createSignedDownloadUrl(anyString(), any())).thenReturn(Optional.of("https://storage.invalid/play?sig=1"));
        when(storage.createSignedSaveUrl(anyString(), anyString(), any())).thenReturn(Optional.of("https://storage.invalid/save?sig=1"));
    }

    private static AuthenticatedUser principal(User user) {
        return new AuthenticatedUser(user.getId(), user.getEmail(), user.getRole());
    }

    private void connect(boolean connected) {
        db.update("UPDATE online_class_participants SET last_joined_at = now(), last_left_at = CASE WHEN ? THEN NULL ELSE now() END "
                + "WHERE user_id = ?", connected, pupil.id());
    }

    private Started begin() {
        service.saveSettings(teacher, new SettingsRequest(true, true));
        service.decide(pupil, classId, true);
        return service.start(teacher, classId, "video/webm;codecs=vp9,opus");
    }

    private void stored(StoredPart... parts) {
        when(storage.uploadedParts(anyString(), anyString())).thenReturn(List.of(parts));
    }

    private ClassFeatureState notice() {
        return classes.findById(classId).orElseThrow().getRecordingState();
    }

    @Test
    void nothingIsRecordedBeforeEveryoneAgreed() {
        assertThat(service.settings(teacher).autoRecord()).as("automatic unless switched off").isTrue();
        service.saveSettings(teacher, new SettingsRequest(false, false));
        assertThat(service.settings(teacher).autoRecord()).isFalse();
        service.saveSettings(teacher, new SettingsRequest(true, false));
        assertThatThrownBy(() -> service.start(teacher, classId, "video/webm")).isInstanceOf(ConflictException.class);
        assertThat(service.state(pupil, classId).enabled()).isFalse();

        service.saveSettings(teacher, new SettingsRequest(true, true));
        assertThat(service.state(pupil, classId).viewerConsent()).isEqualTo(Consent.UNKNOWN);
        assertThat(service.state(pupil, classId).pupils()).as("a pupil learns nothing about others").isEmpty();
        assertThatThrownBy(() -> service.start(teacher, classId, "video/webm")).hasMessageContaining("not agreed");
        service.decide(pupil, classId, false);
        assertThatThrownBy(() -> service.start(teacher, classId, "video/webm")).hasMessageContaining("not agreed");

        service.decide(pupil, classId, true);
        assertThat(service.state(teacher, classId).pupils()).singleElement()
                .satisfies(item -> assertThat(item.consent()).isEqualTo(Consent.GRANTED));
        service.start(teacher, classId, "video/webm");
        assertThat(notice()).isEqualTo(ClassFeatureState.ACTIVE);
        verify(paidRecording, never()).startRoomRecording(anyString(), anyString());
    }

    @Test
    void isSavedOnlyWhenTheStorageHoldsEveryPart() {
        Started started = begin();
        assertThat(service.part(teacher, classId, started.recordingId(), new PartRequest(1, 6 * MB)).url()).contains("sig");
        stored(new StoredPart(1, "a", 6 * MB));
        assertThatThrownBy(() -> service.complete(teacher, classId, started.recordingId(), new CompleteRequest(2, 7 * MB, 60)))
                .isInstanceOf(ConflictException.class);
        assertThat(recordings.findById(started.recordingId()).orElseThrow().getStatus()).isEqualTo(RecordingStatus.ACTIVE);

        stored(new StoredPart(1, "a", 6 * MB), new StoredPart(2, "b", MB));
        service.complete(teacher, classId, started.recordingId(), new CompleteRequest(2, 7 * MB, 60));
        // A lost answer makes the browser ask again.
        service.complete(teacher, classId, started.recordingId(), new CompleteRequest(2, 7 * MB, 60));
        OnlineClassRecording saved = recordings.findById(started.recordingId()).orElseThrow();
        assertThat(saved.getStatus()).isEqualTo(RecordingStatus.READY);
        assertThat(saved.getDeleteAfter()).isBetween(Instant.now().plus(6, ChronoUnit.DAYS), Instant.now().plus(8, ChronoUnit.DAYS));
        assertThat(notice()).isEqualTo(ClassFeatureState.INACTIVE);
        assertThat(service.settings(teacher).usedBytes()).isEqualTo(7 * MB);
    }

    @Test
    void openUploadsCountTowardsTheTeachersLimit() {
        Started started = begin();
        stored(new StoredPart(1, "a", 6 * MB), new StoredPart(2, "b", 6 * MB));
        service.part(teacher, classId, started.recordingId(), new PartRequest(3, 6 * MB));
        assertThat(service.settings(teacher).usedBytes()).isEqualTo(18 * MB);
        stored(new StoredPart(1, "a", 6 * MB), new StoredPart(2, "b", 6 * MB), new StoredPart(3, "c", 6 * MB));
        // The first part is sent once more at the end: it replaces itself and does not count twice.
        service.part(teacher, classId, started.recordingId(), new PartRequest(1, 6 * MB));
        assertThatThrownBy(() -> service.part(teacher, classId, started.recordingId(), new PartRequest(4, 6 * MB)))
                .isInstanceOf(ConflictException.class).hasMessageContaining("limit");
    }

    @Test
    void onlyTheOwnerAndSharedPupilsWatch() {
        Started started = begin();
        UUID id = started.recordingId();
        stored(new StoredPart(1, "a", MB));
        service.complete(teacher, classId, id, new CompleteRequest(1, MB, 60));

        assertThat(service.links(teacher, classId, id).saveUrl()).isNotNull();
        assertThatThrownBy(() -> service.links(pupil, classId, id)).isInstanceOf(ResourceNotFoundException.class);
        assertThat(service.shared(pupil)).isEmpty();
        assertThatThrownBy(() -> service.links(otherTeacher, classId, id)).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> service.delete(otherTeacher, classId, id)).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> service.part(pupil, classId, id, new PartRequest(1, 1))).isInstanceOf(RuntimeException.class);

        service.share(teacher, classId, id, true);
        assertThat(service.shared(pupil)).extracting(SharedRecording::id).containsExactly(id);
        assertThat(service.links(pupil, classId, id).saveUrl()).isNull();
        assertThatThrownBy(() -> service.links(stranger, classId, id)).isInstanceOf(RuntimeException.class);
        assertThat(service.shared(stranger)).isEmpty();

        String key = recordings.findById(id).orElseThrow().getStorageObjectKey();
        service.delete(teacher, classId, id);
        assertThat(service.shared(pupil)).isEmpty();
        assertThat(service.settings(teacher).usedBytes()).isZero();
        verify(storage).delete(key);
    }

    @Test
    void aReloadedPageLeavesAnUploadThatCanStillBeFinished() {
        Started first = begin();
        Started second = service.start(teacher, classId, "video/mp4;codecs=avc1.42E01F,mp4a.40.2");
        assertThat(service.heartbeat(teacher, classId, first.recordingId(), false).running()).isFalse();
        assertThat(service.heartbeat(teacher, classId, second.recordingId(), true).running()).isTrue();
        assertThat(notice()).isEqualTo(ClassFeatureState.INACTIVE);
        service.heartbeat(teacher, classId, second.recordingId(), false);
        stored(new StoredPart(1, "a", MB));
        service.complete(teacher, classId, first.recordingId(), new CompleteRequest(1, MB, 60));
        assertThat(notice()).as("the second one still runs").isEqualTo(ClassFeatureState.ACTIVE);
    }

    @Test
    void anAbandonedUploadIsFinishedWithWhatArrivedAndExpiresLater() {
        Started started = begin();
        stored(new StoredPart(1, "a", 6 * MB), new StoredPart(2, "b", 6 * MB), new StoredPart(4, "d", 6 * MB));
        db.update("UPDATE online_class_recordings SET last_activity_at = now() - interval '3 minutes'");
        service.clearSilentNotices();
        assertThat(notice()).isEqualTo(ClassFeatureState.INACTIVE);
        assertThat(service.finishAbandoned()).as("the browser may still come back").isZero();

        db.update("UPDATE online_class_recordings SET last_activity_at = now() - interval '13 hours'");
        assertThat(service.finishAbandoned()).isEqualTo(1);
        OnlineClassRecording saved = recordings.findById(started.recordingId()).orElseThrow();
        assertThat(saved.isIncomplete()).isTrue();
        assertThat(saved.getByteSize()).isEqualTo(12 * MB);

        db.update("UPDATE online_class_recordings SET delete_after = now() - interval '1 minute'");
        assertThat(retention.sweepRecordings().recordingsDeleted()).isEqualTo(1);
        assertThat(service.settings(teacher).usedBytes()).isZero();
    }
}
