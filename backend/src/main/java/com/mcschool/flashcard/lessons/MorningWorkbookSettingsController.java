package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The teacher decides per pupil whether the 09:00 job may generate a personal workbook. */
@RestController
@RequestMapping("/api/v1/morning-workbook/students")
@PreAuthorize("hasRole('TEACHER')")
public class MorningWorkbookSettingsController {
    private final MorningWorkbookSettingsService service;

    public MorningWorkbookSettingsController(MorningWorkbookSettingsService service) {
        this.service = service;
    }

    @GetMapping
    public List<MorningWorkbookSettingsService.StudentSetting> list(@AuthenticationPrincipal AuthenticatedUser teacher) {
        return service.list(teacher);
    }

    @GetMapping("/{studentId}")
    public MorningWorkbookSettingsService.StudentSetting get(@AuthenticationPrincipal AuthenticatedUser teacher,
            @PathVariable UUID studentId) {
        return service.get(teacher, studentId);
    }

    @PutMapping("/{studentId}")
    public MorningWorkbookSettingsService.StudentSetting update(@AuthenticationPrincipal AuthenticatedUser teacher,
            @PathVariable UUID studentId, @RequestBody MorningWorkbookSettingsService.UpdateRequest request) {
        return service.update(teacher, studentId, request);
    }
}
