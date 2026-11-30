package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;

class MorningWorkbookPreviewControllerTest {
    @Test void readsPrivateDocumentThroughSelectedTeacherScope() {
        var admin = new AuthenticatedUser(UUID.randomUUID(),"admin@example.test",Role.ADMIN);
        var teacher = new AuthenticatedUser(UUID.randomUUID(),"teacher@example.test",Role.TEACHER);
        UUID pupil = UUID.randomUUID();
        var access = mock(McpAccessService.class);
        var workbooks = mock(PersonalLessonWorkbookService.class);
        var answers = mock(PersonalLessonAnswersService.class);
        when(access.requireTeacher(admin,teacher.id())).thenReturn(teacher);
        when(access.asTeacher(eq(admin),eq(teacher),any())).thenAnswer(call -> ((Supplier<?>)call.getArgument(2)).get());
        when(workbooks.workbook(teacher,"lesson",pupil)).thenReturn(Optional.of(new byte[]{1,2,3}));
        when(answers.answers(teacher,"lesson",pupil)).thenReturn(Optional.of(new byte[]{4,5}));
        var controller = new MorningWorkbookPreviewController(access,workbooks,answers);
        assertThat(controller.material(admin,teacher.id(),"lesson",pupil,"workbook").getBody()).isEqualTo(new byte[]{1,2,3});
        assertThat(controller.material(admin,teacher.id(),"lesson",pupil,"answers").getBody()).isEqualTo(new byte[]{4,5});
    }
    @Test void foreignTeacherCannotReachDocuments() {
        var caller = new AuthenticatedUser(UUID.randomUUID(),"teacher@example.test",Role.TEACHER);
        var target = UUID.randomUUID();
        var access = mock(McpAccessService.class);
        var workbooks = mock(PersonalLessonWorkbookService.class);
        var answers = mock(PersonalLessonAnswersService.class);
        when(access.requireTeacher(caller,target)).thenThrow(new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN));
        var controller = new MorningWorkbookPreviewController(access,workbooks,answers);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> controller.material(caller,target,"lesson",UUID.randomUUID(),"answers"))
            .isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
        verifyNoInteractions(workbooks,answers);
    }
}
