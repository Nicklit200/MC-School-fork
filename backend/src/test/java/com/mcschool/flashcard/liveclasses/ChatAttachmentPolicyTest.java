package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ChatAttachmentPolicyTest {

    @Test
    void picturesAndPdfsAreRecognisedByTheirBytesWhateverTheyAreCalled() {
        assertThat(ChatAttachmentPolicy.contentType("a.txt", new byte[] {(byte) 0x89, 'P', 'N', 'G', 1}))
                .contains("image/png");
        assertThat(ChatAttachmentPolicy.contentType("a", new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0}))
                .contains("image/jpeg");
        assertThat(ChatAttachmentPolicy.contentType("a", "GIF89a".getBytes())).contains("image/gif");
        assertThat(ChatAttachmentPolicy.contentType("a", "RIFF1234WEBPVP8 ".getBytes())).contains("image/webp");
        assertThat(ChatAttachmentPolicy.contentType("a", "%PDF-1.7".getBytes())).contains("application/pdf");
    }

    @Test
    void aPageDressedAsAPictureIsNotAPicture() {
        byte[] html = "<html><script>alert(1)</script></html>".getBytes();

        assertThat(ChatAttachmentPolicy.contentType("photo.png", html)).isEmpty();
        assertThat(ChatAttachmentPolicy.contentType("page.html", html)).isEmpty();
        assertThat(ChatAttachmentPolicy.contentType("image.svg", "<svg onload=alert(1)>".getBytes())).isEmpty();
    }

    @Test
    void officeDocumentsAreDownloadsOnly_andProgramsAreRefused() {
        assertThat(ChatAttachmentPolicy.contentType("Task.DOCX", new byte[] {'P', 'K', 3, 4}))
                .contains(ChatAttachmentPolicy.DOWNLOAD);
        assertThat(ChatAttachmentPolicy.isImage(ChatAttachmentPolicy.DOWNLOAD)).isFalse();
        assertThat(ChatAttachmentPolicy.isImage("application/pdf")).isFalse();
        assertThat(ChatAttachmentPolicy.contentType("run.exe", new byte[] {'M', 'Z'})).isEmpty();
        assertThat(ChatAttachmentPolicy.contentType("empty.png", new byte[0])).isEmpty();
    }

    @Test
    void namesLoseTheirPathAndAnythingUnsafeForAHeader() {
        assertThat(ChatAttachmentPolicy.safeName("C:\\Users\\me\\photo.png")).isEqualTo("photo.png");
        assertThat(ChatAttachmentPolicy.safeName("../../etc/passwd")).isEqualTo("passwd");
        assertThat(ChatAttachmentPolicy.safeName("a\"b\r\n.pdf")).isEqualTo("ab.pdf");
        assertThat(ChatAttachmentPolicy.safeName(null)).isEqualTo("file");
        assertThat(ChatAttachmentPolicy.safeName("x".repeat(300) + ".pdf")).hasSize(120).endsWith(".pdf");
    }
}
