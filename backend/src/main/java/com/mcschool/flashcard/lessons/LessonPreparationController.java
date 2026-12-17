package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.lessons.dto.GroupLessonResponse;
import com.mcschool.flashcard.lessons.dto.LessonPreparationResponse;
import com.mcschool.flashcard.lessons.dto.UpdateLessonPreparationRequest;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/lesson-preparations")
@PreAuthorize("hasRole('TEACHER')")
public class LessonPreparationController {
    private final LessonPreparationService service;
    @org.springframework.beans.factory.annotation.Autowired
    private SubstitutionPreparationAccess substitutions;

    private AuthenticatedUser storageTeacher(AuthenticatedUser actor, String eventId) {
        return substitutions == null ? actor : substitutions.storageTeacher(actor, eventId);
    }
    private final GoogleCalendarLessonService lessonService;
    private final McpHomeworkSeriesService homeworkSeriesService;
    private final TranscriptLessonGuard transcriptLessonGuard;

    public LessonPreparationController(
            LessonPreparationService service,
            GoogleCalendarLessonService lessonService,
            McpHomeworkSeriesService homeworkSeriesService,
            TranscriptLessonGuard transcriptLessonGuard) {
        this.service = service;
        this.lessonService = lessonService;
        this.homeworkSeriesService = homeworkSeriesService;
        this.transcriptLessonGuard = transcriptLessonGuard;
    }

    @GetMapping("/{eventId}")
    public LessonPreparationResponse get(@AuthenticationPrincipal AuthenticatedUser teacher,
                                         @PathVariable String eventId) {
        return service.getOrCreate(storageTeacher(teacher, eventId), eventId);
    }

    @PutMapping("/{eventId}")
    public LessonPreparationResponse update(@AuthenticationPrincipal AuthenticatedUser teacher,
                                            @PathVariable String eventId,
                                            @RequestBody UpdateLessonPreparationRequest request) {
        return service.update(storageTeacher(teacher, eventId), eventId, request);
    }

    @PostMapping(value = "/{eventId}/workbook", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public LessonPreparationResponse uploadWorkbook(@AuthenticationPrincipal AuthenticatedUser teacher,
                                                    @PathVariable String eventId,
                                                    @RequestParam("file") MultipartFile file) throws Exception {
        return service.uploadWorkbook(storageTeacher(teacher, eventId), eventId, file.getOriginalFilename(), file.getBytes());
    }

    @PostMapping(value = "/{eventId}/workbook/append", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public LessonPreparationResponse appendWorkbook(@AuthenticationPrincipal AuthenticatedUser teacher,
                                                    @PathVariable String eventId,
                                                    @RequestParam("file") MultipartFile file,
                                                    @RequestParam(value = "afterPages", defaultValue = "0") int afterPages) throws Exception {
        return service.appendWorkbook(storageTeacher(teacher, eventId), eventId, file.getOriginalFilename(), file.getBytes(), afterPages);
    }

    @GetMapping("/{eventId}/workbook")
    public ResponseEntity<byte[]> workbook(@AuthenticationPrincipal AuthenticatedUser teacher,
                                           @PathVariable String eventId) {
        LessonPreparation preparation = service.require(storageTeacher(teacher, eventId), eventId);
        if (!preparation.hasWorkbook()) return ResponseEntity.notFound().build();
        String filename = preparation.getWorkbookFilename() == null ? "lesson-workbook.pdf" : preparation.getWorkbookFilename();
        return pdf(filename, preparation.getWorkbookPdf());
    }

    @PostMapping(value = "/{eventId}/answers", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public LessonPreparationResponse uploadAnswers(@AuthenticationPrincipal AuthenticatedUser teacher,
                                                   @PathVariable String eventId,
                                                   @RequestParam("file") MultipartFile file) throws Exception {
        return service.uploadAnswers(storageTeacher(teacher, eventId), eventId, file.getOriginalFilename(), file.getBytes());
    }


    @PostMapping(value = "/{eventId}/transcript", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public LessonPreparationResponse uploadTranscript(
            @AuthenticationPrincipal AuthenticatedUser teacher,
            @PathVariable String eventId,
            @RequestParam("file") MultipartFile file) throws Exception {
        requireLesson(teacher, eventId);
        transcriptLessonGuard.validate(teacher, eventId, file.getOriginalFilename());
        return service.uploadTranscript(teacher, eventId, file.getOriginalFilename(), file.getBytes());
    }

    @GetMapping("/{eventId}/transcript")
    public ResponseEntity<byte[]> transcript(
            @AuthenticationPrincipal AuthenticatedUser teacher,
            @PathVariable String eventId) {
        LessonPreparation preparation = service.require(storageTeacher(teacher, eventId), eventId);
        if (!preparation.hasTranscriptPdf()) return ResponseEntity.notFound().build();
        String filename = preparation.getTranscriptFilename() == null ? "lesson-transcript.pdf" : preparation.getTranscriptFilename();
        return pdf(filename, preparation.getTranscriptPdf());
    }

    @GetMapping("/{eventId}/answers")
    public ResponseEntity<byte[]> answers(@AuthenticationPrincipal AuthenticatedUser teacher,
                                          @PathVariable String eventId) {
        LessonPreparation preparation = service.require(storageTeacher(teacher, eventId), eventId);
        if (!preparation.hasAnswers()) return ResponseEntity.notFound().cacheControl(CacheControl.noStore()).build();
        String filename = preparation.getAnswersFilename() == null ? "lesson-answers.pdf" : preparation.getAnswersFilename();
        return pdf(filename, preparation.getAnswersPdf());
    }

    @GetMapping("/{eventId}/answers/metadata")
    public ResponseEntity<LessonPreparationService.AnswersMetadata> answersMetadata(
            @AuthenticationPrincipal AuthenticatedUser teacher, @PathVariable String eventId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(service.answersMetadata(storageTeacher(teacher, eventId), eventId));
    }

    @PostMapping("/{eventId}/drive-archive")
    public LessonPreparationResponse archiveToDrive(
            @AuthenticationPrincipal AuthenticatedUser teacher,
            @PathVariable String eventId) {
        requireLesson(teacher, eventId);
        return service.archiveToDrive(teacher, eventId);
    }

    @PostMapping(value = "/{eventId}/homework-series", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> assignHomeworkSeries(
            @AuthenticationPrincipal AuthenticatedUser teacher,
            @PathVariable String eventId,
            @RequestParam LocalDate startDate,
            @RequestParam int days,
            @RequestParam("files") List<MultipartFile> files) throws Exception {
        if (substitutions!=null) {
            var assignment=substitutions.assignmentFor(teacher,eventId);
            if (assignment.isPresent()) {
                return homeworkSeriesService.assignSubstitutionSeries(storageTeacher(teacher,eventId),assignment.get(),startDate,days,files);
            }
        }
        GroupLessonResponse lesson = requireLesson(teacher, eventId);
        if (lesson.groupId() != null) {
            return homeworkSeriesService.assignUploadedSeries(
                    teacher, "group", lesson.groupId(), startDate, days, files);
        }
        if (lesson.studentId() != null) {
            return homeworkSeriesService.assignUploadedSeries(
                    teacher, "student", lesson.studentId(), startDate, days, files);
        }
        throw new IllegalArgumentException("Lesson must be linked to a group or student before assigning homework");
    }

    private GroupLessonResponse requireLesson(AuthenticatedUser teacher, String eventId) {
        return lessonService.listGroupLessons(teacher).stream()
                .filter(lesson -> lesson.eventId().equals(eventId))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Lesson event was not found"));
    }

    private ResponseEntity<byte[]> pdf(String filename, byte[] body) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename.replace("\"", "") + "\"")
                .body(body);
    }
}
