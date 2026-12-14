package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import javax.imageio.ImageIO;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.springframework.stereotype.Service;

/**
 * Ready pictures of workbook pages, so a tablet can show a page without
 * downloading and rasterising the PDF first.
 *
 * <p>Every call is authorised by {@link OnlineClassDocumentService} exactly like
 * the PDF itself. Pictures are kept in memory by document version, never on disk.
 */
@Service
public class OnlineClassPageImageService {
    /** Widths the board asks for. Larger levels stay on the device. */
    static final Set<Integer> WIDTHS = Set.of(600, 1200);
    static final int MAX_PAGES = 200;
    private static final long CACHE_BYTES = 96L * 1024 * 1024;
    private static final int META_ENTRIES = 64;

    public record PageSize(double width, double height) {}
    public record Meta(long version, List<PageSize> pages) {}

    private final OnlineClassDocumentService documents;
    /** One page at a time: a raster of a large page takes tens of megabytes. */
    private final Semaphore rendering = new Semaphore(1);
    private final LinkedHashMap<String, byte[]> images = new LinkedHashMap<>(64, 0.75f, true);
    private long imageBytes;
    private final LinkedHashMap<String, Meta> metas = new LinkedHashMap<>(64, 0.75f, true) {
        @Override protected boolean removeEldestEntry(java.util.Map.Entry<String, Meta> eldest) { return size() > META_ENTRIES; }
    };

    public OnlineClassPageImageService(OnlineClassDocumentService documents) {
        this.documents = documents;
    }

    /** Page count and sizes of the current document; empty when the board has none. */
    public Optional<Meta> meta(AuthenticatedUser caller, UUID classId, String boardId) {
        var revision = documents.revision(caller, classId, boardId);
        long version = revision.version();
        if (version == 0 || !revision.pageImages()) return Optional.empty();
        String key = key(classId, boardId, version);
        synchronized (metas) {
            Meta known = metas.get(key);
            if (known != null) return Optional.of(known);
        }
        Optional<byte[]> pdf = documents.workbookAtVersion(caller, classId, boardId, version);
        if (pdf.isEmpty()) return Optional.empty(); // publication raced the revision probe; retry next poll
        Meta meta = new Meta(version, sizes(pdf.get()));
        synchronized (metas) { metas.put(key, meta); }
        return Optional.of(meta);
    }

    /** PNG of one zero-based page, {@code width} pixels wide. */
    public byte[] image(AuthenticatedUser caller, UUID classId, String boardId, long version, int page, int width) {
        if (!WIDTHS.contains(width)) throw new IllegalArgumentException("Unsupported page width");
        if (page < 0 || page >= MAX_PAGES) throw new IllegalArgumentException("Unsupported page");
        // Authorises the caller for this board and pins the picture to what they may see now.
        var revision = documents.revision(caller, classId, boardId);
        if (!revision.pageImages() || revision.version() == 0 || revision.version() != version) {
            throw new ResourceNotFoundException("Page image not found");
        }
        String key = key(classId, boardId, version) + '|' + page + '|' + width;
        synchronized (images) {
            byte[] known = images.get(key);
            if (known != null) return known;
        }
        byte[] pdf = documents.workbookAtVersion(caller, classId, boardId, version)
                .orElseThrow(() -> new ResourceNotFoundException("Page image not found"));
        byte[] png;
        rendering.acquireUninterruptibly();
        try {
            synchronized (images) {
                byte[] known = images.get(key);
                if (known != null) return known;
            }
            png = render(pdf, page, width);
        } finally {
            rendering.release();
        }
        synchronized (images) {
            if (images.put(key, png) == null) imageBytes += png.length;
            var eldest = images.entrySet().iterator();
            while (imageBytes > CACHE_BYTES && eldest.hasNext()) {
                var entry = eldest.next();
                if (entry.getKey().equals(key)) continue;
                imageBytes -= entry.getValue().length;
                eldest.remove();
            }
        }
        return png;
    }

    private static String key(UUID classId, String boardId, long version) {
        return classId + "|" + (boardId == null ? "" : boardId) + '|' + version;
    }

    static List<PageSize> sizes(byte[] pdf) {
        try (PDDocument document = Loader.loadPDF(pdf)) {
            List<PageSize> pages = new ArrayList<>();
            for (var page : document.getPages()) {
                if (pages.size() >= MAX_PAGES) break;
                PDRectangle box = page.getCropBox();
                boolean sideways = page.getRotation() % 180 != 0;
                pages.add(sideways ? new PageSize(box.getHeight(), box.getWidth()) : new PageSize(box.getWidth(), box.getHeight()));
            }
            return List.copyOf(pages);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    static byte[] render(byte[] pdf, int page, int width) {
        try (PDDocument document = Loader.loadPDF(pdf)) {
            if (page >= document.getNumberOfPages()) throw new ResourceNotFoundException("Page image not found");
            var source = document.getPage(page);
            PDRectangle box = source.getCropBox();
            float points = source.getRotation() % 180 != 0 ? box.getHeight() : box.getWidth();
            BufferedImage image = new PDFRenderer(document).renderImage(page, width / points, ImageType.RGB);
            ByteArrayOutputStream out = new ByteArrayOutputStream(256 * 1024);
            ImageIO.write(image, "png", out);
            image.flush();
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
