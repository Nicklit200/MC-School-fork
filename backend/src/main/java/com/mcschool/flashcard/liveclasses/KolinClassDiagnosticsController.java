package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Pattern;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Private, authenticated browser incident categories, never raw logs or free-form text. */
@RestController
@RequestMapping("/api/v1/online-classes/{classId}/kolyn/diagnostics")
@PreAuthorize("hasAnyRole('TEACHER','STUDENT')")
public class KolinClassDiagnosticsController {
    public record Report(@NotBlank @Pattern(regexp =
        "MEDIA_AUTHORIZATION|MEDIA_SIGNALING|MEDIA_NETWORK|MEDIA_DEVICES|MEDIA_UNKNOWN|" +
        "CONNECTION_LOST|PDF_RENDER|TRANSCRIPTION_START|AUDIO_FOCUS|" +
        "MEDIA_RECONNECTING|" +
        "MEDIA_RECONNECTED|" +
        "MEDIA_MIC_ENDED|" +
        "MEDIA_CAMERA_ENDED|" +
        "MEDIA_MIC_RECOVERED|" +
        "MEDIA_CAMERA_RECOVERED|" +
        "MEDIA_MIC_CAPTURE_FAILED|" +
        "MEDIA_CAMERA_CAPTURE_FAILED|" +
        "MEDIA_MIC_UNPUBLISHED|" +
        "MEDIA_CAMERA_UNPUBLISHED|" +
        "MEDIA_MIC_PUBLISHED|" +
        "MEDIA_CAMERA_PUBLISHED|" +
        "MEDIA_MIC_MUTED|" +
        "MEDIA_CAMERA_MUTED|" +
        "MEDIA_MIC_UNMUTED|" +
        "MEDIA_CAMERA_UNMUTED|" +
        "MEDIA_AUDIO_SUB_FAILED|" +
        "MEDIA_AUDIO_PACKET_LOSS|" +
        "MEDIA_VIDEO_PACKET_LOSS|" +
        "MEDIA_AUDIO_PLAYBACK_BLOCKED|" +
        "MEDIA_QUALITY_POOR|" +
        "MEDIA_MIC_SILENCED|" +
        "MEDIA_CAMERA_SILENCED|" +
        "MEDIA_MIC_NOT_SENDING|" +
        "MEDIA_AUDIO_NOT_RECEIVING|" +
        "PAGE_RELOADED") String category,
        @Min(0) @Max(255) Integer reasonCode,
        @Min(0) @Max(1000000) Integer packetsLost,
        @Min(0) @Max(1000000) Integer packetsReceived) {}
    private final KolinClassDiagnosticsService diagnostics;
    public KolinClassDiagnosticsController(KolinClassDiagnosticsService diagnostics) {
        this.diagnostics = diagnostics;
    }
    /** Host-only connection counts for the board's measurement panel. */
    @org.springframework.web.bind.annotation.GetMapping("/connections")
    public org.springframework.http.ResponseEntity<java.util.List<KolinClassDiagnosticsService.ConnectionSummary>> connections(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId) {
        return org.springframework.http.ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore())
                .body(diagnostics.connectionSummary(caller, classId));
    }
    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void report(@AuthenticationPrincipal AuthenticatedUser caller,
                       @PathVariable UUID classId, @Valid @RequestBody Report body) {
        diagnostics.report(caller, classId, body.category(), body.reasonCode(), body.packetsLost(), body.packetsReceived());
    }
}
