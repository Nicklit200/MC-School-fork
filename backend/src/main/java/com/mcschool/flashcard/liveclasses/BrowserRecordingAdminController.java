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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The administrator's page "lesson recordings" of the school site. */
@RestController
@RequestMapping("/api/v1/admin/lesson-recordings")
@PreAuthorize("hasRole('ADMIN')")
public class BrowserRecordingAdminController {

    private final BrowserRecordingAdmin admin;

    public BrowserRecordingAdminController(BrowserRecordingAdmin admin) {
        this.admin = admin;
    }

    @GetMapping
    public AdminOverview overview() {
        return admin.overview();
    }

    @PutMapping("/enabled")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void enable(@Valid @RequestBody PermissionRequest request) {
        admin.setEnabled(request.allowed());
    }

    @PutMapping("/teachers/{teacherId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void teacher(@PathVariable UUID teacherId, @Valid @RequestBody PermissionRequest request) {
        admin.setTeacher(teacherId, request.allowed());
    }

    @PostMapping("/drive")
    public ConnectLink connect(@AuthenticationPrincipal AuthenticatedUser caller) {
        return admin.connectDrive(caller.id());
    }

    @DeleteMapping("/drive")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void disconnect() {
        admin.disconnectDrive();
    }

    @DeleteMapping("/{recordingId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID recordingId) {
        admin.delete(recordingId);
    }
}
