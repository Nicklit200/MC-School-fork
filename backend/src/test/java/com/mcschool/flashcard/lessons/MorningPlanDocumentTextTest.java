package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.Test;

class MorningPlanDocumentTextTest {
    @Test void readsOnlyDocumentTextFromWordPlan() throws Exception {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(output)) {
            zip.putNextEntry(new ZipEntry("word/document.xml"));
            zip.write("""
                <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                <w:body><w:p><w:r><w:t>Lineare Funktionen</w:t></w:r></w:p>
                <w:p><w:r><w:t>Bruchrechnung</w:t></w:r></w:p></w:body></w:document>
                """.getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
        }
        assertThat(MorningPlanDocumentText.read("plan.docx", output.toByteArray()))
                .isEqualTo("Lineare Funktionen\nBruchrechnung");
    }

    @Test void unreadablePlansDoNotInventText() {
        assertThat(MorningPlanDocumentText.read("plan.pdf", new byte[]{1,2,3})).isEmpty();
        assertThat(MorningPlanDocumentText.read("plan.doc", new byte[]{1,2,3})).isEmpty();
    }
}
