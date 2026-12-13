package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import jakarta.validation.Valid;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * Generated apps. Teacher endpoints manage private drafts. The source endpoint also serves admitted
 * pupils, but only for a version that the teacher placed on a board they may open.
 */
@RestController
@RequestMapping("/api/v1/online-classes/{classId}")
@PreAuthorize("hasAnyRole('TEACHER', 'STUDENT')")
public class KolinGeneratedAppController {
    private final KolinGeneratedAppService apps;
    public KolinGeneratedAppController(KolinGeneratedAppService apps) { this.apps = apps; }

    @GetMapping("/generated-apps/versions/{versionId}/source")
    public ResponseEntity<Map<String,Object>> source(@AuthenticationPrincipal AuthenticatedUser caller,
            @PathVariable UUID classId, @PathVariable UUID versionId) {
        // Immutable per version id, but private: never a shared cache.
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header("X-Content-Type-Options", "nosniff")
                .body(apps.source(caller, classId, versionId));
    }

    @PreAuthorize("hasRole('TEACHER')")
    @GetMapping("/kolin/apps/versions/{versionId}")
    public ResponseEntity<Map<String,Object>> info(@AuthenticationPrincipal AuthenticatedUser caller,
            @PathVariable UUID classId, @PathVariable UUID versionId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(apps.info(caller, classId, versionId));
    }

    @PreAuthorize("hasRole('TEACHER')")
    @PostMapping("/kolin/apps/versions/{versionId}/validation")
    public Map<String,Object> validation(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
            @PathVariable UUID versionId, @Valid @RequestBody KolinGeneratedAppService.ValidationReport report) {
        return apps.reportValidation(caller, classId, versionId, report);
    }

    /** Visual self-check of a ready draft: the teacher's browser sends one picture of it. */
    @PreAuthorize("hasRole('TEACHER')")
    @PostMapping("/kolin/apps/versions/{versionId}/review")
    public Map<String,Object> review(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
            @PathVariable UUID versionId, @Valid @RequestBody KolinGeneratedAppService.ReviewRequest request) {
        return apps.review(caller, classId, versionId, request);
    }

    @PreAuthorize("hasRole('TEACHER')")
    @PostMapping("/kolin/apps/versions/{versionId}/placements")
    public Map<String,Object> place(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
            @PathVariable UUID versionId, @Valid @RequestBody KolinGeneratedAppService.PlacementRequest request) {
        return apps.place(caller, classId, versionId, request);
    }

    @PreAuthorize("hasRole('TEACHER')")
    @GetMapping("/kolin/apps/usage")
    public ResponseEntity<KolinGeneratedAppStore.UsageTotals> usage(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(apps.usage(caller, classId));
    }
}
