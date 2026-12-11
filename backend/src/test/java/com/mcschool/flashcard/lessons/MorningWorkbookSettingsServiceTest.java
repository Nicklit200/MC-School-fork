package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.web.server.ResponseStatusException;

class MorningWorkbookSettingsServiceTest {
    private final JdbcTemplate db = mock(JdbcTemplate.class);
    private final MorningWorkbookSettingsService service = new MorningWorkbookSettingsService(db);

    @Test void onlyTeachersMayReadOrChangeTheSwitch() {
        var student = new AuthenticatedUser(UUID.randomUUID(), "s@example.test", Role.STUDENT);
        assertThatThrownBy(() -> service.list(student)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.update(student, UUID.randomUUID(),
                new MorningWorkbookSettingsService.UpdateRequest(false))).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(db);
    }

    @Test void updateRequiresAnExplicitValue() {
        var teacher = new AuthenticatedUser(UUID.randomUUID(), "t@example.test", Role.TEACHER);
        assertThatThrownBy(() -> service.update(teacher, UUID.randomUUID(),
                new MorningWorkbookSettingsService.UpdateRequest(null))).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(db);
    }

    @Test void foreignPupilIsNotFoundAndNothingIsWritten() {
        var teacher = new AuthenticatedUser(UUID.randomUUID(), "t@example.test", Role.TEACHER);
        // The mocked query returns no row: the pupil does not belong to this teacher.
        assertThatThrownBy(() -> service.update(teacher, UUID.randomUUID(),
                new MorningWorkbookSettingsService.UpdateRequest(false))).isInstanceOf(ResponseStatusException.class);
        verify(db, never()).update(anyString(), any(Object[].class));
    }

    @Test void emptyRosterNeedsNoQuery() {
        assertThat(service.autoDisabled(List.of())).isEmpty();
        verify(db, never()).query(anyString(), any(RowCallbackHandler.class), any(Object[].class));
    }
}
