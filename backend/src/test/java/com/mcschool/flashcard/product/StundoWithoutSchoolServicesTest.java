package com.mcschool.flashcard.product;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import com.mcschool.flashcard.drive.GoogleDriveService;
import com.mcschool.flashcard.drive.GoogleDriveStructureService;
import com.mcschool.flashcard.groups.StudentGroup;
import com.mcschool.flashcard.groups.StudentGroupMemberRepository;
import com.mcschool.flashcard.homeworks.HomeworkDriveExportService;
import com.mcschool.flashcard.homeworks.HomeworkRepository;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.ObjectMapper;

/**
 * The service for independent teachers runs without the school's Google account. Adding a
 * pupil or a group there once answered 500 because it tried to create Drive folders.
 */
class StundoWithoutSchoolServicesTest {

    private final GoogleDriveService drive = mock(GoogleDriveService.class);
    private final UserRepository users = mock(UserRepository.class);

    private GoogleDriveStructureService structure(ProductMode mode) {
        return new GoogleDriveStructureService(drive, users, new ProductProperties(mode));
    }

    @Test
    void pupilsAndGroupsGetNoDriveFoldersInTheService() {
        GoogleDriveStructureService service = structure(ProductMode.STUNDO);
        User teacher = User.activeTeacher("Anna Lehrer", "anna@example.com", null, "hash");
        User pupil = User.managedStudent("Max Muster", teacher);
        StudentGroup group = StudentGroup.create(teacher, "Group 1");

        assertThat(service.enabled()).isFalse();
        service.provisionIndividualStudent(teacher, pupil);
        service.provisionGroup(teacher, group);
        service.provisionGroupMember(teacher, group, pupil);

        verifyNoInteractions(drive);
        assertThat(pupil.getGoogleDriveHomeworkFolderId()).isNull();
    }

    @Test
    void theSchoolKeepsItsDriveFolders() {
        assertThat(structure(ProductMode.SCHOOL).enabled()).isTrue();
        assertThat(new GoogleDriveStructureService(drive).enabled()).isTrue();
        assertThat(new GoogleDriveStructureService(drive, users).enabled()).isTrue();
    }

    @Test
    void submittedHomeworkIsNotExportedToDriveInTheService() {
        HomeworkRepository homeworks = mock(HomeworkRepository.class);
        HomeworkDriveExportService export = new HomeworkDriveExportService(
                homeworks, drive, structure(ProductMode.STUNDO), mock(StudentGroupMemberRepository.class));

        export.exportSubmittedHomework(UUID.randomUUID(), UUID.randomUUID());

        verifyNoInteractions(homeworks, drive);
    }

    @Test
    void aClosedFeatureAnswersNotFoundAndNotUnauthorized() throws Exception {
        ProductAccessFilter filter = new ProductAccessFilter(new ProductProperties(ProductMode.STUNDO), new ObjectMapper());
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/parents");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(404);
        assertThat(response.getContentType()).startsWith("application/json");
        assertThat(response.getContentAsString()).contains("NOT_FOUND");
        // Not sendError: that re-dispatches to /error, which security answers with 401.
        assertThat(response.getErrorMessage()).isNull();
        assertThat(chain.getRequest()).isNull();
    }

    @Test
    void anOpenFeaturePassesAndTheSchoolIsNotFiltered() throws Exception {
        ProductAccessFilter service = new ProductAccessFilter(new ProductProperties(ProductMode.STUNDO), new ObjectMapper());
        MockFilterChain open = new MockFilterChain();
        service.doFilter(new MockHttpServletRequest("GET", "/api/v1/students"), new MockHttpServletResponse(), open);
        assertThat(open.getRequest()).isNotNull();

        ProductAccessFilter school = new ProductAccessFilter(new ProductProperties(ProductMode.SCHOOL), new ObjectMapper());
        MockFilterChain chain = new MockFilterChain();
        MockHttpServletResponse response = new MockHttpServletResponse();
        school.doFilter(new MockHttpServletRequest("GET", "/api/v1/parents"), response, chain);
        assertThat(chain.getRequest()).isNotNull();
        assertThat(response.getStatus()).isEqualTo(200);
    }
}
