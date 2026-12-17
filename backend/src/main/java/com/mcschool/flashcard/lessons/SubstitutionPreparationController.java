package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class SubstitutionPreparationController {
    private final SubstitutionPreparationAccess access;
    public SubstitutionPreparationController(SubstitutionPreparationAccess access) {
        this.access = access;
    }
    public record GrantRequest(@NotNull UUID substituteTeacherId) {}

    @GetMapping("/admin/teachers/{sourceTeacherId}/lessons/{eventId}/substitution-preparation")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<SubstitutionPreparationAccess.Assignment> get(
            @AuthenticationPrincipal AuthenticatedUser admin, @PathVariable UUID sourceTeacherId,
            @PathVariable String eventId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(access.get(admin, sourceTeacherId, eventId).orElse(null));
    }

    @PutMapping("/admin/teachers/{sourceTeacherId}/lessons/{eventId}/substitution-preparation")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<SubstitutionPreparationAccess.Assignment> grant(
            @AuthenticationPrincipal AuthenticatedUser admin, @PathVariable UUID sourceTeacherId,
            @PathVariable String eventId, @Valid @RequestBody GrantRequest body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(access.grant(admin, sourceTeacherId, eventId, body.substituteTeacherId()));
    }

    @DeleteMapping("/admin/teachers/{sourceTeacherId}/lessons/{eventId}/substitution-preparation")
    @PreAuthorize("hasRole('ADMIN')")
    public void revoke(@AuthenticationPrincipal AuthenticatedUser admin,
                       @PathVariable UUID sourceTeacherId, @PathVariable String eventId) {
        access.revoke(admin, sourceTeacherId, eventId);
    }

    @GetMapping("/teacher/substitution-preparations")
    @PreAuthorize("hasRole('TEACHER')")
    public List<SubstitutionPreparationAccess.Assignment> list(
            @AuthenticationPrincipal AuthenticatedUser teacher) {
        return access.list(teacher);
    }

    @GetMapping("/teacher/substitution-preparations/outgoing")
    @PreAuthorize("hasRole('TEACHER')")
    public List<SubstitutionPreparationAccess.Assignment> outgoing(
            @AuthenticationPrincipal AuthenticatedUser teacher) { return access.outgoing(teacher); }
}
