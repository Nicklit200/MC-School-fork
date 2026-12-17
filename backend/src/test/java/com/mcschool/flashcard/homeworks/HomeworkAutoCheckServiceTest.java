package com.mcschool.flashcard.homeworks;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mcschool.flashcard.lessons.AiLessonPilotService;
import com.mcschool.flashcard.lessons.TeacherFeatureService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayOutputStream;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.junit.jupiter.api.Test;

class HomeworkAutoCheckServiceTest {
    @Test
    void handedInPagesAreSentAsNumberedImagesUpToTheLimit() throws Exception {
        byte[] pdf;
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            for (int i = 0; i < HomeworkAutoCheckService.MAX_PAGES + 2; i++) document.addPage(new PDPage());
            document.save(out);
            pdf = out.toByteArray();
        }
        var pages = HomeworkAutoCheckService.pages(pdf);
        assertThat(pages).hasSize(HomeworkAutoCheckService.MAX_PAGES);
        assertThat(pages.get(0).get("pageNumber")).isEqualTo(1);
        assertThat((String) pages.get(0).get("imageDataUrl")).startsWith("data:image/jpeg;base64,");
    }

    private static final UUID TEACHER = UUID.randomUUID();
    private static final UUID HOMEWORK = UUID.randomUUID();

    private static HomeworkAutoCheckService service(JdbcTemplate db, boolean enabled) {
        TeacherFeatureService features = mock(TeacherFeatureService.class);
        when(features.enabled(TEACHER, TeacherFeatureService.HOMEWORK_AUTO_CHECK)).thenReturn(enabled);
        return new HomeworkAutoCheckService(db, mock(AiLessonPilotService.class), features, JsonMapper.builder().build());
    }

    private static JdbcTemplate ownedHomework() {
        JdbcTemplate db = mock(JdbcTemplate.class);
        java.util.Map<String, Object> row = new java.util.HashMap<>();
        row.put("submitted_at", null);
        when(db.queryForList(anyString(), eq(HOMEWORK), eq(TEACHER))).thenReturn(List.of(row));
        return db;
    }

    @Test
    void handWrittenTaskListCountsRightAnswersLikeTheAi() {
        JdbcTemplate db = ownedHomework();
        var tasks = List.of(
                new HomeworkAutoCheckService.ManualTask("1", "Степени", "correct", "43", "43", ""),
                new HomeworkAutoCheckService.ManualTask("2", "Степени", "wrong", "-48", "-80", "сложил вместо вычитания"),
                new HomeworkAutoCheckService.ManualTask("3", "Степени", "unreadable", "", "7", ""));
        var check = service(db, true).saveManual(TEACHER, HOMEWORK, new HomeworkAutoCheckService.ManualCheck(null, null, tasks));
        assertThat(check.state()).isEqualTo("READY");
        assertThat(check.source()).isEqualTo("MANUAL");
        assertThat(check.correct()).isEqualTo(1);
        assertThat(check.total()).isEqualTo(2);
        verify(db).update(anyString(), eq(HOMEWORK), eq(1), eq(2), any(), any());
    }

    @Test
    void handWrittenCountsNeedBothNumbersAndAtMostAllRight() {
        var svc = service(ownedHomework(), true);
        assertThat(svc.saveManual(TEACHER, HOMEWORK, new HomeworkAutoCheckService.ManualCheck(3, 4, null)).correct()).isEqualTo(3);
        assertThatThrownBy(() -> svc.saveManual(TEACHER, HOMEWORK, new HomeworkAutoCheckService.ManualCheck(5, 4, null)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> svc.saveManual(TEACHER, HOMEWORK, new HomeworkAutoCheckService.ManualCheck(3, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void otherTeachersCannotWriteChecks() {
        JdbcTemplate db = ownedHomework();
        assertThatThrownBy(() -> service(db, false).saveManual(TEACHER, HOMEWORK, new HomeworkAutoCheckService.ManualCheck(1, 1, null)))
                .isInstanceOf(IllegalArgumentException.class);
        verify(db, never()).update(anyString(), any(Object[].class));
    }
}
