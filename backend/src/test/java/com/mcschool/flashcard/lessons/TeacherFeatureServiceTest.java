package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class TeacherFeatureServiceTest {
    private static final UUID OWNER = WorkbookPageSolutionService.OWNER_ID;
    private static final UUID OTHER = UUID.randomUUID();
    private static final String F = TeacherFeatureService.WORKBOOK_AUTO_SOLUTIONS;

    @AfterEach
    void reset() { WorkbookPageSolutionService.useFeatures(null); }

    @Test
    void withoutARowOnlyTheOwnerAccountHasThePilot() {
        JdbcTemplate db = mock(JdbcTemplate.class);
        when(db.queryForList(anyString(), eq(Boolean.class), any(), any())).thenReturn(List.of());
        new TeacherFeatureService(db);
        assertThat(WorkbookPageSolutionService.enabledFor(OWNER)).isTrue();
        assertThat(WorkbookPageSolutionService.enabledFor(OTHER)).isFalse();
        assertThat(WorkbookPageSolutionService.enabledFor(null)).isFalse();
    }

    @Test
    void homeworkAutoCheckStartsForTheOwnerAccountOnly() {
        JdbcTemplate db = mock(JdbcTemplate.class);
        when(db.queryForList(anyString(), eq(Boolean.class), any(), any())).thenReturn(List.of());
        var features = new TeacherFeatureService(db);
        assertThat(features.enabled(OWNER, TeacherFeatureService.HOMEWORK_AUTO_CHECK)).isTrue();
        assertThat(features.enabled(OTHER, TeacherFeatureService.HOMEWORK_AUTO_CHECK)).isFalse();
    }

    @Test
    void aRowTurnsThePilotOnOrOffForOneTeacherId() {
        JdbcTemplate db = mock(JdbcTemplate.class);
        when(db.queryForList(anyString(), eq(Boolean.class), eq(OTHER), eq(F))).thenReturn(List.of(true));
        when(db.queryForList(anyString(), eq(Boolean.class), eq(OWNER), eq(F))).thenReturn(List.of(false));
        TeacherFeatureService features = new TeacherFeatureService(db);
        assertThat(features.enabled(OTHER, F)).isTrue();
        assertThat(features.enabled(OWNER, F)).isFalse();
        assertThat(WorkbookPageSolutionService.enabledFor(OTHER)).isTrue();
    }

    @Test
    void withoutTheServiceTheOwnerDefaultApplies() {
        assertThat(WorkbookPageSolutionService.enabledFor(OWNER)).isTrue();
        assertThat(WorkbookPageSolutionService.enabledFor(OTHER)).isFalse();
    }

    @Test
    void unknownFeaturesAreRefused() {
        TeacherFeatureService features = new TeacherFeatureService(mock(JdbcTemplate.class));
        assertThatThrownBy(() -> features.set(OTHER, "SOMETHING", true)).isInstanceOf(IllegalArgumentException.class);
    }
}
