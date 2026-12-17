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

    @org.junit.jupiter.api.BeforeEach
    void withoutFeatureTable() { WorkbookPageSolutionService.useFeatures(null); }

    @Test void onlyTheOwnerAccountMayUseIt() {
        var other = new AuthenticatedUser(UUID.randomUUID(), "t@example.test", Role.TEACHER);
        assertThatThrownBy(() -> service.save(other, "event", new WorkbookPageSolutionService.SaveRequest(null, List.of(page(1, "x")))))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("not enabled for this teacher");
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
        assertThatThrownBy(() -> WorkbookPageSolutionService.validate(List.of(page(2, "x".repeat(WorkbookPageSolutionService.MAX_TEXT + 1)))))
                .hasMessageContaining("longer");
    }

    @Test void emptySaveIsRejectedBeforeAnyWrite() {
        var owner = new AuthenticatedUser(AiLessonPilotService.PILOT_TEACHER_ID, "o@example.test", Role.TEACHER);
        assertThatThrownBy(() -> service.save(owner, "event", new WorkbookPageSolutionService.SaveRequest(null, List.of())))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(db);
    }

    @Test void appendKeepsEarlierPagesAndShiftsDraftPages() {
        // Семён: 5 existing pages with solutions, a new 3 page draft is appended behind them.
        var before = List.of(page(1, "p1"), page(5, "p5"));
        var draft = List.of(page(1, "d1"), page(3, "d3"));
        var combined = WorkbookPageSolutionService.afterAppend(before, 5, 3, draft);
        assertThat(combined).extracting(WorkbookPageSolutionService.PageSolution::pageNumber).containsExactly(1, 5, 6, 8);
        assertThat(combined).extracting(WorkbookPageSolutionService.PageSolution::text).containsExactly("p1", "p5", "d1", "d3");
    }

    @Test void appendWithoutDraftSolutionsStillKeepsEarlierPages() {
        var combined = WorkbookPageSolutionService.afterAppend(List.of(page(2, "p2"), page(7, "stale")), 5, 2, null);
        assertThat(combined).extracting(WorkbookPageSolutionService.PageSolution::pageNumber).containsExactly(2);
    }

    @Test void draftPageNumbersMustBelongToTheDraft() {
        assertThatThrownBy(() -> WorkbookPageSolutionService.afterAppend(List.of(), 5, 3, List.of(page(4, "x"))))
                .hasMessageContaining("1..3");
        assertThatThrownBy(() -> WorkbookPageSolutionService.afterAppend(List.of(), 0, 3, List.of(page(1, " "))))
                .hasMessageContaining("no text");
    }

    @Test void mcpPageSolutionsAreParsedStrictly() {
        assertThat(MindcraftiMcpController.pageSolutions(null)).isNull();
        var parsed = MindcraftiMcpController.pageSolutions(List.of(java.util.Map.of("pageNumber", 2, "text", "✅ Ответ: $\\frac{1}{2}$")));
        assertThat(parsed).containsExactly(page(2, "✅ Ответ: $\\frac{1}{2}$"));
        assertThatThrownBy(() -> MindcraftiMcpController.pageSolutions(List.of(java.util.Map.of("pageNumber", 1.5, "text", "x"))))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> MindcraftiMcpController.pageSolutions(List.of(java.util.Map.of("pageNumber", 1, "text", "x", "extra", 1))))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> MindcraftiMcpController.pageSolutions("nope")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test void receiptDigestChangesWithTheSolutions() {
        String a = PersonalWorkbookDraftService.solutionsDigest(List.of(page(1, "a")));
        assertThat(a).hasSize(64).isEqualTo(PersonalWorkbookDraftService.solutionsDigest(List.of(page(1, "a"))));
        assertThat(PersonalWorkbookDraftService.solutionsDigest(List.of(page(1, "b")))).isNotEqualTo(a);
    }
}
