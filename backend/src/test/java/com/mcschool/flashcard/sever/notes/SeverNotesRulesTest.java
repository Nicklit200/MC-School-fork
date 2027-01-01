package com.mcschool.flashcard.sever.notes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** What holds without a database. */
class SeverNotesRulesTest {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final byte[] JPEG = {(byte) 0xff, (byte) 0xd8, (byte) 0xff, 1};
    private static final Instant NOON = Instant.parse("2027-01-01T12:00:00Z");

    /** Twenty children who each try ten codes out of curiosity do not keep him out. */
    @Test
    void whoeverIsCuriousKeepsNobodyOut() {
        CodeGuesses guesses = new CodeGuesses();
        for (int i = 0; i < 200; i++) assertThat(guesses.mayTry(NOON.plusSeconds(i))).isTrue();
        assertThat(guesses.mayTry(NOON.plusSeconds(300))).isTrue();
    }

    @Test
    void aCodeCannotBeFoundByTrying() {
        CodeGuesses guesses = new CodeGuesses();
        for (int i = 0; i < CodeGuesses.ALTOGETHER; i++) assertThat(guesses.mayTry(NOON)).isTrue();
        assertThat(guesses.mayTry(NOON)).isFalse();
        // Being refused does not make it longer, and after the life of a code it begins again.
        assertThat(guesses.mayTry(NOON.plus(CodeGuesses.WINDOW).minusSeconds(1))).isFalse();
        assertThat(guesses.mayTry(NOON.plus(CodeGuesses.WINDOW).plusSeconds(1))).isTrue();
        // One in twenty thousand, for somebody who does nothing else for a day.
        assertThat(CodeGuesses.ALTOGETHER * 20_000L).isLessThanOrEqualTo(100_000_000L);
    }

    @Test
    void aNewCodeOpensTheDoorAgainAtOnce() {
        CodeGuesses guesses = new CodeGuesses();
        for (int i = 0; i <= CodeGuesses.ALTOGETHER; i++) guesses.mayTry(NOON);
        assertThat(guesses.mayTry(NOON)).isFalse();
        guesses.fresh();
        assertThat(guesses.mayTry(NOON)).isTrue();
    }

    @Test
    void theCookieIsSecureEverywhereButOnThisMachine() {
        for (String here : List.of("http://localhost:5583", "http://localhost", "http://127.0.0.1:8080")) {
            assertThat(SeverNotesController.atHome(here)).as(here).isTrue();
        }
        for (String there : List.of("https://localhost:5583", "https://school.example", "http://school.example",
                "http://localhost.example", "http://localhost:80.example", "http://127.0.0.1.example", "null", "")) {
            assertThat(SeverNotesController.atHome(there)).as(there).isFalse();
        }
        assertThat(SeverNotesController.atHome(null)).isFalse();
    }

    @Test
    void aNoteIsLookedAtBeforeItIsBelieved() {
        JsonNode info = JSON.readTree("{\"place\":\"home\"}");
        byte[] sound = {1, 2, 3};
        for (String mime : List.of("audio/mp4", "audio/webm;codecs=opus", "audio/webm; codecs=opus",
                "audio/mp4; codecs=\"mp4a.40.2\"", "video/mp4")) {
            assertThatCode(() -> new SeverNote.Sent(mime, 12.5, sound, info, "{}", List.of(JPEG, JPEG)).check())
                    .as(mime).doesNotThrowAnyException();
        }
        assertThatCode(() -> new SeverNote.Sent("audio/mp4", 1, sound, info, null, null).check()).doesNotThrowAnyException();

        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent(null, 1, sound, info, null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("text/html", 1, sound, info, null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4\r\nX: y", 1, sound, info, null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", 0, sound, info, null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", Double.NaN, sound, info, null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", 3600, sound, info, null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", 1, new byte[0], info, null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", 1, null, info, null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", 1, sound, null, null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", 1, sound, JSON.readTree("[1]"), null, null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", 1, sound, info, "a\0b", null));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", 1, sound, info, null, List.of(JPEG, JPEG, JPEG)));
        refused(HttpStatus.BAD_REQUEST, new SeverNote.Sent("audio/mp4", 1, sound, info, null, List.of("<svg>".getBytes())));

        refused(HttpStatus.CONTENT_TOO_LARGE, new SeverNote.Sent("audio/mp4", 1, new byte[SeverNote.AUDIO + 1], info, null, null));
        JsonNode long_ = JSON.createObjectNode().put("text", "я".repeat(SeverNote.INFO / 2));
        refused(HttpStatus.CONTENT_TOO_LARGE, new SeverNote.Sent("audio/mp4", 1, sound, long_, null, null));
        refused(HttpStatus.CONTENT_TOO_LARGE, new SeverNote.Sent("audio/mp4", 1, sound, info, "x".repeat(SeverNote.SAVE + 1), null));
    }

    private static void refused(HttpStatus status, SeverNote.Sent note) {
        assertThatThrownBy(note::check).isInstanceOfSatisfying(ResponseStatusException.class,
                refusal -> assertThat(refusal.getStatusCode()).isEqualTo(status));
    }

    /** What stands in the repository is a hash, never the key. */
    @Test
    void theKeyOfTheDeveloperIsKnownOnlyAsAHash() throws IOException {
        Properties properties = new Properties();
        try (var file = getClass().getResourceAsStream("/application.properties")) {
            properties.load(file);
        }
        assertThat(properties.getProperty("app.sever.notes-reader")).matches("\\$\\{SEVER_NOTES_READER:[0-9a-f]{64}}");
    }

    @Test
    void thePhoneHasAName() {
        assertThat(SeverNotesController.device("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)")).isEqualTo("iPhone");
        assertThat(SeverNotesController.device("curl/8")).isEqualTo("?");
        assertThat(SeverNotesController.device(null)).isEqualTo("?");
    }
}
