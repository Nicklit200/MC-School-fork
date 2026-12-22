package com.mcschool.flashcard.lessons;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import javax.imageio.ImageIO;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

import jakarta.annotation.PreDestroy;

/**
 * Pilot accounts (feature WORKBOOK_AUTO_SOLUTIONS): after a workbook PDF is attached, its pages are read
 * by the AI, solved, checked in a second pass and stored as page solutions in the teacher's answers panel.
 * Pages that already have notes (for example from a generated draft) are left as they are.
 * Other teachers are not affected: nothing runs for them.
 */
@Service
public class WorkbookAutoSolutionService {
    /** A workbook PDF was attached: studentId for a pupil's personal workbook, null for the common one. */
    public record WorkbookAttached(UUID teacherId, String eventId, UUID studentId) {}

    static final int MAX_PAGES = 40;
    static final int PAGES_PER_CALL = 3;
    private static final float DPI = 110f;
    private static final Logger LOG = LoggerFactory.getLogger(WorkbookAutoSolutionService.class);

    private final WorkbookPageSolutionService solutions;
    private final AiLessonPilotService ai;
    private final ExecutorService worker = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "workbook-auto-solutions");
        thread.setDaemon(true);
        return thread;
    });
    private final Set<WorkbookAttached> pending = ConcurrentHashMap.newKeySet();

    public WorkbookAutoSolutionService(WorkbookPageSolutionService solutions, AiLessonPilotService ai) {
        this.solutions = solutions;
        this.ai = ai;
    }

    @PreDestroy
    void stop() { worker.shutdownNow(); }

    /** Runs after the upload's transaction committed, so the analysis reads the stored PDF. */
    @TransactionalEventListener(fallbackExecution = true)
    public void onAttached(WorkbookAttached event) {
        if (event == null || !WorkbookPageSolutionService.enabledFor(event.teacherId()) || !ai.isConfigured()) return;
        if (!pending.add(event)) return;
        worker.submit(() -> {
            pending.remove(event);
            try {
                analyze(event);
            } catch (RuntimeException ex) {
                LOG.warn("Workbook auto solutions failed event={} type={}", event.eventId(), ex.getClass().getSimpleName());
            }
        });
    }

    void analyze(WorkbookAttached event) {
        var target = solutions.autoTarget(event.teacherId(), event.eventId(), event.studentId()).orElse(null);
        if (target == null) return;
        List<Map<String, Object>> images = new ArrayList<>();
        try (PDDocument pdf = Loader.loadPDF(target.pdf())) {
            int pages = Math.min(pdf.getNumberOfPages(), MAX_PAGES);
            PDFRenderer renderer = new PDFRenderer(pdf);
            for (int i = 0; i < pages; i++) {
                int pageNumber = i + 1;
                if (target.coveredPages().contains(pageNumber)) continue;
                // Blank pages (room for writing, pages that carry an interactive) have nothing to solve.
                if (!pdf.getPage(i).hasContents()) continue;
                images.add(Map.of("pageNumber", pageNumber, "imageDataUrl", png(renderer.renderImageWithDPI(i, DPI, ImageType.RGB))));
            }
        } catch (java.io.IOException ex) {
            throw new IllegalStateException("Workbook PDF could not be read", ex);
        }
        int written = 0;
        for (int from = 0; from < images.size(); from += PAGES_PER_CALL) {
            var batch = images.subList(from, Math.min(images.size(), from + PAGES_PER_CALL));
            var pages = ai.workbookPageSolutions(batch).stream()
                    .map(p -> new WorkbookPageSolutionService.PageSolution(p.pageNumber(), p.text())).toList();
            int stored = solutions.writeAuto(target, pages);
            // The workbook was replaced meanwhile: its own upload starts a new analysis.
            if (stored == 0 && !pages.isEmpty()) break;
            written += stored;
        }
        LOG.info("Workbook auto solutions event={} pupil={} pagesAnalyzed={} pagesWritten={}",
                event.eventId(), event.studentId() != null, images.size(), written);
    }

    static String png(BufferedImage image) throws java.io.IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(out.toByteArray());
    }
}
