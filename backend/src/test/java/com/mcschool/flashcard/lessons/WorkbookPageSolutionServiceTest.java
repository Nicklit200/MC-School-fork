package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

class WorkbookPageSolutionServiceTest {
    private final JdbcTemplate db = mock(JdbcTemplate.class);
    private final WorkbookPageSolutionService service = new WorkbookPageSolutionService(db,
            mock(PersonalLessonWorkbookRepository.class), mock(PersonalLessonWorkbookService.class));
    private static WorkbookPageSolutionService.PageSolution page(int n, String text) {
        return new WorkbookPageSolutionService.PageSolution(n, text);
    }

    @Test void onlyTheOwnerAccountMayUseIt() {
        var other = new AuthenticatedUser(UUID.randomUUID(), "t@example.test", Role.TEACHER);
        assertThatThrownBy(() -> service.save(other, "event", new WorkbookPageSolutionService.SaveRequest(null, List.of(page(1, "x")))))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("owner");
        assertThatThrownBy(() -> service.get(other, "event", null)).isInstanceOf(ResponseStatusException.class);
        assertThat(service.forLesson(other.id(), "event", UUID.randomUUID())).isEmpty();
        assertThat(WorkbookPageSolutionService.enabledFor(AiLessonPilotService.PILOT_TEACHER_ID)).isTrue();
        verifyNoInteractions(db);
    }

    @Test void pagesAreTrimmedSortedAndValidated() {
        var clean = WorkbookPageSolutionService.validate(List.of(page(3, "  c  "), page(1, "a")));
        assertThat(clean).extracting(WorkbookPageSolutionService.PageSolution::pageNumber).containsExactly(1, 3);
        assertThat(clean.get(1).text()).isEqualTo("c");
        assertThatThrownBy(() -> WorkbookPageSolutionService.validate(List.of(page(1, "a"), page(1, "b"))))
                .hasMessageContaining("Duplicate");
        assertThatThrownBy(() -> WorkbookPageSolutionService.validate(List.of(page(0, "a")))).hasMessageContaining("pageNumber");
        assertThatThrownBy(() -> WorkbookPageSolutionService.validate(List.of(page(2, " ")))).hasMessageContaining("no text");
        assertThatThrownBy(() -> WorkbookPageSolutionService.validate(List.of(page(2, "x".repeat(12_001)))))
                .hasMessageContaining("longer");
    }

    @Test void emptySaveIsRejectedBeforeAnyWrite() {
        var owner = new AuthenticatedUser(AiLessonPilotService.PILOT_TEACHER_ID, "o@example.test", Role.TEACHER);
        assertThatThrownBy(() -> service.save(owner, "event", new WorkbookPageSolutionService.SaveRequest(null, List.of())))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(db);
    }
}
