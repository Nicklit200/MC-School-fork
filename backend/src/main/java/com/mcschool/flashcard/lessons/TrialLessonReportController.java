package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.skills.SkillProgressShareService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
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
    public record ManualRequest(@NotBlank @Size(min = 2, max = 80) String name,
                                @NotNull @Min(1) @Max(13) Integer grade) {}
    public record ManualSkillRequest(@NotBlank @Size(max = 128) String boardId,
                                     @NotBlank @Size(max = 128) String skillId,
                                     @NotNull @Min(0) @Max(100) Integer mastery,
                                     @NotBlank @Size(max = 1200) String explanation,
                                     @NotBlank @Pattern(regexp = "[A-Za-z0-9_.:-]{8,128}") String observationKey) {}
    public record ParentLink(String parentSharePath) {}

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

    @PostMapping("/manual")
    public ResponseEntity<TrialLessonReportService.Report> createManual(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId,
            @Valid @RequestBody ManualRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(reports.createManual(caller, eventId, request.name(), request.grade()));
    }

    @GetMapping("/manual/skills")
    public ResponseEntity<TrialLessonReportService.ManualSkills> manualSkills(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(reports.manualSkills(caller, eventId));
    }

    @PutMapping("/manual/skill")
    public ResponseEntity<TrialLessonReportService.Report> saveManualSkill(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId,
            @Valid @RequestBody ManualSkillRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(reports.saveManualSkill(caller, eventId, request.boardId(), request.skillId(),
                        request.mastery(), request.explanation(), request.observationKey()));
    }

    // Connector-safe mutation result: the bearer link is not stored in a durable receipt.
    @PostMapping("/parent-share/enable")
    public ResponseEntity<Void> enableParentLink(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId) {
        reports.parentShare(caller, eventId);
        return ResponseEntity.noContent().build();
    }

    // Authorized staff can read the deliberately shareable, read-only parent link.
    @GetMapping("/parent-share/link")
    public ResponseEntity<ParentLink> parentLink(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new ParentLink(reports.parentLink(caller, eventId)));
    }

    @DeleteMapping("/parent-share")
    public ResponseEntity<Void> revokeParentLink(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId) {
        reports.revokeParentLink(caller, eventId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/parent-share")
    public ResponseEntity<SkillProgressShareService.ShareToken> parentShare(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable String eventId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(reports.parentShare(caller, eventId));
    }
}
