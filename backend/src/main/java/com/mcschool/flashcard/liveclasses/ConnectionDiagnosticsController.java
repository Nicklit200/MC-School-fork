package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/online-classes/{classId}/connection-diagnostics")
@PreAuthorize("hasAnyRole('TEACHER','STUDENT')")
public class ConnectionDiagnosticsController {
    private final ConnectionDiagnosticsService diagnostics;
    public ConnectionDiagnosticsController(ConnectionDiagnosticsService diagnostics) {
        this.diagnostics = diagnostics;
    }
    public record Report(@NotNull UUID eventId, @NotBlank @Size(max=32) String category, @NotNull Instant observedAt) {}

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void report(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
                       @Valid @RequestBody Report body) {
        diagnostics.report(caller, classId, body.eventId(), body.category(), body.observedAt());
    }

    @GetMapping
    @PreAuthorize("hasRole('TEACHER')")
    public List<ConnectionDiagnosticsService.Incident> connectionDiagnostics(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId) {
        return diagnostics.timeline(caller, classId);
    }
}
