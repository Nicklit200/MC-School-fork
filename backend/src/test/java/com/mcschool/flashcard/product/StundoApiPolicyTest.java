package com.mcschool.flashcard.product;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class StundoApiPolicyTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "/api/v1/auth/login",
            "/api/v1/users/me",
            "/api/v1/students",
            "/api/v1/students/7b8d/homeworks",
            "/api/v1/groups/9",
            "/api/v1/lessons/groups",
            "/api/v1/lessons/series",
            "/api/v1/student/lessons",
            "/api/v1/online-classes/42/start",
            "/api/v1/online-classes/42/recordings/start",
            "/api/v1/online-classes/recording-settings/drive",
            "/api/v1/google-calendar/oauth/callback",
            "/api/v1/lesson-board/42/pages",
            "/api/v1/lesson-preparations/ev1/workbook",
            "/api/v1/teacher/students/s1/lesson-history/t1/e1",
            "/api/v1/homeworks/h1/submission",
            "/api/v1/study/homeworks/h1/submit-files",
            "/api/v1/public/product",
            "/assets/index.js"})
    void coreStaysOpen(String path) {
        assertTrue(StundoApiPolicy.allows(path), path);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "/api/v1/parents",
            "/api/v1/parent/children/s1/skills",
            "/api/v1/students/s1/parent",
            "/api/v1/students/s1/messages",
            "/api/v1/ai-pilot/run",
            "/api/v1/online-classes/42/kolin/messages",
            "/api/v1/online-classes/42/transcription/start",
            "/api/v1/online-classes/42/transcript-segments",
            "/api/v1/online-classes/42/completed-lesson-report",
            "/api/v1/homeworks/h1/check",
            "/api/v1/google-calendar/connection",
            "/api/v1/drive/files",
            "/api/v1/skill-boards",
            "/api/v1/admin/trial-leads",
            "/api/v1/school-prompts",
            "/api/v1/mcp/tools",
            "/api/v1/racer/garage",
            "/api/v1/study/cards",
            "/api/v1/something-new"})
    void removedFeaturesAreClosed(String path) {
        assertFalse(StundoApiPolicy.allows(path), path);
    }

    /** Stundo is the base mode: nothing that spends AI tokens is reachable. */
    @ParameterizedTest
    @ValueSource(strings = {
            "/api/v1/mcp",
            "/api/v1/ai-pilot/run",
            "/api/v1/workbook-drafts/d1",
            "/api/v1/morning-workbook/students/s1",
            "/api/v1/online-classes/42/kolin/voice",
            "/api/v1/online-classes/42/kolin/apps/versions/1/review",
            "/api/v1/online-classes/42/kolin/page-analyses",
            "/api/v1/online-classes/42/post-lesson-homework",
            "/api/v1/online-classes/42/skill-review",
            "/api/v1/lesson-preparations/ev1/page-solutions",
            "/api/v1/lesson-preparations/ev1/homework-series",
            "/api/v1/homeworks/h1/check",
            "/api/v1/skill-boards/students",
            "/api/v1/school-assessments",
            "/api/v1/parents",
            "/api/v1/teacher-help/articles"})
    void nothingThatSpendsTokensIsOpen(String path) {
        assertFalse(StundoApiPolicy.allows(path), path);
    }
}
