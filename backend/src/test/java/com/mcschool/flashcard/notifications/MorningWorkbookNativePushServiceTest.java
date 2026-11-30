package com.mcschool.flashcard.notifications;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserStatus;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MorningWorkbookNativePushServiceTest {
    private User account(UUID id, Role role, boolean archived) {
        User user = mock(User.class);
        when(user.getId()).thenReturn(id);
        when(user.getRole()).thenReturn(role);
        when(user.getStatus()).thenReturn(UserStatus.ACTIVE);
        when(user.isArchived()).thenReturn(archived);
        return user;
    }
    @Test void sendsOnlyToLessonTeacherAndActiveAdministrators() {
        UUID teacher = UUID.randomUUID();
        assertThat(MorningWorkbookNativePushService.eligible(account(teacher,Role.TEACHER,false),teacher)).isTrue();
        assertThat(MorningWorkbookNativePushService.eligible(account(UUID.randomUUID(),Role.ADMIN,false),teacher)).isTrue();
        assertThat(MorningWorkbookNativePushService.eligible(account(UUID.randomUUID(),Role.ADMIN,true),teacher)).isFalse();
        assertThat(MorningWorkbookNativePushService.eligible(account(UUID.randomUUID(),Role.TEACHER,false),teacher)).isFalse();
        assertThat(MorningWorkbookNativePushService.eligible(account(UUID.randomUUID(),Role.PARENT,false),teacher)).isFalse();
    }
    @Test void notificationLinksToAuthenticatedPersonalPdfViewer() {
        UUID teacher = UUID.randomUUID();
        assertThat(MorningWorkbookNativePushService.previewPath(teacher,"local-lesson")).isEqualTo("/lesson-workbook-preview/"+teacher+"/local-lesson");
    }
}
