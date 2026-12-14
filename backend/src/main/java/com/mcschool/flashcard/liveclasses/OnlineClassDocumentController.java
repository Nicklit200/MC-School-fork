package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Serves the lesson's workbook PDF to the people in the class. */
@RestController
@RequestMapping("/api/v1/online-classes")
@PreAuthorize("hasAnyRole('TEACHER', 'STUDENT')")
public class OnlineClassDocumentController {

    private final OnlineClassDocumentService documentService;
    private final OnlineClassPageImageService pageImages;

    public OnlineClassDocumentController(OnlineClassDocumentService documentService,
                                         OnlineClassPageImageService pageImages) {
        this.documentService = documentService;
        this.pageImages = pageImages;
    }

    /** Page count and sizes, so the board can lay pages out before the PDF arrives. */
    @GetMapping("/{classId}/document/pages")
    public ResponseEntity<OnlineClassPageImageService.Meta> pages(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
            @RequestParam(required = false) String boardId) {
        return pageImages.meta(caller, classId, boardId)
                .map(meta -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(meta))
                .orElseGet(() -> ResponseEntity.notFound().cacheControl(CacheControl.noStore()).build());
    }

    /** One page as a picture. The version pins it to the document the caller was told about. */
    @GetMapping("/{classId}/document/pages/{page}")
    public ResponseEntity<byte[]> pageImage(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
            @PathVariable int page, @RequestParam int width, @RequestParam long version,
            @RequestParam(required = false) String boardId) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).cacheControl(CacheControl.noStore())
                .body(pageImages.image(caller, classId, boardId, version, page, width));
    }

    /** Homework text and document availability for admitted participants only. */
    @GetMapping("/{classId}/homework")
    public ResponseEntity<OnlineClassDocumentService.HomeworkSummary> homework(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(documentService.homework(caller, classId));
    }

    @GetMapping("/{classId}/document/version")
    public ResponseEntity<OnlineClassDocumentService.Revision> documentVersion(
            @AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID classId,
            @RequestParam(required = false) String boardId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(documentService.revision(caller, classId, boardId));
    }

    /** 404 when the lesson has no workbook; the board then simply stays blank. */
    @GetMapping("/{classId}/document")
    public ResponseEntity<byte[]> document(@AuthenticationPrincipal AuthenticatedUser caller,
                                           @PathVariable UUID classId,
                                           @RequestParam(required = false) String boardId,
                                           @RequestParam(required = false) Long version) {
        return (version == null ? documentService.workbook(caller, classId, boardId)
                : documentService.workbookAtVersion(caller, classId, boardId, version))
                .map(bytes -> ResponseEntity.ok()
                        .contentType(MediaType.APPLICATION_PDF)
                        .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"lesson-workbook.pdf\"")
                        // A lesson document is not for shared caches or the back button.
                        .cacheControl(CacheControl.noStore())
                        .body(bytes))
                .orElseGet(() -> ResponseEntity.notFound().cacheControl(CacheControl.noStore()).build());
    }
}
