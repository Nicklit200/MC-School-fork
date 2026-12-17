package com.mcschool.flashcard.homeworks;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.homeworks.dto.HomeworkPageOverlayRequest;
import com.mcschool.flashcard.homeworks.dto.HomeworkResponse;
import com.mcschool.flashcard.homeworks.dto.SubmitHomeworkRequest;
import com.mcschool.flashcard.notifications.PushSubscription;
import com.mcschool.flashcard.notifications.PushSubscriptionRepository;
import com.mcschool.flashcard.notifications.WebPushService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class HomeworkPdfService {

    private static final long MAX_PDF_BYTES = 25L * 1024L * 1024L;
    private static final long MAX_SUBMISSION_BYTES = 60L * 1024L * 1024L;
    private static final int MAX_SUBMISSION_FILES = 12;
    private static final float PAGE_RENDER_DPI = 144f;
    private static final ZoneId SCHOOL_ZONE = ZoneId.of("Europe/Berlin");

    private final HomeworkRepository homeworkRepository;
    private final UserRepository userRepository;
    private final PushSubscriptionRepository pushSubscriptionRepository;
    private final WebPushService webPushService;

    private org.springframework.context.ApplicationEventPublisher events;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setEvents(org.springframework.context.ApplicationEventPublisher events) { this.events = events; }

    /** Tells the AI check that a homework was handed in; it runs after this transaction commits. */
    private void handedIn(Homework homework) {
        User teacher = homework.getStudent().getTeacher();
        if (events != null && teacher != null) events.publishEvent(new HomeworkAutoCheckService.HomeworkHandedIn(homework.getId(), teacher.getId()));
    }

    public HomeworkPdfService(HomeworkRepository homeworkRepository,
                              UserRepository userRepository,
                              PushSubscriptionRepository pushSubscriptionRepository,
                              WebPushService webPushService) {
        this.homeworkRepository = homeworkRepository;
        this.userRepository = userRepository;
        this.pushSubscriptionRepository = pushSubscriptionRepository;
        this.webPushService = webPushService;
    }

    @Transactional
    public HomeworkResponse createWorksheetHomework(AuthenticatedUser teacher,
                                                     UUID studentId,
                                                     LocalDate startDate,
                                                     MultipartFile file) {
        User student = requireOwnedStudent(teacher.id(), studentId);
        PdfUpload pdf = readPdf(file);
        Homework homework = homeworkRepository.save(Homework.create(student, startDate));
        homework.attachWorksheet(pdf.filename(), pdf.bytes(), pdf.pageCount());
        if (startDate.equals(LocalDate.now(SCHOOL_ZONE))) notifyTodayAssignment(homework);
        return HomeworkResponse.from(homework, Map.of());
    }

    @Transactional
    public void uploadWorksheet(AuthenticatedUser teacher, UUID homeworkId, MultipartFile file) {
        Homework homework = requireTeacherHomework(teacher.id(), homeworkId);
        boolean firstAssignment = !homework.hasWorksheet();
        PdfUpload pdf = readPdf(file);
        homework.attachWorksheet(pdf.filename(), pdf.bytes(), pdf.pageCount());
        if (firstAssignment && homework.getStartDate().equals(LocalDate.now(SCHOOL_ZONE))) notifyTodayAssignment(homework);
    }

    @Transactional(readOnly = true)
    public byte[] teacherWorksheet(AuthenticatedUser teacher, UUID homeworkId) {
        Homework homework = requireTeacherHomework(teacher.id(), homeworkId);
        ensureWorksheet(homework);
        return homework.getWorksheetPdf();
    }

    @Transactional(readOnly = true)
    public String worksheetFilename(AuthenticatedUser teacher, UUID homeworkId) {
        Homework homework = requireTeacherHomework(teacher.id(), homeworkId);
        ensureWorksheet(homework);
        String filename = homework.getWorksheetFilename();
        return filename == null || filename.isBlank() ? "worksheet.pdf" : filename;
    }

    /**
     * Download the student's original worksheet. Do not expose submitted answers
     * and never resolve the homework without its owning student's ID.
     */
    @Transactional(readOnly = true)
    public WorksheetDownload studentWorksheet(AuthenticatedUser student, UUID homeworkId) {
        Homework homework = requireStudentHomework(student.id(), homeworkId);
        ensureWorksheet(homework);
        String filename = homework.getWorksheetFilename();
        return new WorksheetDownload(homework.getWorksheetPdf(),
                filename == null || filename.isBlank() ? "worksheet.pdf" : filename);
    }

    public record WorksheetDownload(byte[] bytes, String filename) {}

    @Transactional(readOnly = true)
    public byte[] renderTeacherPage(AuthenticatedUser teacher, UUID homeworkId, int pageIndex) {
        Homework homework = requireTeacherHomework(teacher.id(), homeworkId);
        ensureWorksheet(homework);
        validatePageIndex(homework, pageIndex);
        return renderPdfPage(homework.getWorksheetPdf(), pageIndex);
    }

    @Transactional(readOnly = true)
    public byte[] renderStudentPage(AuthenticatedUser student, UUID homeworkId, int pageIndex) {
        Homework homework = requireStudentHomework(student.id(), homeworkId);
        ensureWorksheet(homework);
        validatePageIndex(homework, pageIndex);
        byte[] sourcePdf = homework.isSubmitted() ? homework.getSubmittedPdf() : homework.getWorksheetPdf();
        return renderPdfPage(sourcePdf, pageIndex);
    }

    @Transactional(readOnly = true)
    public int teacherSubmissionPageCount(AuthenticatedUser teacher, UUID homeworkId) {
        Homework homework = requireTeacherHomework(teacher.id(), homeworkId);
        ensureSubmission(homework);
        return pdfPageCount(homework.getSubmittedPdf());
    }

    @Transactional(readOnly = true)
    public byte[] renderTeacherSubmissionPage(AuthenticatedUser teacher, UUID homeworkId, int pageIndex) {
        Homework homework = requireTeacherHomework(teacher.id(), homeworkId);
        ensureSubmission(homework);
        int pageCount = pdfPageCount(homework.getSubmittedPdf());
        if (pageIndex < 0 || pageIndex >= pageCount) {
            throw new ResourceNotFoundException("Homework submission page not found");
        }
        return renderPdfPage(homework.getSubmittedPdf(), pageIndex);
    }

    private void validatePageIndex(Homework homework, int pageIndex) {
        if (pageIndex < 0 || pageIndex >= homework.getWorksheetPageCount()) {
            throw new ResourceNotFoundException("Homework page not found");
        }
    }

    private int pdfPageCount(byte[] sourcePdf) {
        try (PDDocument document = Loader.loadPDF(sourcePdf)) {
            return document.getNumberOfPages();
        } catch (IOException e) {
            throw new IllegalStateException("Could not read homework PDF", e);
        }
    }

    private byte[] renderPdfPage(byte[] sourcePdf, int pageIndex) {
        try (PDDocument document = Loader.loadPDF(sourcePdf); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDFRenderer renderer = new PDFRenderer(document);
            BufferedImage image = renderer.renderImageWithDPI(pageIndex, PAGE_RENDER_DPI, ImageType.RGB);
            ImageIO.write(image, "png", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Could not render homework PDF", e);
        }
    }

    @Transactional
    public void submit(AuthenticatedUser student, UUID homeworkId, SubmitHomeworkRequest request) {
        Homework homework = requireStudentHomework(student.id(), homeworkId);
        ensureWorksheet(homework);
        if (homework.isSubmitted()) throw new IllegalArgumentException("Homework has already been submitted");
        try (PDDocument document = Loader.loadPDF(homework.getWorksheetPdf()); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            for (HomeworkPageOverlayRequest overlay : request.overlays()) {
                if (overlay.pageIndex() < 0 || overlay.pageIndex() >= document.getNumberOfPages()) throw new IllegalArgumentException("Invalid page index");
                byte[] png = decodeBase64Image(overlay.imageBase64());
                PDPage page = document.getPage(overlay.pageIndex());
                PDRectangle box = page.getCropBox();
                PDImageXObject image = PDImageXObject.createFromByteArray(document, png, "homework-overlay-" + overlay.pageIndex());
                try (PDPageContentStream content = new PDPageContentStream(document, page, PDPageContentStream.AppendMode.APPEND, true, true)) {
                    content.drawImage(image, box.getLowerLeftX(), box.getLowerLeftY(), box.getWidth(), box.getHeight());
                }
            }
            document.save(out);
            String baseName = homework.getWorksheetFilename() == null ? "homework" : homework.getWorksheetFilename().replaceFirst("(?i)\\.pdf$", "");
            homework.submitWorksheet(baseName + "-submitted.pdf", out.toByteArray(), Instant.now());
            handedIn(homework);
        } catch (IOException e) {
            throw new IllegalStateException("Could not create submitted PDF", e);
        }
    }

    @Transactional
    public void submitFile(AuthenticatedUser student, UUID homeworkId, MultipartFile file) {
        submitFiles(student, homeworkId, List.of(file));
    }

    @Transactional
    public void submitFiles(AuthenticatedUser student, UUID homeworkId, List<MultipartFile> files) {
        Homework homework = requireStudentHomework(student.id(), homeworkId);
        ensureWorksheet(homework);
        if (homework.isSubmitted()) throw new IllegalArgumentException("Homework has already been submitted");
        if (files == null || files.isEmpty()) throw new IllegalArgumentException("At least one submission file is required");
        if (files.size() > MAX_SUBMISSION_FILES) throw new IllegalArgumentException("Too many submission files");

        long totalBytes = files.stream().filter(file -> file != null).mapToLong(MultipartFile::getSize).sum();
        if (totalBytes > MAX_SUBMISSION_BYTES) throw new IllegalArgumentException("Submission files are too large");

        try {
            byte[] combinedPdf = homework.getWorksheetPdf();
            for (MultipartFile file : files) {
                byte[] answerPdf = submissionFileToPdf(file);
                combinedPdf = appendPdf(combinedPdf, answerPdf);
            }
            String baseName = homework.getWorksheetFilename() == null ? "homework" : homework.getWorksheetFilename().replaceFirst("(?i)\\.pdf$", "");
            homework.submitWorksheet(baseName + "-submitted.pdf", combinedPdf, Instant.now());
            handedIn(homework);
        } catch (IOException e) {
            throw new IllegalArgumentException("Could not read submission file", e);
        }
    }

    private byte[] submissionFileToPdf(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("Submission file is required");
        if (file.getSize() > MAX_PDF_BYTES) throw new IllegalArgumentException("One submission file is too large");
        String filename = file.getOriginalFilename() == null ? "homework" : file.getOriginalFilename();
        String lower = filename.toLowerCase();
        byte[] bytes = file.getBytes();
        if (lower.endsWith(".pdf") || "application/pdf".equalsIgnoreCase(file.getContentType())) {
            try (PDDocument document = Loader.loadPDF(bytes)) {
                if (document.getNumberOfPages() == 0) throw new IllegalArgumentException("PDF has no pages");
            }
            return bytes;
        }
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".png")
                || "image/jpeg".equalsIgnoreCase(file.getContentType()) || "image/png".equalsIgnoreCase(file.getContentType())) {
            return imageToPdf(bytes);
        }
        throw new IllegalArgumentException("Only PDF, JPG and PNG files are supported");
    }

    @Transactional(readOnly = true)
    public byte[] teacherSubmission(AuthenticatedUser teacher, UUID homeworkId) {
        Homework homework = requireTeacherHomework(teacher.id(), homeworkId);
        ensureSubmission(homework);
        return homework.getSubmittedPdf();
    }

    @Transactional(readOnly = true)
    public String submissionFilename(AuthenticatedUser teacher, UUID homeworkId) {
        Homework homework = requireTeacherHomework(teacher.id(), homeworkId);
        ensureSubmission(homework);
        return homework.getSubmittedFilename();
    }

    private byte[] appendPdf(byte[] originalWorksheetPdf, byte[] studentAnswerPdf) throws IOException {
        try (PDDocument worksheet = Loader.loadPDF(originalWorksheetPdf); PDDocument answer = Loader.loadPDF(studentAnswerPdf); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            for (PDPage page : answer.getPages()) worksheet.importPage(page);
            worksheet.save(out);
            return out.toByteArray();
        }
    }

    private byte[] imageToPdf(byte[] imageBytes) throws IOException {
        BufferedImage imageInfo = ImageIO.read(new ByteArrayInputStream(imageBytes));
        if (imageInfo == null) throw new IllegalArgumentException("Could not read image");
        boolean landscape = imageInfo.getWidth() > imageInfo.getHeight();
        PDRectangle pageSize = landscape ? new PDRectangle(PDRectangle.A4.getHeight(), PDRectangle.A4.getWidth()) : PDRectangle.A4;
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(pageSize);
            document.addPage(page);
            PDImageXObject image = PDImageXObject.createFromByteArray(document, imageBytes, "student-photo");
            float margin = 24f;
            float availableWidth = pageSize.getWidth() - margin * 2;
            float availableHeight = pageSize.getHeight() - margin * 2;
            float scale = Math.min(availableWidth / image.getWidth(), availableHeight / image.getHeight());
            float width = image.getWidth() * scale;
            float height = image.getHeight() * scale;
            float x = (pageSize.getWidth() - width) / 2;
            float y = (pageSize.getHeight() - height) / 2;
            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                content.drawImage(image, x, y, width, height);
            }
            document.save(out);
            return out.toByteArray();
        }
    }

    private PdfUpload readPdf(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("PDF file is required");
        if (file.getSize() > MAX_PDF_BYTES) throw new IllegalArgumentException("PDF is too large");
        String filename = file.getOriginalFilename() == null ? "worksheet.pdf" : file.getOriginalFilename();
        if (!filename.toLowerCase().endsWith(".pdf")) throw new IllegalArgumentException("Only PDF files are supported");
        try {
            byte[] bytes = file.getBytes();
            try (PDDocument document = Loader.loadPDF(bytes)) {
                if (document.getNumberOfPages() == 0) throw new IllegalArgumentException("PDF has no pages");
                return new PdfUpload(filename, bytes, document.getNumberOfPages());
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("Could not read PDF", e);
        }
    }

    private void notifyTodayAssignment(Homework homework) {
        if (!webPushService.isConfigured()) return;
        String url = "/student/homeworks/" + homework.getId() + "/worksheet";
        for (PushSubscription subscription : pushSubscriptionRepository.findAllByUserId(homework.getStudent().getId())) {
            try {
                webPushService.send(subscription, "Mindcrafti School", "Тебе задана новая домашняя работа на сегодня 📝", url);
            } catch (RuntimeException ignored) {
            }
        }
    }

    private byte[] decodeBase64Image(String value) {
        String payload = value;
        int comma = value.indexOf(',');
        if (comma >= 0) payload = value.substring(comma + 1);
        try {
            return Base64.getDecoder().decode(payload);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid drawing data", e);
        }
    }

    private void ensureWorksheet(Homework homework) {
        if (!homework.hasWorksheet() || homework.getWorksheetPageCount() == null) throw new ResourceNotFoundException("Homework PDF not found");
    }

    private void ensureSubmission(Homework homework) {
        if (!homework.isSubmitted()) throw new ResourceNotFoundException("Homework has not been submitted yet");
    }

    private User requireOwnedStudent(UUID teacherId, UUID studentId) {
        return userRepository.findById(studentId)
                .filter(user -> user.getRole() == Role.STUDENT)
                .filter(user -> !user.isArchived())
                .filter(user -> user.getTeacher() != null && user.getTeacher().getId().equals(teacherId))
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
    }

    private Homework requireTeacherHomework(UUID teacherId, UUID homeworkId) {
        Homework homework = homeworkRepository.findById(homeworkId).orElseThrow(() -> new ResourceNotFoundException("Homework not found"));
        User student = homework.getStudent();
        if (student.getTeacher() == null || !student.getTeacher().getId().equals(teacherId) || student.isArchived()) throw new ResourceNotFoundException("Homework not found");
        return homework;
    }

    private Homework requireStudentHomework(UUID studentId, UUID homeworkId) {
        Homework homework = homeworkRepository.findByIdAndStudentId(homeworkId, studentId).orElseThrow(() -> new ResourceNotFoundException("Homework not found"));
        User student = userRepository.findById(studentId)
                .filter(user -> user.getRole() == Role.STUDENT)
                .filter(user -> !user.isArchived())
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
        if (!homework.getStudent().getId().equals(student.getId())) throw new ResourceNotFoundException("Homework not found");
        return homework;
    }

    private record PdfUpload(String filename, byte[] bytes, int pageCount) {}
}
