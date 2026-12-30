package com.mcschool.flashcard.product;

import java.util.List;
import org.springframework.util.AntPathMatcher;

/**
 * The API surface Stundo exposes. Stundo is the core only: pupils and groups (teacher and
 * pupil logins), the site's own schedule, the online lesson with its board and video
 * recording, homework, and the lesson and workbook history. Everything else (parents, AI,
 * transcription, Google Calendar and Drive, skills, leads, school admin) stays closed, and a
 * new endpoint is closed until it is added here on purpose.
 */
final class StundoApiPolicy {

    private static final AntPathMatcher PATHS = new AntPathMatcher();

    private static final List<String> ALLOWED = List.of(
            "/api/v1/auth/**",
            "/api/v1/users/me",
            "/api/v1/users/me/**",
            "/api/v1/public/product",
            "/api/v1/public/homework-files/**",
            "/api/v1/students",
            "/api/v1/students/**",
            "/api/v1/groups",
            "/api/v1/groups/**",
            "/api/v1/lessons",
            "/api/v1/lessons/**",
            "/api/v1/student/lessons",
            "/api/v1/student/lessons/**",
            "/api/v1/online-classes/**",
            // Google sends a teacher back here after connecting a Drive for lesson recordings.
            "/api/v1/google-calendar/oauth/callback",
            "/api/v1/lesson-board/**",
            "/api/v1/lesson-preparations/**",
            "/api/v1/teacher/students/*/lesson-history/**",
            "/api/v1/homeworks/**",
            "/api/v1/study/homeworks",
            "/api/v1/study/homeworks/**",
            "/api/v1/push/**",
            "/api/v1/mobile-push/**");

    /** Inside the allowed areas, the parts that belong to removed features. */
    private static final List<String> DENIED = List.of(
            "/api/v1/students/*/parent",
            "/api/v1/students/*/parents/**",
            "/api/v1/students/*/messages/**",
            "/api/v1/students/*/chatgpt-project",
            "/api/v1/students/*/drive-folder/**",
            "/api/v1/students/*/drive-folder",
            "/api/v1/students/*/homework-drive-folder/**",
            "/api/v1/students/*/homework-drive-folder",
            "/api/v1/students/*/transcript-drive-folder/**",
            "/api/v1/students/*/transcript-drive-folder",
            "/api/v1/students/*/review-history",
            "/api/v1/students/*/test-review-reminder",
            "/api/v1/students/*/make-one-card-due-today",
            "/api/v1/students/*/homework-checks",
            "/api/v1/students/*/skills/**",
            "/api/v1/homeworks/*/check",
            "/api/v1/lessons/*/homework-stats",
            "/api/v1/online-classes/*/kolin/**",
            "/api/v1/online-classes/*/kolyn/**",
            "/api/v1/online-classes/*/completed-lesson-report/**",
            "/api/v1/online-classes/*/completed-lesson-report",
            "/api/v1/online-classes/*/skill-review/**",
            "/api/v1/online-classes/*/skill-review",
            "/api/v1/online-classes/*/post-lesson-homework/**",
            "/api/v1/online-classes/*/post-lesson-homework",
            "/api/v1/online-classes/*/transcription/**",
            "/api/v1/online-classes/*/transcription",
            "/api/v1/online-classes/*/transcript-segments",
            "/api/v1/online-classes/*/transcript/**",
            "/api/v1/online-classes/*/transcript",
            "/api/v1/lesson-preparations/*/transcript",
            "/api/v1/lesson-preparations/*/transcript-text",
            "/api/v1/lesson-preparations/*/drive-archive",
            "/api/v1/lesson-preparations/*/homework-series",
            "/api/v1/lesson-preparations/*/page-solutions/**",
            "/api/v1/lesson-preparations/*/page-solutions");

    private StundoApiPolicy() {
    }

    static boolean allows(String path) {
        if (!path.startsWith("/api/")) return true;
        for (String denied : DENIED) {
            if (PATHS.match(denied, path)) return false;
        }
        for (String allowed : ALLOWED) {
            if (PATHS.match(allowed, path)) return true;
        }
        return false;
    }
}
