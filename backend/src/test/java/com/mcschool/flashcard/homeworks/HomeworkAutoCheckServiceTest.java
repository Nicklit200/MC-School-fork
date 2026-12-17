package com.mcschool.flashcard.homeworks;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.junit.jupiter.api.Test;

class HomeworkAutoCheckServiceTest {
    @Test
    void handedInPagesAreSentAsNumberedImagesUpToTheLimit() throws Exception {
        byte[] pdf;
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            for (int i = 0; i < HomeworkAutoCheckService.MAX_PAGES + 2; i++) document.addPage(new PDPage());
            document.save(out);
            pdf = out.toByteArray();
        }
        var pages = HomeworkAutoCheckService.pages(pdf);
        assertThat(pages).hasSize(HomeworkAutoCheckService.MAX_PAGES);
        assertThat(pages.get(0).get("pageNumber")).isEqualTo(1);
        assertThat((String) pages.get(0).get("imageDataUrl")).startsWith("data:image/jpeg;base64,");
    }
}
