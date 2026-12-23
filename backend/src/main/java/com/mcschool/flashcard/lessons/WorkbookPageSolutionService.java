package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Per page "how to solve" notes for the teacher, shown beside each workbook page in the lesson.
 * ChatGPT writes them through MCP when a workbook is attached, so the server spends no AI tokens.
 * Pilot: only the school owner's account.
 */
@Service
public class WorkbookPageSolutionService {
    static final UUID OWNER_ID = AiLessonPilotService.PILOT_TEACHER_ID;
    static final int MAX_PAGES = 200;
    // One task's worked solution may run to several A4 pages of text; the sheet scrolls.
    static final int MAX_TEXT = 40_000;
    private static final String COMMON = "COMMON";

    public record PageSolution(int pageNumber, String text) {}
    public record SaveRequest(UUID studentId, List<PageSolution> pages) {}
    public record SolutionsResponse(boolean enabled, String eventId, UUID studentId, String source,
                                    long workbookVersion, boolean workbookExists, List<PageSolution> pages) {}
    record Source(String scopeKey, String source, long version) {}

    private final JdbcTemplate db;
    private final PersonalLessonWorkbookRepository personal;
    private final PersonalLessonWorkbookService personalService;

    public WorkbookPageSolutionService(JdbcTemplate db, PersonalLessonWorkbookRepository personal,
                                       PersonalLessonWorkbookService personalService) {
        this.db = db;
        this.personal = personal;
        this.personalService = personalService;
    }

    private static volatile TeacherFeatureService features;

    static void useFeatures(TeacherFeatureService service) { features = service; }

    /**
     * Pilot switch per teacher account id (table teacher_features, feature WORKBOOK_AUTO_SOLUTIONS):
     * page solutions in the answers panel, workbooks without a separate answers PDF and automatic
     * analysis of uploaded workbooks. Other teachers keep the answers PDF flow.
     */
    public static boolean enabledFor(UUID teacherId) {
        TeacherFeatureService current = features;
        return current == null
                ? TeacherFeatureService.defaultOn(teacherId, TeacherFeatureService.WORKBOOK_AUTO_SOLUTIONS)
                : current.enabled(teacherId, TeacherFeatureService.WORKBOOK_AUTO_SOLUTIONS);
    }

    /** MCP and teacher readback: the solutions that match the workbook the pupil currently gets. */
    public SolutionsResponse get(AuthenticatedUser teacher, String eventId, UUID studentId) {
        requireOwner(teacher);
        if (studentId != null) personalService.requireLessonStudent(teacher, eventId, studentId);
        else requireCommonLesson(teacher.id(), eventId);
        Optional<Source> source = studentId == null ? common(teacher.id(), eventId) : current(teacher.id(), eventId, studentId);
        return new SolutionsResponse(true, eventId, studentId, source.map(Source::source).orElse(null),
                source.map(s -> "PERSONAL".equals(s.source()) ? s.version()+1L : s.version()).orElse(0L), source.isPresent(),
                source.map(s -> read(teacher.id(), eventId, s)).orElse(List.of()));
    }

    /**
     * Save page notes for one workbook. With studentId: that pupil's personal workbook.
     * Without: the common lesson workbook. Page numbers are the PDF page numbers of that file.
     * Given pages are replaced, other pages of the same workbook upload stay as they are.
     */
    @Transactional
    public SolutionsResponse save(AuthenticatedUser teacher, String eventId, SaveRequest request) {
        requireOwner(teacher);
        if (request == null || request.pages() == null || request.pages().isEmpty())
            throw bad("pages must contain at least one page");
        List<PageSolution> pages = validate(request.pages());
        UUID studentId = request.studentId();
        Source source;
        if (studentId != null) {
            personalService.requireLessonStudent(teacher, eventId, studentId);
            source = personal.workbookVersion(teacher.id(), eventId, studentId)
                    .map(version -> new Source(studentId.toString(), "PERSONAL", version))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                            "This pupil has no personal workbook for the lesson. Attach it first, or omit studentId for the common workbook."));
        } else {
            requireCommonLesson(teacher.id(), eventId);
            source = common(teacher.id(), eventId).orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                    "The lesson has no common workbook yet. Attach it first."));
        }
        write(teacher.id(), eventId, source, pages);
        return get(teacher, eventId, studentId);
    }

    /**
     * Personal publish of a reviewed draft: called inside its transaction right after the new
     * personal PDF is stored. Writes the given pages for the pupil's new workbook version.
     */
    public void writePersonalCurrent(UUID teacherId, String eventId, UUID studentId, List<PageSolution> pages) {
        if (!enabledFor(teacherId) || pages == null || pages.isEmpty()) return;
        long version = personal.workbookVersion(teacherId, eventId, studentId)
                .orElseThrow(() -> new IllegalStateException("Personal workbook missing after publication"));
        write(teacherId, eventId, new Source(studentId.toString(), "PERSONAL", version), validate(pages));
    }

    /** Read before pages are added behind a workbook: the notes of the pages that stay in front. */
    public List<PageSolution> beforeAppend(UUID teacherId, String eventId, UUID studentId) {
        return studentId == null ? forCommonLesson(teacherId, eventId) : forLesson(teacherId, eventId, studentId);
    }

    /**
     * Pages were added behind the first {@code previousPages} pages, which made a new workbook version.
     * Called in the same transaction after the new PDF is stored: the earlier notes move to that version.
     */
    public void keepAfterAppend(UUID teacherId, String eventId, UUID studentId, int previousPages, List<PageSolution> before) {
        if (!enabledFor(teacherId) || before == null) return;
        List<PageSolution> kept = before.stream().filter(page -> page.pageNumber() <= previousPages).toList();
        if (kept.isEmpty()) return;
        if (studentId != null) { writePersonalCurrent(teacherId, eventId, studentId, kept); return; }
        write(teacherId, eventId, common(teacherId, eventId)
                .orElseThrow(() -> new IllegalStateException("Common workbook missing after append")), validate(kept));
    }

    /**
     * A workbook was uploaded again. Pages at the front that look exactly the same as before keep
     * their notes, so "the same workbook plus new tasks" loses nothing. From the first changed page
     * on, the tasks differ and old notes would be wrong. Same transaction, after the new PDF is stored.
     */
    public void keepAfterUpload(UUID teacherId, String eventId, UUID studentId, byte[] oldPdf, byte[] newPdf,
                                List<PageSolution> before) {
        if (oldPdf == null || !enabledFor(teacherId) || before == null || before.isEmpty()) return;
        int lastNoted = before.stream().mapToInt(PageSolution::pageNumber).max().orElse(0);
        keepAfterAppend(teacherId, eventId, studentId, unchangedFrontPages(oldPdf, newPdf, lastNoted), before);
    }

    /** Compares rendered pages: fractions are drawings, so page text alone would call different tasks equal. */
    static int unchangedFrontPages(byte[] oldPdf, byte[] newPdf, int limit) {
        if (java.util.Arrays.equals(oldPdf, newPdf)) return limit;
        int same = 0;
        try (var old = org.apache.pdfbox.Loader.loadPDF(oldPdf); var next = org.apache.pdfbox.Loader.loadPDF(newPdf)) {
            var oldPages = new org.apache.pdfbox.rendering.PDFRenderer(old);
            var newPages = new org.apache.pdfbox.rendering.PDFRenderer(next);
            int pages = Math.min(limit, Math.min(old.getNumberOfPages(), next.getNumberOfPages()));
            while (same < pages && sameImage(oldPages.renderImage(same), newPages.renderImage(same))) same++;
        } catch (java.io.IOException | RuntimeException ex) {
            // Unreadable for the comparison: keep only what was proven equal, the upload itself goes on.
            return same;
        }
        return same;
    }

    private static boolean sameImage(java.awt.image.BufferedImage a, java.awt.image.BufferedImage b) {
        int width = a.getWidth(), height = a.getHeight();
        return width == b.getWidth() && height == b.getHeight() && java.util.Arrays.equals(
                a.getRGB(0, 0, width, height, null, 0, width), b.getRGB(0, 0, width, height, null, 0, width));
    }

    private void write(UUID teacherId, String eventId, Source source, List<PageSolution> pages) {
        // Rows of an older upload can never show again; drop them. Same-upload pages are upserted.
        db.update("""
            DELETE FROM workbook_page_solutions WHERE teacher_id=? AND event_id=? AND scope_key=?
              AND (source<>? OR source_version<>?)
            """, teacherId, eventId, source.scopeKey(), source.source(), source.version());
        for (PageSolution page : pages) db.update("""
            INSERT INTO workbook_page_solutions(teacher_id,event_id,scope_key,source,source_version,page_number,solution)
            VALUES (?,?,?,?,?,?,?)
            ON CONFLICT (teacher_id,event_id,scope_key,page_number) DO UPDATE
            SET source=EXCLUDED.source,source_version=EXCLUDED.source_version,solution=EXCLUDED.solution,updated_at=now()
            """, teacherId, eventId, source.scopeKey(), source.source(), source.version(), page.pageNumber(), page.text());
    }

    /**
     * Page solutions after appending a draft of {@code draftPages} pages behind {@code offset}
     * existing pages: earlier pages keep their solutions, draft pages are shifted by the offset.
     */
    static List<PageSolution> afterAppend(List<PageSolution> before, int offset, int draftPages,
                                          List<PageSolution> draft) {
        List<PageSolution> combined = new ArrayList<>();
        for (PageSolution page : before) if (page.pageNumber() <= offset) combined.add(page);
        if (draft != null) for (PageSolution page : draft) {
            if (page == null || page.pageNumber() < 1 || page.pageNumber() > draftPages)
                throw bad("pageSolutions pageNumber must be 1.." + draftPages + " (pages of the reviewed draft PDF)");
            combined.add(new PageSolution(page.pageNumber() + offset, page.text()));
        }
        return combined.isEmpty() ? combined : validate(combined);
    }

    /** Lesson room: caller already proved it is the host of this class for this pupil. */
    public List<PageSolution> forLesson(UUID teacherId, String eventId, UUID studentId) {
        if (!enabledFor(teacherId) || eventId == null || studentId == null) return List.of();
        return current(teacherId, eventId, studentId).map(source -> read(teacherId, eventId, source)).orElse(List.of());
    }

    /** The shared workbook's notes: for inheriting old shared pages and for the host's shared board. */
    public List<PageSolution> forCommonLesson(UUID teacherId,String eventId) {
        if (!enabledFor(teacherId) || eventId == null) return List.of();
        return common(teacherId,eventId).map(source -> read(teacherId,eventId,source)).orElse(List.of());
    }

    /** Explicitly reviewed notes override automatic notes on the same draft page. */
    static List<PageSolution> overlayDraftNotes(int draftPages,List<PageSolution> fallback,List<PageSolution> reviewed) {
        var merged = new java.util.TreeMap<Integer,PageSolution>();
        for (var note:afterAppend(List.of(),0,draftPages,fallback)) merged.put(note.pageNumber(),note);
        for (var note:afterAppend(List.of(),0,draftPages,reviewed)) merged.put(note.pageNumber(),note);
        return validate(new ArrayList<>(merged.values()));
    }

    /** An uploaded workbook to analyze automatically: the exact upload, its PDF and the pages that already have notes. */
    public record AutoTarget(UUID teacherId, String eventId, UUID studentId, String scopeKey, String source,
                             long version, byte[] pdf, Set<Integer> coveredPages) {}

    /**
     * Pilot accounts only: the workbook a pupil (studentId) or the common board (null) shows now.
     * Empty when the feature is off or no workbook is attached.
     */
    public Optional<AutoTarget> autoTarget(UUID teacherId, String eventId, UUID studentId) {
        if (!enabledFor(teacherId) || eventId == null) return Optional.empty();
        Optional<Source> source;
        List<byte[]> pdf;
        if (studentId != null) {
            source = personal.workbookVersion(teacherId, eventId, studentId)
                    .map(version -> new Source(studentId.toString(), "PERSONAL", version));
            pdf = db.query("SELECT workbook_pdf FROM personal_lesson_workbooks WHERE teacher_id=? AND event_id=? AND student_id=?",
                    (rs, i) -> rs.getBytes(1), teacherId, eventId, studentId);
        } else {
            source = common(teacherId, eventId);
            pdf = db.query("SELECT workbook_pdf FROM lesson_preparations WHERE teacher_id=? AND event_id=?",
                    (rs, i) -> rs.getBytes(1), teacherId, eventId);
        }
        if (source.isEmpty() || pdf.isEmpty() || pdf.get(0) == null || pdf.get(0).length == 0) return Optional.empty();
        Source s = source.get();
        Set<Integer> covered = new java.util.TreeSet<>();
        for (PageSolution page : read(teacherId, eventId, s)) covered.add(page.pageNumber());
        return Optional.of(new AutoTarget(teacherId, eventId, studentId, s.scopeKey(), s.source(), s.version(), pdf.get(0), covered));
    }

    /**
     * Stores automatically prepared notes only while that exact upload is still the current one,
     * and never replaces a page that already has notes. Returns the number of pages written.
     */
    @Transactional
    public int writeAuto(AutoTarget target, List<PageSolution> pages) {
        if (target == null || pages == null || pages.isEmpty() || !enabledFor(target.teacherId())) return 0;
        Optional<Source> now = target.studentId() != null
                ? personal.workbookVersion(target.teacherId(), target.eventId(), target.studentId())
                    .map(version -> new Source(target.studentId().toString(), "PERSONAL", version))
                : common(target.teacherId(), target.eventId());
        Source expected = new Source(target.scopeKey(), target.source(), target.version());
        if (now.isEmpty() || !now.get().equals(expected)) return 0;
        db.update("""
            DELETE FROM workbook_page_solutions WHERE teacher_id=? AND event_id=? AND scope_key=?
              AND (source<>? OR source_version<>?)
            """, target.teacherId(), target.eventId(), expected.scopeKey(), expected.source(), expected.version());
        int written = 0;
        for (PageSolution page : validate(pages)) written += db.update("""
            INSERT INTO workbook_page_solutions(teacher_id,event_id,scope_key,source,source_version,page_number,solution)
            VALUES (?,?,?,?,?,?,?)
            ON CONFLICT (teacher_id,event_id,scope_key,page_number) DO NOTHING
            """, target.teacherId(), target.eventId(), expected.scopeKey(), expected.source(), expected.version(),
                page.pageNumber(), page.text());
        return written;
    }

    /** The pupil sees the personal workbook when one exists, otherwise the common one. */
    private Optional<Source> current(UUID teacherId, String eventId, UUID studentId) {
        Optional<Long> version = personal.workbookVersion(teacherId, eventId, studentId);
        if (version.isPresent()) return Optional.of(new Source(studentId.toString(), "PERSONAL", version.get()));
        return common(teacherId, eventId);
    }

    private Optional<Source> common(UUID teacherId, String eventId) {
        List<Long> versions = db.queryForList("""
            SELECT workbook_version FROM lesson_preparations
            WHERE teacher_id=? AND event_id=? AND workbook_pdf IS NOT NULL AND octet_length(workbook_pdf) > 0
            """, Long.class, teacherId, eventId);
        return versions.isEmpty() ? Optional.empty() : Optional.of(new Source(COMMON, "COMMON", versions.get(0)));
    }

    private List<PageSolution> read(UUID teacherId, String eventId, Source source) {
        return db.query("""
            SELECT page_number, solution FROM workbook_page_solutions
            WHERE teacher_id=? AND event_id=? AND scope_key=? AND source=? AND source_version=?
            ORDER BY page_number
            """, (rs, i) -> new PageSolution(rs.getInt("page_number"), rs.getString("solution")),
                teacherId, eventId, source.scopeKey(), source.source(), source.version());
    }

    private void requireCommonLesson(UUID teacherId, String eventId) {
        Integer count = db.queryForObject("SELECT count(*) FROM lesson_preparations WHERE teacher_id=? AND event_id=?",
                Integer.class, teacherId, eventId);
        if (count == null || count == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found");
    }

    static List<PageSolution> validate(List<PageSolution> pages) {
        if (pages.size() > MAX_PAGES) throw bad("At most " + MAX_PAGES + " pages per save");
        Set<Integer> seen = new HashSet<>();
        List<PageSolution> clean = new ArrayList<>();
        for (PageSolution page : pages) {
            if (page == null || page.pageNumber() < 1 || page.pageNumber() > 1000)
                throw bad("pageNumber must be between 1 and 1000");
            if (!seen.add(page.pageNumber())) throw bad("Duplicate pageNumber " + page.pageNumber());
            String text = page.text() == null ? "" : page.text().strip();
            if (text.isEmpty()) throw bad("Page " + page.pageNumber() + " has no text");
            if (text.length() > MAX_TEXT) throw bad("Page " + page.pageNumber() + " text is longer than " + MAX_TEXT + " characters");
            clean.add(new PageSolution(page.pageNumber(), text));
        }
        clean.sort(java.util.Comparator.comparingInt(PageSolution::pageNumber));
        return clean;
    }

    private static void requireOwner(AuthenticatedUser teacher) {
        if (teacher == null || teacher.role() != Role.TEACHER || !enabledFor(teacher.id()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Page solutions are not enabled for this teacher account");
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
