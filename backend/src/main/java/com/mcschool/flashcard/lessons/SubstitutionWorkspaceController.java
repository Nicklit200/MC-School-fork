package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.cards.CardService;
import com.mcschool.flashcard.cards.dto.ImportCardsRequest;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.groups.dto.ImportGroupCardsRequest;
import com.mcschool.flashcard.homeworks.HomeworkService;
import com.mcschool.flashcard.homeworks.dto.CreateHomeworkRequest;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** Cards for exactly the pupils of one active substitution, not the permanent group. */
@RestController
@RequestMapping("/api/v1/teacher/substitution-preparations/{eventId}/cards")
@PreAuthorize("hasRole('TEACHER')")
public class SubstitutionWorkspaceController {
    private final SubstitutionPreparationAccess access;
    private final HomeworkService homeworks;
    private final CardService cards;

    public SubstitutionWorkspaceController(SubstitutionPreparationAccess access, HomeworkService homeworks, CardService cards) {
        this.access=access; this.homeworks=homeworks; this.cards=cards;
    }

    private SubstitutionPreparationAccess.Assignment require(AuthenticatedUser actor,String eventId) {
        return access.assignmentFor(actor,eventId).filter(a->!a.pupils().isEmpty())
                .orElseThrow(()->new ResourceNotFoundException("Lesson not found"));
    }

    @GetMapping
    @Transactional(readOnly=true)
    public ResponseEntity<List<String>> questions(@AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable String eventId,@RequestParam LocalDate date) {
        var assignment=require(actor,eventId);
        var owner=access.storageTeacher(actor,eventId);
        if(!owner.id().equals(assignment.sourceTeacherId())) throw new ResourceNotFoundException("Lesson not found");
        List<String> result=List.of();
        for(var pupil:assignment.pupils()) {
            List<String> questions=new ArrayList<>();
            for(var homework:homeworks.listForTeacher(owner,pupil.studentId())) {
                if(homework.startDate().equals(date) && homework.totalCards()>0)
                    cards.listCardsForHomework(owner,homework.id()).forEach(c->questions.add(c.question()));
            }
            if(questions.size()>result.size()) result=questions;
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }

    @PostMapping
    @Transactional
    public int assign(@AuthenticationPrincipal AuthenticatedUser actor,@PathVariable String eventId,
            @Valid @RequestBody ImportGroupCardsRequest request) {
        var assignment=require(actor,eventId);
        var owner=access.storageTeacher(actor,eventId);
        if(!owner.id().equals(assignment.sourceTeacherId())) throw new ResourceNotFoundException("Lesson not found");
        if(request.cards().size()>500) throw new IllegalArgumentException("Too many cards");
        int count=0;
        for(var pupil:assignment.pupils()) {
            var homework=homeworks.listForTeacher(owner,pupil.studentId()).stream()
                    .filter(h->h.startDate().equals(request.startDate())).findFirst()
                    .orElseGet(()->homeworks.createHomework(owner,pupil.studentId(),new CreateHomeworkRequest(request.startDate())));
            count+=cards.importCardsIntoHomework(owner,homework.id(),new ImportCardsRequest(request.cards())).size();
        }
        return count;
    }
}
