package com.mcschool.flashcard.lessons;

import java.io.ByteArrayInputStream;
import java.util.Locale;
import java.util.zip.ZipInputStream;
import javax.xml.stream.XMLInputFactory;
import javax.xml.stream.XMLStreamConstants;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;

/** Extract text, never execute active content or follow external relationships. */
final class MorningPlanDocumentText {
    private static final int MAX_TEXT = 30000;
    private static final int MAX_XML = 4 * 1024 * 1024;
    private MorningPlanDocumentText() {}

    static String read(String filename, byte[] bytes) {
        if (filename == null || bytes == null || bytes.length == 0 || bytes.length > 15 * 1024 * 1024) return "";
        try {
            String lower = filename.toLowerCase(Locale.ROOT);
            if (lower.endsWith(".pdf")) {
                try (var document = Loader.loadPDF(bytes)) {
                    PDFTextStripper reader = new PDFTextStripper();
                    reader.setEndPage(Math.min(60, document.getNumberOfPages()));
                    return limit(reader.getText(document));
                }
            }
            if (lower.endsWith(".docx")) {
                try (var zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
                    for (var entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry()) {
                        if (!"word/document.xml".equals(entry.getName())) continue;
                        byte[] xml = zip.readNBytes(MAX_XML + 1);
                        if (xml.length > MAX_XML) return "";
                        var factory = XMLInputFactory.newFactory();
                        factory.setProperty(XMLInputFactory.SUPPORT_DTD, false);
                        factory.setProperty("javax.xml.stream.isSupportingExternalEntities", false);
                        var reader = factory.createXMLStreamReader(new ByteArrayInputStream(xml));
                        try {
                            StringBuilder text = new StringBuilder();
                            while (reader.hasNext() && text.length() < MAX_TEXT) {
                                int event = reader.next();
                                if (event == XMLStreamConstants.START_ELEMENT && "t".equals(reader.getLocalName()))
                                    text.append(reader.getElementText());
                                else if (event == XMLStreamConstants.END_ELEMENT && "p".equals(reader.getLocalName()))
                                    text.append('\n');
                            }
                            return limit(text.toString());
                        } finally { reader.close(); }
                    }
                }
            }
        } catch (Exception ignored) { /* Unreadable document is not evidence. */ }
        return "";
    }

    private static String limit(String value) {
        if (value == null) return "";
        return value.substring(0, Math.min(MAX_TEXT, value.length())).trim();
    }
}
