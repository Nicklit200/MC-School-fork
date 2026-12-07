package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.skills.SkillProgressShareService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/trial-invitations/{eventId}/report")
@PreAuthorize("hasRole('TEACHER')")
public class TrialLessonReportController {
    private final TrialLessonReportService reports;

    public TrialLessonReportController(TrialLessonReportService reports) {
        this.reports = reports;
    }

    public record GradeRequest(@NotNull @Min(1) @Max(13) Integer grade) {}

    @GetMapping
    public ResponseEntity<TrialLessonReportService.Report> report(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(reports.report(caller, eventId));
    }

    @PutMapping("/grade")
    public ResponseEntity<TrialLessonReportService.Report> grade(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId,
            @Valid @RequestBody GradeRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(reports.changeGrade(caller, eventId, request.grade()));
    }

    @PostMapping("/parent-share")
    public ResponseEntity<SkillProgressShareService.ShareToken> parentShare(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(reports.parentShare(caller, eventId));
    }
}
