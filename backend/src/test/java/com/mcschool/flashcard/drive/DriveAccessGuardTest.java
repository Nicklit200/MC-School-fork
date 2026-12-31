package com.mcschool.flashcard.drive;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.drive.dto.DriveItemResponse;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** School drive with the folders of two teachers: Anna / pupil / file-a and Boris / pupil / file-b. */
class DriveAccessGuardTest {
    private final GoogleDriveService drive = mock(GoogleDriveService.class);
    private final UserRepository users = mock(UserRepository.class);
    private final GoogleDriveStructureService structure = new GoogleDriveStructureService(drive, users);
    private final DriveAccessGuard guard = new DriveAccessGuard(drive, structure);
    private final GoogleDriveController controller = new GoogleDriveController(drive, structure, guard);
    private final User anna = User.activeTeacher("Anna", null, "anna", "x");
    private final AuthenticatedUser teacher = new AuthenticatedUser(anna.getId(), null, Role.TEACHER);

    @BeforeEach
    void folders() {
        when(users.findById(anna.getId())).thenReturn(Optional.of(anna));
        when(drive.listSharedDrives()).thenReturn(List.of(new DriveItemResponse("school", "School")));
        when(drive.listFolders("school", null)).thenReturn(List.of(new DriveItemResponse("root-a", "Anna"), new DriveItemResponse("root-b", "Boris")));
        when(drive.getParentIds("root-a")).thenReturn(List.of("school"));
        when(drive.getParentIds("root-b")).thenReturn(List.of("school"));
        when(drive.getParentIds("pupil-a")).thenReturn(List.of("root-a"));
        when(drive.getParentIds("pupil-b")).thenReturn(List.of("root-b"));
        when(drive.getParentIds("file-a")).thenReturn(List.of("pupil-a"));
        when(drive.getParentIds("file-b")).thenReturn(List.of("pupil-b"));
        when(drive.downloadFile("file-a")).thenReturn(new byte[] {1});
    }

    @Test
    void aTeacherReachesTheirOwnFolderOnly() {
        assertThat(controller.listFolders(teacher, "school", null)).extracting(DriveItemResponse::id).containsExactly("root-a");
        assertThat(controller.listPdfFiles(teacher, "school", "school")).isEmpty();
        assertThat(controller.download(teacher, "file-a", "a.pdf").getBody()).hasSize(1);
        for (String foreign : List.of("file-b", "pupil-b", "root-b", "school", "unknown")) {
            assertThatThrownBy(() -> controller.download(teacher, foreign, "x.pdf")).isInstanceOf(ResourceNotFoundException.class);
            verify(drive, never()).downloadFile(foreign);
        }
        assertThatThrownBy(() -> controller.listFolders(teacher, "school", "root-b")).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> controller.upload(teacher, "pupil-b", null)).isInstanceOf(ResourceNotFoundException.class);
        verify(drive, never()).createFolder("school", "Anna");
    }

    @Test
    void administratorsAndTheSchoolOwnerReachEverything() {
        assertThatCode(() -> guard.require(new AuthenticatedUser(java.util.UUID.randomUUID(), null, Role.ADMIN), "file-b")).doesNotThrowAnyException();
        assertThatCode(() -> guard.require(new AuthenticatedUser(FullVersionTeachers.OWNER, null, Role.TEACHER), "file-b")).doesNotThrowAnyException();
        assertThat(DriveAccessGuard.as(true, () -> guard.mayUse(anna.getId(), "file-b"))).isTrue();
        assertThat(DriveAccessGuard.as(true, () -> DriveAccessGuard.as(false, () -> guard.mayUse(anna.getId(), "file-b")))).isFalse();
        assertThat(guard.mayUse(anna.getId(), "file-b")).as("the wider rights end with the call").isFalse();
    }
}
