package com.mcschool.flashcard.sever.saves;

import com.mcschool.flashcard.sever.saves.SeverSaveService.Info;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.io.InputStream;
import java.nio.CharBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.ObjectReader;

/**
 * Reads what a phone sends. Nothing of it is trusted, and a refusal never repeats a word of it: it may hold the code of a game.
 * That is why the body is not bound by the framework, whose messages quote what they could not read.
 */
@Component
public class SeverSaveReader {

    /** A game has about 12 KB. */
    static final int MOST_DATA = 96 * 1024;
    /** The game comes as a string inside of JSON, where each of its quotes takes two characters. */
    static final int MOST_BODY = 2 * MOST_DATA + 4096;
    static final int NAME = 24, TITLE = 60, LEVEL = 99;

    private final ObjectReader json;

    public SeverSaveReader(ObjectMapper json) {
        this.json = json.reader().with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    }

    /** The whole body. It is never read further than it may be long, and nothing of it is parsed before its size is known. */
    JsonNode body(HttpServletRequest request) {
        // Another site can make a browser send every other type without asking first. JSON it cannot.
        String type = request.getContentType();
        if (type == null || !type.toLowerCase(Locale.ROOT).startsWith("application/json")) throw notASave();
        if (request.getContentLengthLong() > MOST_BODY) throw tooLarge();
        byte[] bytes;
        try (InputStream in = request.getInputStream()) {
            bytes = in.readNBytes(MOST_BODY + 1);
        } catch (IOException ex) {
            throw notASave();
        }
        if (bytes.length > MOST_BODY) throw tooLarge();
        return bytes.length == 0 ? json.createObjectNode() : object(() -> json.readTree(bytes));
    }

    /** The code as it was typed, without its gaps. Empty when there is none. */
    String code(JsonNode body) {
        JsonNode code = body.path("code");
        if (code.isMissingNode() || code.isNull()) return "";
        if (!code.isString()) throw notASave();
        return code.stringValue().replace(" ", "");
    }

    /** The last version this phone knows. Zero is none: it overwrites nothing without being told to. */
    long rev(JsonNode body) {
        JsonNode rev = body.path("rev");
        return rev.isIntegralNumber() && rev.canConvertToLong() ? rev.longValue() : 0;
    }

    boolean force(JsonNode body) {
        JsonNode force = body.path("force");
        return force.isBoolean() && force.booleanValue();
    }

    /** The game, exactly as it came, once it is clear that it is one. */
    String data(JsonNode body) {
        JsonNode data = body.path("data");
        if (!data.isString()) throw notASave();
        String text = data.stringValue();
        int size;
        try {
            size = StandardCharsets.UTF_8.newEncoder().encode(CharBuffer.wrap(text)).remaining();
        } catch (CharacterCodingException ex) {
            throw notASave();
        }
        if (size > MOST_DATA) throw tooLarge();
        JsonNode game = object(() -> json.readTree(text));
        if (!game.path("gear").isObject() || !game.path("bag").isArray() || !game.path("chest").isArray()
                || !game.path("story").isNumber()) throw notASave();
        return text;
    }

    /** What another phone shows of the game. Too long or too high is cut: no game is lost over a long title. */
    Info info(JsonNode body) {
        JsonNode info = body.path("info");
        if (!info.isObject() || !info.path("level").isNumber()) throw notASave();
        int level = (int) Math.max(1, Math.min(LEVEL, info.path("level").asDouble(1)));
        return new Info(line(info.path("name"), NAME), level, line(info.path("title"), TITLE));
    }

    /** One clean line: nothing invisible, nothing that turns the direction of the text, and no tags for a page that shows it. */
    private static String line(JsonNode node, int most) {
        if (!node.isString()) return "";
        String text = node.stringValue().replaceAll("[\\p{Cc}\\p{Cf}\\p{Cs}\\p{Zl}\\p{Zp}<>]", "").strip();
        return text.codePointCount(0, text.length()) > most ? text.substring(0, text.offsetByCodePoints(0, most)).strip() : text;
    }

    private static JsonNode object(Supplier<JsonNode> read) {
        try {
            JsonNode node = read.get();
            if (node.isObject()) return node;
        } catch (JacksonException ex) {
            // Falls through on purpose without the cause, which quotes the text.
        }
        throw notASave();
    }

    static ResponseStatusException notASave() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "This is not a saved game");
    }

    private static ResponseStatusException tooLarge() {
        return new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Too large for a saved game");
    }
}
