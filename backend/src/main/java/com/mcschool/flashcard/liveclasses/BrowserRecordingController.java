package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.liveclasses.dto.BrowserRecordingDtos.*;
import jakarta.validation.Valid;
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
import org.springframework.web.bind.annotation.RequestHeader;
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

    @PutMapping("/recording-settings/pupils/{studentId}")
    @PreAuthorize("hasRole('TEACHER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void pupil(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID studentId,
                      @Valid @RequestBody PermissionRequest request) {
        service.setPupil(caller, studentId, request.allowed());
    }

    @PostMapping("/recording-settings/drive")
    @PreAuthorize("hasRole('TEACHER')")
    public ConnectLink connectDrive(@AuthenticationPrincipal AuthenticatedUser caller) {
        return service.connectDrive(caller);
    }

    @DeleteMapping("/recording-settings/drive")
    @PreAuthorize("hasRole('TEACHER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void disconnectDrive(@AuthenticationPrincipal AuthenticatedUser caller) {
        service.disconnectDrive(caller);
    }

    @GetMapping("/{classId}/browser-recording")
    @PreAuthorize("hasAnyRole('TEACHER','STUDENT')")
    public State state(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId) {
        return service.state(caller, classId);
    }

    @PostMapping("/{classId}/browser-recording")
    @PreAuthorize("hasRole('TEACHER')")
    public Started start(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
                         @RequestHeader(value = "Origin", required = false) String origin,
                         @Valid @RequestBody StartRequest request) {
        return service.start(caller, classId, request.mimeType(), origin);
    }

    @GetMapping("/{classId}/browser-recording/{recordingId}/target")
    @PreAuthorize("hasRole('TEACHER')")
    public Target target(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId, @PathVariable UUID recordingId) {
        return service.target(caller, classId, recordingId);
    }

    @PostMapping("/{classId}/browser-recording/{recordingId}/heartbeat")
    @PreAuthorize("hasRole('TEACHER')")
    public Heartbeat heartbeat(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
                               @PathVariable UUID recordingId) {
        return service.heartbeat(caller, classId, recordingId);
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

    @GetMapping("/{classId}/browser-recording/{recordingId}/links")
    @PreAuthorize("hasRole('TEACHER')")
    public Links links(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId, @PathVariable UUID recordingId) {
        return service.links(caller, classId, recordingId);
    }
}
