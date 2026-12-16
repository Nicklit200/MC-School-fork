package com.mcschool.flashcard.parents;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.skills.SkillMasteryService;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The parent's "progress by lesson" timeline, readable by the pupil's teacher and by admins. */
@RestController
@RequestMapping("/api/v1/skill-boards/students/{studentId}/lesson-progress")
@PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
public class StaffLessonProgressController {
    private final SkillMasteryService mastery;
    private final ParentSkillProgressService progress;

    public StaffLessonProgressController(SkillMasteryService mastery,
                                         ParentSkillProgressService progress) {
        this.mastery = mastery;
        this.progress = progress;
    }

    @GetMapping
    public List<ParentSkillProgressService.LessonProgressPoint> get(
            @AuthenticationPrincipal AuthenticatedUser caller,
            @PathVariable UUID studentId) {
        return progress.lessonProgressFor(mastery.visibleStudent(caller, studentId));
    }
}
