package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Live homework counts for the pupils of one lesson. Read-only. */
@RestController
@RequestMapping("/api/v1/lessons")
@PreAuthorize("hasRole('TEACHER')")
public class LessonHomeworkStatsController {
    private final LessonHomeworkStatsService service;

    public LessonHomeworkStatsController(LessonHomeworkStatsService service) {
        this.service = service;
    }

    @GetMapping("/{eventId}/homework-stats")
    public LessonHomeworkStatsService.Stats stats(
            @AuthenticationPrincipal AuthenticatedUser teacher, @PathVariable String eventId) {
        return service.forLesson(teacher, eventId);
    }
}
