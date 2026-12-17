package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.multipdf.PDFMergerUtility;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

/**
 * Adds approved server-generated worksheets to a pupil's existing My Board
 * instead of hiding its older pages. The shared board and the original draft
 * remain unchanged; private teacher answers are extended separately.
 */
@Service
public class PersonalWorkbookDraftService {
    private static final int MAX_COMBINED_PAGES = 1000;
    private static final String DRAFT_IDS_METADATA = "MindcraftiAppendedDraftIds";
    private final McpAccessService access;
    private final McpOperationReceiptService receipts;
    private final LessonPdfDraftService drafts;
    private final PersonalLessonWorkbookService workbooks;
    private final PersonalLessonAnswersService answers;
    private final LessonPreparationRepository preparations;

    public PersonalWorkbookDraftService(McpAccessService access, McpOperationReceiptService receipts,
            LessonPdfDraftService drafts, PersonalLessonWorkbookService workbooks,
            PersonalLessonAnswersService answers, LessonPreparationRepository preparations) {
        this.access = access;
        this.receipts = receipts;
        this.drafts = drafts;
        this.workbooks = workbooks;
        this.answers = answers;
        this.preparations = preparations;
    }

    public enum PublicationMode { APPEND, REPLACE }

    private WorkbookPageSolutionService pageSolutions;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setPageSolutions(WorkbookPageSolutionService pageSolutions) { this.pageSolutions = pageSolutions; }

    public Object publish(AuthenticatedUser actor, UUID teacherId, String eventId, UUID studentId,
            UUID draftId, String key, boolean confirm) {
        return publish(actor, teacherId, eventId, studentId, draftId, key, confirm, null);
    }

    /**
     * {@code draftSolutions}: optional per page solutions of the reviewed draft PDF (pages 1..N of
     * the draft). Owner pilot: stored beside the new pages; earlier pages keep their solutions.
     */
    public Object publish(AuthenticatedUser actor, UUID teacherId, String eventId, UUID studentId,
            UUID draftId, String key, boolean confirm, List<WorkbookPageSolutionService.PageSolution> draftSolutions) {
        return publish(actor, teacherId, eventId, studentId, draftId, key, confirm, draftSolutions, null, null);
    }

    /**
     * Explicit modes require the exact personal workbook version (0 means no private PDF).
     * Legacy calls without mode remain additive and keep their original receipt fingerprint.
     */
    public Object publish(AuthenticatedUser actor, UUID teacherId, String eventId, UUID studentId,
            UUID draftId, String key, boolean confirm, List<WorkbookPageSolutionService.PageSolution> draftSolutions,
            PublicationMode mode, Long expectedWorkbookVersion) {
        if (!confirm) throw new IllegalArgumentException("Review both PDFs and supply confirm=true only after the user's explicit upload instruction");
        if ((mode == null) != (expectedWorkbookVersion == null) || (expectedWorkbookVersion != null && expectedWorkbookVersion < 0))
            throw new IllegalArgumentException("Explicit APPEND or REPLACE requires expectedWorkbookVersion (0 if no private PDF)");
        boolean replace = mode == PublicationMode.REPLACE;
        AuthenticatedUser teacher = access.requireTeacher(actor, teacherId);
        Map<String, Object> normalized = new java.util.LinkedHashMap<>(Map.of("teacherId", teacher.id().toString(),
                "eventId", eventId, "studentId", studentId.toString(), "draftId", draftId.toString()));
        if (mode != null) {
            normalized.put("mode", mode.name());
            normalized.put("expectedWorkbookVersion", expectedWorkbookVersion);
        }
        if (draftSolutions != null && !draftSolutions.isEmpty())
            normalized.put("pageSolutionsSha256", solutionsDigest(draftSolutions));
        // The durable operation receipt, both private PDFs and metadata updates
        // share one DB transaction. A failure cannot publish only the answers.
        return receipts.execute(actor, teacher.id(), "publish_personal_lesson_draft", key, normalized,
                () -> validate(actor, teacher.id(), eventId, studentId, draftId),
                () -> access.asTeacher(actor, teacher, () -> {
                    if (mode != null) workbooks.lockPublicationVersion(teacher, eventId, studentId, expectedWorkbookVersion);
                    var workbook = drafts.previewFile(teacher, draftId, "workbook");
                    var solutions = drafts.previewFile(teacher, draftId, "answers");
                    var shared = preparations.findByTeacherIdAndEventId(teacher.id(), eventId).orElse(null);

                    // Before the pupil's first private upload, "My Board" used
                    // the shared workbook. Preserve those inherited pages by
                    // copying them into the private PDF BEFORE the new pages.
                    // This also repairs drafts published with the old replace-only
                    // behavior: if private bytes equal this exact draft, prepend
                    // the old shared material once without duplicating the draft.
                    byte[] personalWorkbook = workbooks.workbook(teacher, eventId, studentId).orElse(null);
                    byte[] personalAnswers = answers.answers(teacher, eventId, studentId).orElse(null);
                    byte[] sharedWorkbook = shared != null && shared.hasWorkbook() ? shared.getWorkbookPdf() : null;
                    byte[] sharedAnswers = shared != null && shared.hasAnswers() ? shared.getAnswersPdf() : null;
                    MergePdf mergedWorkbook = assemble(mode, personalWorkbook, sharedWorkbook, workbook.bytes(), draftId);
                    MergePdf mergedAnswers = assemble(mode, personalAnswers, sharedAnswers, solutions.bytes(), draftId);

                    // Page solutions (owner pilot): keep those of the pages that stay in front,
                    // shift the draft's own pages behind them. Validated before anything is stored.
                    boolean workbookAdded = !Arrays.equals(personalWorkbook, mergedWorkbook.bytes());
                    boolean notesEnabled = WorkbookPageSolutionService.enabledFor(teacher.id());
                    if (notesEnabled && pageSolutions == null)
                        throw new IllegalStateException("Page solutions service is unavailable");
                    final List<WorkbookPageSolutionService.PageSolution> pageNotes = notesEnabled && (workbookAdded || replace)
                            ? replace
                                ? WorkbookPageSolutionService.overlayDraftNotes(mergedWorkbook.pages(),
                                    drafts.pageSolutionsForDraft(teacher,draftId), draftSolutions)
                                : notesAfterAppend(teacher, eventId, studentId, draftId, personalWorkbook, sharedWorkbook,
                                    workbook.bytes(), mergedWorkbook.pages(), draftSolutions)
                            : List.of();

                    if (mode != null) {
                        // Compare-and-set even for identical bytes: a concurrent initial upload must not slip through.
                        workbooks.upload(teacher, eventId, studentId,
                                mergedWorkbook.combined() ? "Mindcrafti_Arbeitsheft_gesammelt.pdf" : workbook.filename(),
                                mergedWorkbook.bytes(), expectedWorkbookVersion);
                    } else if (workbookAdded)
                        workbooks.upload(teacher, eventId, studentId,
                                mergedWorkbook.combined() ? "Mindcrafti_Arbeitsheft_gesammelt.pdf" : workbook.filename(),
                                mergedWorkbook.bytes());
                    // Pilot accounts: the pupil's solutions go to the answers panel, no answers PDF is attached.
                    if (!notesEnabled && !Arrays.equals(personalAnswers, mergedAnswers.bytes()))
                        answers.upload(teacher, eventId, studentId,
                                mergedAnswers.combined() ? "Mindcrafti_Lehrerloesungen_gesammelt.pdf" : solutions.filename(),
                                mergedAnswers.bytes());

                    if (!pageNotes.isEmpty()) pageSolutions.writePersonalCurrent(teacher.id(), eventId, studentId, pageNotes);

                    var saved = workbooks.list(teacher, eventId).students().stream()
                            .filter(s -> s.studentId().equals(studentId)).findFirst().orElseThrow();
                    if (!saved.hasWorkbook() || saved.workbookSizeBytes() != mergedWorkbook.bytes().length
                            || (!notesEnabled && (!saved.hasAnswers() || saved.answersSizeBytes() != mergedAnswers.bytes().length)))
                        throw new IllegalStateException("Personal PDF readback did not match the approved publication");
                    if (mode != null && (!Arrays.equals(mergedWorkbook.bytes(),workbooks.workbook(teacher,eventId,studentId).orElse(null))
                            || (!notesEnabled && !Arrays.equals(mergedAnswers.bytes(),answers.answers(teacher,eventId,studentId).orElse(null)))))
                        throw new IllegalStateException("Published PDFs differ from the approved publication bytes");
                    // Read the notes against the currently attached PDF, not merely
                    // the number submitted by the caller. A partial set remains explicit.
                    var readback = notesEnabled ? pageSolutions.get(teacher,eventId,studentId) : null;
                    if (notesEnabled && (readback.workbookVersion() != saved.version()
                            || !readback.pages().containsAll(pageNotes)))
                        throw new IllegalStateException("Page solutions readback did not match current workbook version");
                    var missing = notesEnabled ? LessonPdfDraftService.missingPages(mergedWorkbook.pages(),readback.pages()) : List.<Integer>of();
                    var result = new java.util.LinkedHashMap<String,Object>(Map.ofEntries(
                            Map.entry("published", true),
                            Map.entry("sourceDraftId", draftId.toString()),
                            Map.entry("teacherId", teacher.id().toString()),
                            Map.entry("eventId", eventId),
                            Map.entry("studentId", studentId.toString()),
                            Map.entry("workbookFilename", saved.filename()),
                            Map.entry("answersFilename", saved.answersFilename() == null ? "" : saved.answersFilename()),
                            Map.entry("workbookVersion", saved.version()),
                            Map.entry("answersVersion", saved.answersVersion()),
                            Map.entry("workbookPages", mergedWorkbook.pages()),
                            Map.entry("answersPages", notesEnabled ? 0 : mergedAnswers.pages()),
                            Map.entry("answersPdfAttached", !notesEnabled),
                            Map.entry("workbookAdded", !Arrays.equals(personalWorkbook, mergedWorkbook.bytes())),
                            Map.entry("sourceRetained", true),
                            Map.entry("sharedMaterialPreserved", true),
                            Map.entry("pageSolutionsSaved", notesEnabled ? readback.pages().size() : 0)));
                    result.put("mode", replace ? "REPLACE" : "APPEND");
                    if (mode != null) {
                        result.put("expectedWorkbookVersion", expectedWorkbookVersion);
                        result.put("pdfsVerified", true);
                    }
                    result.put("publicationComplete", !notesEnabled || missing.isEmpty());
                    if (notesEnabled) {
                        result.put("pageSolutionsComplete",missing.isEmpty());
                        result.put("missingPageSolutions",missing);
                        result.put("publicationComplete",missing.isEmpty());
                        if (!missing.isEmpty()) result.put("nextStep",
                                "PDFs attached; save reviewed solutions for missingPageSolutions using workbook_solutions.save and verify workbook_solutions.get. Do not report complete until every page is covered.");
                    }
                    return result;
                }));
    }

    private List<WorkbookPageSolutionService.PageSolution> notesAfterAppend(AuthenticatedUser teacher,String eventId,
            UUID studentId,UUID draftId,byte[] personalWorkbook,byte[] sharedWorkbook,byte[] draft,int mergedPages,
            List<WorkbookPageSolutionService.PageSolution> draftSolutions) {
        int draftPages = pageCount(draft);
        int offset = mergedPages - draftPages;
        var generated = drafts.pageSolutionsForDraft(teacher,draftId);
        var current = pageSolutions.forLesson(teacher.id(),eventId,studentId);
        // Existing notes of an identical PDF belong to the draft itself.
        // During legacy repair the front is instead inherited from the shared PDF.
        boolean identicalPersonal = personalWorkbook != null && Arrays.equals(personalWorkbook,draft);
        boolean identicalShared = personalWorkbook == null && sharedWorkbook != null && Arrays.equals(sharedWorkbook,draft);
        List<WorkbookPageSolutionService.PageSolution> front = current;
        if (identicalPersonal || identicalShared) {
            generated = WorkbookPageSolutionService.overlayDraftNotes(draftPages,generated,current);
            front = identicalPersonal && offset > 0 ? pageSolutions.forCommonLesson(teacher.id(),eventId) : List.of();
        }
        var approved = WorkbookPageSolutionService.overlayDraftNotes(draftPages,generated,draftSolutions);
        return WorkbookPageSolutionService.afterAppend(front,offset,draftPages,approved);
    }

    static String solutionsDigest(List<WorkbookPageSolutionService.PageSolution> pages) {
        try {
            var digest = java.security.MessageDigest.getInstance("SHA-256");
            for (var page : pages) {
                if (page == null) continue;
                digest.update((page.pageNumber() + "\u0000" + (page.text() == null ? "" : page.text()) + "\u0001")
                        .getBytes(java.nio.charset.StandardCharsets.UTF_8));
            }
            return java.util.HexFormat.of().formatHex(digest.digest());
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private void validate(AuthenticatedUser actor, UUID teacherId, String eventId,
            UUID studentId, UUID draftId) {
        AuthenticatedUser teacher = access.requireTeacher(actor, teacherId);
        workbooks.requireLessonStudent(teacher, eventId, studentId);
        for (String kind : List.of("workbook", "answers"))
            if (!eventId.equals(drafts.previewFile(teacher, draftId, kind).eventId()))
                throw new IllegalArgumentException("The draft belongs to a different lesson");
    }

    /**
     * Pure PDF assembly used by the reviewed-draft route. The source PDFs are
     * never mutated, and any corrupt document or oversized result fails before
     * touching either personal slot.
     */
    static MergePdf assemble(PublicationMode mode, byte[] personal, byte[] shared, byte[] draft, UUID draftId) {
        if (mode == PublicationMode.REPLACE) {
            LessonPdfUpload.validate(draft);
            return new MergePdf(draft, pageCount(draft), false);
        }
        if (mode == PublicationMode.APPEND && personal != null && Arrays.equals(personal, draft)) {
            LessonPdfUpload.validate(personal);
            return new MergePdf(personal, pageCount(personal), false);
        }
        return addPages(personal, shared, draft, draftId);
    }

    static MergePdf addPages(byte[] personal, byte[] shared, byte[] draft, UUID draftId) {
        LessonPdfUpload.validate(draft);
        if (personal != null) LessonPdfUpload.validate(personal);
        if (shared != null) LessonPdfUpload.validate(shared);

        if (personal != null && containsDraftId(personal, draftId))
            return new MergePdf(personal, pageCount(personal), true);

        if (personal != null && Arrays.equals(personal, draft)) {
            // A previous version already attached this draft as a single PDF.
            // Inherit the older shared workbook only once, if it exists.
            if (shared == null || Arrays.equals(shared, personal))
                return new MergePdf(personal, pageCount(personal), false);
            return merge(shared, personal, draftId);
        }

        if (personal != null) return merge(personal, draft, draftId);
        if (shared != null && !Arrays.equals(shared, draft))
            return merge(shared, draft, draftId);
        return new MergePdf(draft, pageCount(draft), false);
    }

    record MergePdf(byte[] bytes, int pages, boolean combined) {}

    private static boolean containsDraftId(byte[] pdf, UUID draftId) {
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            String metadata = doc.getDocumentInformation().getCustomMetadataValue(DRAFT_IDS_METADATA);
            return metadata != null && Arrays.asList(metadata.split(",")).contains(draftId.toString());
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Stored PDF is not readable", ex);
        }
    }

    private static int pageCount(byte[] pdf) {
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            return doc.getNumberOfPages();
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "PDF is not readable", ex);
        }
    }

    private static MergePdf merge(byte[] base, byte[] addition, UUID draftId) {
        try (PDDocument existing = Loader.loadPDF(base);
             PDDocument extra = Loader.loadPDF(addition)) {
            int expected = existing.getNumberOfPages() + extra.getNumberOfPages();
            if (expected > MAX_COMBINED_PAGES)
                throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Combined workbook exceeds 1000 A4 pages");
            String previous = existing.getDocumentInformation().getCustomMetadataValue(DRAFT_IDS_METADATA);
            List<String> ids = new ArrayList<>();
            if (previous != null && !previous.isBlank()) ids.addAll(Arrays.asList(previous.split(",")));
            if (!ids.contains(draftId.toString())) ids.add(draftId.toString());
            new PDFMergerUtility().appendDocument(existing, extra);
            existing.getDocumentInformation().setCustomMetadataValue(DRAFT_IDS_METADATA, String.join(",", ids));
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            existing.save(out);
            byte[] combined = out.toByteArray();
            LessonPdfUpload.validate(combined);
            return new MergePdf(combined, expected, true);
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Could not combine the existing and new workbook PDFs; previous files remain unchanged", ex);
        }
    }
}
