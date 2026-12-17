package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** MCP and teacher access to per page workbook solutions (owner pilot). */
@RestController
@RequestMapping("/api/v1/lesson-preparations/{eventId}/page-solutions")
@PreAuthorize("hasRole('TEACHER')")
public class WorkbookPageSolutionController {
    private final WorkbookPageSolutionService service;
    @org.springframework.beans.factory.annotation.Autowired
    private SubstitutionPreparationAccess substitutions;
    private AuthenticatedUser storageTeacher(AuthenticatedUser actor, String eventId) {
        return substitutions == null ? actor : substitutions.storageTeacher(actor, eventId);
    }

    public WorkbookPageSolutionController(WorkbookPageSolutionService service) {
        this.service = service;
    }

    @GetMapping
    public WorkbookPageSolutionService.SolutionsResponse get(@AuthenticationPrincipal AuthenticatedUser teacher,
            @PathVariable String eventId, @RequestParam(required = false) UUID studentId) {
        return service.get(storageTeacher(teacher, eventId), eventId, studentId);
    }

    @PutMapping
    public WorkbookPageSolutionService.SolutionsResponse save(@AuthenticationPrincipal AuthenticatedUser teacher,
            @PathVariable String eventId, @RequestBody WorkbookPageSolutionService.SaveRequest request) {
        return service.save(storageTeacher(teacher, eventId), eventId, request);
    }
}
