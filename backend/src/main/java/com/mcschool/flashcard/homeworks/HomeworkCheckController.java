package com.mcschool.flashcard.homeworks;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** AI checks of handed-in homework, for the pupil's own teacher. */
@RestController
@RequestMapping("/api/v1")
public class HomeworkCheckController {
    private final HomeworkAutoCheckService checks;

    public HomeworkCheckController(HomeworkAutoCheckService checks) {
        this.checks = checks;
    }

    @GetMapping("/students/{studentId}/homework-checks")
    @PreAuthorize("hasRole('TEACHER')")
    public Map<String, Object> list(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID studentId) {
        boolean enabled = checks.enabledFor(caller.id());
        List<HomeworkAutoCheckService.Check> rows = enabled ? checks.checksFor(caller.id(), studentId) : List.of();
        return Map.of("enabled", enabled, "checks", rows);
    }

    @PostMapping("/homeworks/{homeworkId}/check")
    @PreAuthorize("hasRole('TEACHER')")
    public HomeworkAutoCheckService.Check check(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID homeworkId) {
        return checks.requestCheck(caller.id(), homeworkId);
    }

    /** The teacher writes the check by hand (fallback to the AI check). */
    @PutMapping("/homeworks/{homeworkId}/check")
    @PreAuthorize("hasRole('TEACHER')")
    public HomeworkAutoCheckService.Check save(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID homeworkId,
                                               @Valid @RequestBody HomeworkAutoCheckService.ManualCheck request) {
        return checks.saveManual(caller.id(), homeworkId, request);
    }
}
