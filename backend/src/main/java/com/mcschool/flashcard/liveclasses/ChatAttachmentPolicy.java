package com.mcschool.flashcard.liveclasses;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Which files a class chat accepts, and what they are served as.
 *
 * <p>The type is decided here from the file's own first bytes, or for office
 * documents from its extension. Nothing the uploader declares is trusted, and
 * only pictures are ever shown in the page; everything else is a download.
 */
final class ChatAttachmentPolicy {

    static final int MAX_BYTES = 10 * 1024 * 1024;
    static final String DOWNLOAD = "application/octet-stream";

    private static final Map<String, String> DOCUMENTS = Map.of(
            "doc", DOWNLOAD, "docx", DOWNLOAD, "xls", DOWNLOAD, "xlsx", DOWNLOAD,
            "ppt", DOWNLOAD, "pptx", DOWNLOAD, "odt", DOWNLOAD, "txt", DOWNLOAD, "csv", DOWNLOAD);

    private ChatAttachmentPolicy() {
    }

    /** The served content type, or empty when this kind of file is not accepted. */
    static Optional<String> contentType(String fileName, byte[] data) {
        if (data == null || data.length == 0) {
            return Optional.empty();
        }
        if (starts(data, 0x89, 'P', 'N', 'G')) {
            return Optional.of("image/png");
        }
        if (starts(data, 0xFF, 0xD8, 0xFF)) {
            return Optional.of("image/jpeg");
        }
        if (starts(data, 'G', 'I', 'F', '8')) {
            return Optional.of("image/gif");
        }
        if (data.length >= 12 && starts(data, 'R', 'I', 'F', 'F')
                && new String(data, 8, 4, StandardCharsets.US_ASCII).equals("WEBP")) {
            return Optional.of("image/webp");
        }
        if (starts(data, '%', 'P', 'D', 'F')) {
            return Optional.of("application/pdf");
        }
        return Optional.ofNullable(DOCUMENTS.get(extension(fileName)));
    }

    /** Pictures are shown in the chat; every other file is offered as a download. */
    static boolean isImage(String contentType) {
        return contentType != null && contentType.startsWith("image/");
    }

    /** A display name that is safe in a header and in the page: no paths, no control characters. */
    static String safeName(String fileName) {
        String name = fileName == null ? "" : fileName;
        name = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
        name = name.replaceAll("[\\p{Cntrl}\"<>:|?*]", "").strip();
        if (name.isEmpty()) {
            name = "file";
        }
        return name.length() > 120 ? name.substring(name.length() - 120) : name;
    }

    private static String extension(String fileName) {
        String name = safeName(fileName).toLowerCase(Locale.ROOT);
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot + 1);
    }

    private static boolean starts(byte[] data, int... signature) {
        if (data.length < signature.length) {
            return false;
        }
        for (int index = 0; index < signature.length; index++) {
            if ((data[index] & 0xFF) != signature[index]) {
                return false;
            }
        }
        return true;
    }
}
