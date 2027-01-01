package com.mcschool.flashcard.sever.notes;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.racer.RacerController;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

/**
 * He presses a button while he plays his game and says what he does not like. Here it arrives, and here the
 * developer fetches it. Only he can send: signed in, or from a phone that he has paired once with a code. Only the
 * developer can read, with a key of which nothing but the hash is known here. Everybody else gets a 404, before one
 * byte of what he sends has been read.
 *
 * <p>Everything is POST: no code, no key and no id ever stands in an address, and so in no log either.
 */
@RestController
@RequestMapping("/api/v1")
public class SeverNotesController {

    static final String PHONE = "sever_phone";
    static final String PHONE_PATH = "/api/v1/public/sever-notes";
    static final Duration PHONE_AGE = Duration.ofDays(400);
    /** A whole note, and everything else. */
    static final int NOTE = 4 * 1024 * 1024, FEW = 64 * 1024;

    private final SeverNotes notes;
    private final CodeGuesses guesses;
    private final ObjectMapper json;
    private final byte[] reader;

    public SeverNotesController(SeverNotes notes, CodeGuesses guesses, ObjectMapper json,
                                @Value("${app.sever.notes-reader:}") String reader) {
        this.notes = notes;
        this.guesses = guesses;
        this.json = json;
        this.reader = reader.matches("[0-9a-f]{64}") ? HexFormat.of().parseHex(reader) : new byte[0];
    }

    public record Kept(UUID id) {}

    public record Paired(boolean paired) {}

    public record Code(String code) {}

    public record After(String after) {}

    public record Notes(List<SeverNote.Listed> notes) {}

    public record One(String id, String said) {}

    public record Forgotten(int phones) {}

    // ---------- he himself ----------

    @PostMapping("/sever-notes")
    @ResponseStatus(HttpStatus.CREATED)
    public Kept signedIn(@AuthenticationPrincipal AuthenticatedUser user, HttpServletRequest request) throws IOException {
        RacerController.authorize(user);
        return keep("site", request);
    }

    @PostMapping("/public/sever-notes")
    @ResponseStatus(HttpStatus.CREATED)
    public Kept fromPhone(@CookieValue(name = PHONE, required = false) String token, HttpServletRequest request)
            throws IOException {
        if (!notes.knows(token)) throw nothing();
        return keep("link", request);
    }

    private Kept keep(String source, HttpServletRequest request) throws IOException {
        SeverNote.Sent note = read(request, NOTE, SeverNote.Sent.class);
        note.check();
        return new Kept(notes.keep(source, note));
    }

    // ---------- his phone ----------

    @PostMapping("/public/sever-notes/pair")
    public ResponseEntity<Paired> pair(HttpServletRequest request) throws IOException {
        Code code = read(request, FEW, Code.class);
        // What is no code at all uses nothing up.
        if (!SeverNotes.looksRight(code.code())) throw nothing();
        if (!guesses.mayTry(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many wrong codes, try again later");
        }
        String token = notes.pair(code.code(), device(request.getHeader(HttpHeaders.USER_AGENT)))
                .orElseThrow(SeverNotesController::nothing);
        return paired(token, request);
    }

    /** So the page knows whether there is a button. The phone is good for another 400 days from now. */
    @PostMapping("/public/sever-notes/me")
    public ResponseEntity<Paired> me(@CookieValue(name = PHONE, required = false) String token, HttpServletRequest request) {
        return notes.knows(token) ? paired(token, request) : ResponseEntity.ok(new Paired(false));
    }

    private static ResponseEntity<Paired> paired(String token, HttpServletRequest request) {
        ResponseCookie cookie = ResponseCookie.from(PHONE, token).httpOnly(true).sameSite("Strict")
                .secure(!atHome(request.getHeader(HttpHeaders.ORIGIN))).path(PHONE_PATH).maxAge(PHONE_AGE).build();
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, cookie.toString()).body(new Paired(true));
    }

    /**
     * Only a page on this very machine without TLS gets a cookie that is not Secure. The page itself says where it
     * lies: behind the proxies every request looks like http here.
     */
    static boolean atHome(String origin) {
        return origin != null && origin.matches("http://(localhost|127\\.0\\.0\\.1)(:[0-9]{1,5})?");
    }

    static String device(String agent) {
        if (agent != null) {
            for (String name : List.of("iPhone", "iPad", "Android", "Macintosh", "Windows", "Linux")) {
                if (agent.contains(name)) return name;
            }
        }
        return "?";
    }

    // ---------- the developer ----------

    @PostMapping("/public/sever-notes/reader/list")
    public Notes list(@RequestHeader(name = "X-Sever-Reader", required = false) String key, HttpServletRequest request)
            throws IOException {
        developer(key);
        After after = read(request, FEW, After.class);
        try {
            return new Notes(notes.list(after.after() == null ? null : Instant.parse(after.after())));
        } catch (DateTimeException notATime) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "after: the time of the last known note");
        }
    }

    @PostMapping("/public/sever-notes/reader/get")
    public SeverNote.Whole get(@RequestHeader(name = "X-Sever-Reader", required = false) String key,
                               HttpServletRequest request) throws IOException {
        developer(key);
        return notes.get(id(read(request, FEW, One.class))).orElseThrow(SeverNotesController::nothing);
    }

    @PostMapping("/public/sever-notes/reader/done")
    public Kept done(@RequestHeader(name = "X-Sever-Reader", required = false) String key, HttpServletRequest request)
            throws IOException {
        developer(key);
        One one = read(request, FEW, One.class);
        UUID id = id(one);
        if (!notes.done(id, one.said() == null ? null : one.said().replace("\0", ""))) throw nothing();
        return new Kept(id);
    }

    @PostMapping("/public/sever-notes/reader/code")
    public SeverNotes.Code code(@RequestHeader(name = "X-Sever-Reader", required = false) String key) {
        developer(key);
        SeverNotes.Code code = notes.newCode();
        guesses.fresh();
        return code;
    }

    /** A note that should never have been spoken: gone at once, with everything that came with it. */
    @PostMapping("/public/sever-notes/reader/drop")
    public Kept drop(@RequestHeader(name = "X-Sever-Reader", required = false) String key, HttpServletRequest request)
            throws IOException {
        developer(key);
        UUID id = id(read(request, FEW, One.class));
        if (!notes.drop(id)) throw nothing();
        return new Kept(id);
    }

    /** No phone is his any more, and no code that is still on its way makes one: for a phone that is lost or sold. */
    @PostMapping("/public/sever-notes/reader/phones/forget")
    public Forgotten forget(@RequestHeader(name = "X-Sever-Reader", required = false) String key) {
        developer(key);
        return new Forgotten(notes.forgetPhones());
    }

    private void developer(String key) {
        if (key == null || !MessageDigest.isEqual(reader, SeverNotes.sha256(key.getBytes(StandardCharsets.UTF_8)))) throw nothing();
    }

    private static UUID id(One one) {
        try {
            return UUID.fromString(one.id() == null ? "" : one.id());
        } catch (IllegalArgumentException notAnId) {
            throw nothing();
        }
    }

    // ---------- both ----------

    /** Nothing is taken in that is larger than it may be, and nothing is parsed before that is known. */
    private <T> T read(HttpServletRequest request, int most, Class<T> type) throws IOException {
        byte[] body = request.getContentLengthLong() > most ? null : request.getInputStream().readNBytes(most + 1);
        if (body == null || body.length > most) throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Too long");
        // A form on a strange page can send any text, but never this type without asking first.
        String sent = request.getContentType();
        if (body.length > 0 && (sent == null || !sent.toLowerCase().startsWith(MediaType.APPLICATION_JSON_VALUE))) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "JSON only");
        }
        try {
            T value = json.readValue(body.length == 0 ? "{}".getBytes() : body, type);
            if (value != null) return value;
        } catch (JacksonException broken) {
            // Not a word of it goes into an answer or a log.
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Not readable");
    }

    private static ResponseStatusException nothing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
