package com.mcschool.flashcard.sever.notes;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

/** One note: his voice, what was on the glass at that moment, and the saved game as it was when he began to speak. */
public final class SeverNote {

    static final int AUDIO = 2 * 1024 * 1024;
    static final int INFO = 24 * 1024;
    static final int SAVE = 96 * 1024;
    static final int PICTURES = 2;
    /** Three minutes and what a slow phone adds to them. */
    static final int SECONDS = 200;

    // Which one it is depends on the phone: audio/mp4, audio/webm;codecs=opus, and whatever comes next.
    private static final Pattern MIME =
            Pattern.compile("(audio|video)/[a-z0-9.+-]{1,40}(; ?codecs=\"?[A-Za-z0-9., -]{1,40}\"?)?");

    private SeverNote() {}

    /** As the page sends it. Sound and pictures (JPEG) are base64 in the JSON. */
    public record Sent(String mime, double seconds, byte[] audio, JsonNode info, String save, List<byte[]> pictures) {

        public Sent {
            pictures = pictures == null ? List.of() : pictures;
        }

        /** Nothing of it is believed before it has been looked at. */
        void check() {
            boolean whole = mime != null && MIME.matcher(mime).matches()
                    && seconds > 0 && seconds <= SECONDS
                    && audio != null && audio.length > 0
                    && info != null && info.isObject()
                    // PostgreSQL cannot keep this one character in a text.
                    && (save == null || save.indexOf('\0') < 0)
                    && pictures.size() <= PICTURES && pictures.stream().allMatch(SeverNote::jpeg);
            if (!whole) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Not a note");
            if (audio.length > AUDIO || bytes(info.toString()) > INFO || (save != null && bytes(save) > SAVE)) {
                throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Too long");
            }
        }
    }

    /** In the list: everything but sound and pictures. */
    public record Listed(UUID id, Instant at, String source, String state, String mime, double seconds,
                         String said, JsonNode info, String save) {}

    public record Whole(UUID id, Instant at, String source, String state, String mime, double seconds,
                        String said, JsonNode info, String save, byte[] audio, List<byte[]> pictures) {}

    private static boolean jpeg(byte[] picture) {
        return picture != null && picture.length > 3
                && (picture[0] & 0xff) == 0xff && (picture[1] & 0xff) == 0xd8 && (picture[2] & 0xff) == 0xff;
    }

    private static int bytes(String text) {
        return text.getBytes(StandardCharsets.UTF_8).length;
    }
}
