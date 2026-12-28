package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.liveclasses.dto.BrowserRecordingDtos.*;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Lesson recording made in the teacher's browser; see {@link BrowserRecordingService}. */
@RestController
@RequestMapping("/api/v1/online-classes")
public class BrowserRecordingController {

    private final BrowserRecordingService service;

    public BrowserRecordingController(BrowserRecordingService service) {
        this.service = service;
    }

    @GetMapping("/recording-settings")
    @PreAuthorize("hasRole('TEACHER')")
    public Settings settings(@AuthenticationPrincipal AuthenticatedUser caller) {
        return service.settings(caller);
    }

    @PutMapping("/recording-settings")
    @PreAuthorize("hasRole('TEACHER')")
    public Settings saveSettings(@AuthenticationPrincipal AuthenticatedUser caller, @Valid @RequestBody SettingsRequest request) {
        return service.saveSettings(caller, request);
    }

    @GetMapping("/shared-recordings")
    @PreAuthorize("hasRole('STUDENT')")
    public List<SharedRecording> shared(@AuthenticationPrincipal AuthenticatedUser caller) {
        return service.shared(caller);
    }

    @GetMapping("/{classId}/browser-recording")
    @PreAuthorize("hasAnyRole('TEACHER','STUDENT')")
    public State state(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId) {
        return service.state(caller, classId);
    }

    @PutMapping("/{classId}/browser-recording/consent")
    @PreAuthorize("hasRole('STUDENT')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void consent(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
                        @Valid @RequestBody ConsentRequest request) {
        service.decide(caller, classId, request.granted());
    }

    @PostMapping("/{classId}/browser-recording")
    @PreAuthorize("hasRole('TEACHER')")
    public Started start(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
                         @Valid @RequestBody StartRequest request) {
        return service.start(caller, classId, request.mimeType());
    }

    @PostMapping("/{classId}/browser-recording/{recordingId}/parts")
    @PreAuthorize("hasRole('TEACHER')")
    public PartTarget part(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
                           @PathVariable UUID recordingId, @Valid @RequestBody PartRequest request) {
        return service.part(caller, classId, recordingId, request);
    }

    @PostMapping("/{classId}/browser-recording/{recordingId}/heartbeat")
    @PreAuthorize("hasRole('TEACHER')")
    public Heartbeat heartbeat(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
                               @PathVariable UUID recordingId, @Valid @RequestBody HeartbeatRequest request) {
        return service.heartbeat(caller, classId, recordingId, request.paused());
    }

    @PostMapping("/{classId}/browser-recording/{recordingId}/stop")
    @PreAuthorize("hasRole('TEACHER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void stop(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId, @PathVariable UUID recordingId) {
        service.stop(caller, classId, recordingId);
    }

    @PostMapping("/{classId}/browser-recording/{recordingId}/complete")
    @PreAuthorize("hasRole('TEACHER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void complete(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
                         @PathVariable UUID recordingId, @Valid @RequestBody CompleteRequest request) {
        service.complete(caller, classId, recordingId, request);
    }

    @DeleteMapping("/{classId}/browser-recording/{recordingId}")
    @PreAuthorize("hasRole('TEACHER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId, @PathVariable UUID recordingId) {
        service.delete(caller, classId, recordingId);
    }

    @PutMapping("/{classId}/browser-recording/{recordingId}/access")
    @PreAuthorize("hasRole('TEACHER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void share(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
                      @PathVariable UUID recordingId, @Valid @RequestBody AccessRequest request) {
        service.share(caller, classId, recordingId, request.sharedWithPupils());
    }

    @GetMapping("/{classId}/browser-recording/{recordingId}/links")
    @PreAuthorize("hasAnyRole('TEACHER','STUDENT')")
    public Links links(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId, @PathVariable UUID recordingId) {
        return service.links(caller, classId, recordingId);
    }
}
