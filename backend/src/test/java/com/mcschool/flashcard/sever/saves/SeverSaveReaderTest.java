package com.mcschool.flashcard.sever.saves;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.mcschool.flashcard.sever.saves.SeverSaveService.Info;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** What counts as a saved game, and that a refusal says nothing about what was sent. */
class SeverSaveReaderTest {

    private static final String GAME = "{\"v\":2,\"story\":3,\"gear\":{\"gun\":null},\"bag\":[null],\"chest\":[]}";
    private final ObjectMapper json = new ObjectMapper();
    private final SeverSaveReader reader = new SeverSaveReader(json);

    private static MockHttpServletRequest request(String body) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/public/sever-saves/new");
        request.setContentType("application/json");
        request.setContent(body.getBytes(StandardCharsets.UTF_8));
        return request;
    }

    private JsonNode with(String field, Object value) {
        return json.valueToTree(Map.of(field, value));
    }

    private static void refused(int status, ThrowingCallable call) {
        ResponseStatusException ex = catchThrowableOfType(ResponseStatusException.class, call);
        assertThat(ex).isNotNull();
        assertThat(ex.getStatusCode().value()).isEqualTo(status);
        assertThat(ex.getReason()).isIn("This is not a saved game", "Too large for a saved game");
        assertThat(ex.getCause()).as("the cause would quote what was sent").isNull();
    }

    @Test
    void theGameStaysExactlyTheTextThatCame() {
        for (String text : new String[] {GAME, " {\"story\" : 3.50,\n\t\"gear\":{ }, \"bag\":[],\"chest\":[1, 2],\"x\":\"\\u0416 Ж \\\" \\\\ \\u0000 \\ud83d \uD83D\uDC3B\"}\r\n"}) {
            assertThat(reader.data(with("data", text))).isEqualTo(text);
        }
    }

    @Test
    void whatIsNotAGameIsRefused() {
        for (String text : new String[] {"", " ", "null", "[]", "{}", "3", "\"text\"", "{", GAME + "}", GAME + GAME, GAME + " x", "\uFEFF" + GAME, "<html>",
                GAME.replace("\"gear\":{\"gun\":null}", "\"gear\":[]"), GAME.replace("\"bag\":[null]", "\"bag\":{}"),
                GAME.replace("\"chest\":[]", "\"chest\":null"), GAME.replace("\"story\":3", "\"story\":\"3\""),
                GAME.replace("\"story\":3", "\"story\":NaN"), GAME.replace("\"story\":3,", ""), GAME.replace("\"", "'"),
                GAME.replace("\"v\":2", "\"v\":\"\t\""), GAME.replace("\"v\":2", "\"v\":\"\0\""), GAME.replace("\"v\":2", "\"v\":\"\uD83D\""),
                GAME.replace("\"v\":2", "/* */\"v\":2"), GAME.replace("\"v\":2", "\"v\":" + "[".repeat(30_000) + "]".repeat(30_000))}) {
            refused(400, () -> reader.data(with("data", text)));
        }
        refused(400, () -> reader.data(json.createObjectNode()));
        refused(400, () -> reader.data(with("data", Map.of("gear", Map.of()))));
    }

    @Test
    void theSizeIsCountedInBytes() {
        int rest = SeverSaveReader.MOST_DATA - GAME.length() - ",\"x\":\"\"".length();
        String full = GAME.substring(0, GAME.length() - 1) + ",\"x\":\"" + "a".repeat(rest) + "\"}";
        assertThat(reader.data(with("data", full))).isEqualTo(full);
        refused(413, () -> reader.data(with("data", full.replace("a\"}", "ab\"}"))));
        refused(413, () -> reader.data(with("data", full.replace("aa", "aЖ"))));
        // A full game of nothing but quotes still fits into a body.
        String quotes = json.writeValueAsString(Map.of("data", "\"".repeat(SeverSaveReader.MOST_DATA), "code", "482913077561"));
        assertThat(quotes.length()).isLessThan(SeverSaveReader.MOST_BODY);
        assertThat(reader.code(reader.body(request(quotes)))).isEqualTo("482913077561");
    }

    /** A body without an end: it is read up to the limit and no further. One that says how long it is, not at all. */
    private static final class Endless extends MockHttpServletRequest {
        final AtomicLong read = new AtomicLong();
        final long length;

        Endless(long length) {
            super("POST", "/api/v1/public/sever-saves/put");
            this.length = length;
            setContentType("application/json");
        }

        @Override public long getContentLengthLong() { return length; }

        @Override public ServletInputStream getInputStream() {
            return new ServletInputStream() {
                @Override public int read() { read.incrementAndGet(); return ' '; }
                @Override public boolean isFinished() { return false; }
                @Override public boolean isReady() { return true; }
                @Override public void setReadListener(ReadListener listener) {}
            };
        }
    }

    @Test
    void tooLongABodyIsNotReadToItsEnd() {
        Endless silent = new Endless(-1), honest = new Endless(SeverSaveReader.MOST_BODY + 1);
        refused(413, () -> reader.body(silent));
        assertThat(silent.read.get()).isEqualTo(SeverSaveReader.MOST_BODY + 1);
        refused(413, () -> reader.body(honest));
        assertThat(honest.read.get()).isZero();
    }

    @Test
    void onlyJsonIsRead() {
        for (String type : new String[] {null, "text/plain", "text/plain;application/json", "application/x-www-form-urlencoded", "multipart/form-data"}) {
            MockHttpServletRequest request = request("{\"code\":\"482913077561\"}");
            request.setContentType(type);
            refused(400, () -> reader.body(request));
        }
        MockHttpServletRequest named = request("{}");
        named.setContentType("Application/JSON; charset=utf-8");
        assertThat(reader.body(named).isEmpty()).isTrue();
        assertThat(reader.body(request("")).isEmpty()).isTrue();
        for (String body : new String[] {"[]", "null", "482913077561", "{\"code\":482 913}", "{\"code\":\"482913077561\"", "{} {}", "x482913077561"}) {
            refused(400, () -> reader.body(request(body)));
        }
    }

    @Test
    void theCodeMayHaveGapsAndOnlyCountsAsText() {
        assertThat(reader.code(with("code", "482 913 077 561"))).isEqualTo("482913077561");
        assertThat(reader.code(reader.body(request("{\"code\":null}")))).isEmpty();
        assertThat(reader.code(json.createObjectNode())).isEmpty();
        assertThat(reader.code(with("code", "  "))).isEmpty();
        refused(400, () -> reader.code(with("code", 482913077561L)));
    }

    @Test
    void aPhoneThatKnowsNoVersionKnowsNone() {
        assertThat(reader.rev(with("rev", 7))).isEqualTo(7);
        for (Object other : new Object[] {"7", 7.5, true, new java.math.BigInteger("99999999999999999999")}) assertThat(reader.rev(with("rev", other))).isZero();
        assertThat(reader.rev(json.createObjectNode())).isZero();
        assertThat(reader.force(with("force", true))).isTrue();
        for (Object other : new Object[] {false, "true", 1}) assertThat(reader.force(with("force", other))).isFalse();
        assertThat(reader.force(json.createObjectNode())).isFalse();
    }

    @Test
    void whatOtherPhonesShowIsShortAndHarmless() {
        assertThat(reader.info(with("info", Map.of("name", "Артур", "level", 7, "title", "Глава 2: Мастерская"))))
                .isEqualTo(new Info("Артур", 7, "Глава 2: Мастерская"));
        assertThat(reader.info(with("info", Map.of("name", " <img src=x onerror=alert(1)>\n\u202EЖ\u0000\uD83D ", "level", 0, "title", 5))))
                .isEqualTo(new Info("img src=x onerror=alert(", 1, ""));
        assertThat(reader.info(with("info", Map.of("name", "\uD83D\uDC3B".repeat(30), "level", 1e300, "title", "я".repeat(61)))))
                .isEqualTo(new Info("\uD83D\uDC3B".repeat(24), 99, "я".repeat(60)));
        for (String level : new String[] {"-3", "0", "0.5", "1", "1.9", "-1e999", "-" + "9".repeat(900)}) {
            assertThat(reader.info(json.readTree("{\"info\":{\"level\":" + level + "}}"))).as(level).isEqualTo(new Info("", 1, ""));
        }
        for (String level : new String[] {"99", "99.9", "100", "1e999", "9".repeat(15), "9".repeat(300)}) {
            assertThat(reader.info(json.readTree("{\"info\":{\"level\":" + level + "}}"))).as(level).isEqualTo(new Info("", 99, ""));
        }
        refused(400, () -> reader.info(json.createObjectNode()));
        refused(400, () -> reader.info(with("info", "text")));
        refused(400, () -> reader.info(with("info", Map.of("name", "x", "level", "7"))));
    }
}
