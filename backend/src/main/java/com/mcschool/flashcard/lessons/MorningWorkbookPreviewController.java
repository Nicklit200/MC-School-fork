package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Stable authenticated preview for the lesson teacher and school administrators. */
@RestController
@RequestMapping("/api/v1/lesson-workbook-preview/{teacherId}/{eventId}")
@PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
public class MorningWorkbookPreviewController {
    private final McpAccessService access;
    private final PersonalLessonWorkbookService workbooks;
    private final PersonalLessonAnswersService answers;

    public MorningWorkbookPreviewController(McpAccessService access,
            PersonalLessonWorkbookService workbooks, PersonalLessonAnswersService answers) {
        this.access = access;
        this.workbooks = workbooks;
        this.answers = answers;
    }

    @GetMapping("/students")
    public ResponseEntity<PersonalLessonWorkbookService.PersonalWorkbooksResponse> students(
            @AuthenticationPrincipal AuthenticatedUser actor, @PathVariable UUID teacherId,
            @PathVariable String eventId) {
        var teacher = access.requireTeacher(actor, teacherId);
        return access.asTeacher(actor, teacher, () -> ResponseEntity.ok()
                .cacheControl(CacheControl.noStore()).body(workbooks.list(teacher, eventId)));
    }

    @GetMapping("/students/{studentId}/{kind}")
    public ResponseEntity<byte[]> material(@AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable UUID teacherId, @PathVariable String eventId,
            @PathVariable UUID studentId, @PathVariable String kind) {
        var teacher = access.requireTeacher(actor, teacherId);
        return access.asTeacher(actor, teacher, () -> {
            var pdf = switch (kind) {
                case "workbook" -> workbooks.workbook(teacher, eventId, studentId);
                case "answers" -> answers.answers(teacher, eventId, studentId);
                default -> throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND);
            };
            return pdf.map(bytes -> ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                    .cacheControl(CacheControl.noStore()).body(bytes))
                    .orElseGet(() -> ResponseEntity.notFound().cacheControl(CacheControl.noStore()).build());
        });
    }
}
