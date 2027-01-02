package com.mcschool.flashcard.sever.saves;

import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.NEW;
import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.PUT_ONE;
import static com.mcschool.flashcard.sever.saves.SeverSaveLimiter.Kind.READ_ONE;

import com.mcschool.flashcard.sever.saves.SeverSaveService.Info;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Made;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Opened;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Put;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.function.Function;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.WebUtils;
import tools.jackson.databind.JsonNode;

/**
 * «Северный рубеж» for everybody, without an account: a copy of the saved game on the server and a code that carries it to another
 * phone. The code is the secret. It only travels in the body of a POST and in a cookie that no script can read, never in an address.
 */
@RestController
@RequestMapping(SeverSaveController.PATH)
public class SeverSaveController {

    static final String PATH = "/api/v1/public/sever-saves";
    static final String COOKIE = "sever_save";

    private record Written(long rev, Instant at) {}

    private final SeverSaveService saves;
    private final SeverSaveReader reader;
    private final SeverSaveLimiter limiter;

    public SeverSaveController(SeverSaveService saves, SeverSaveReader reader, SeverSaveLimiter limiter) {
        this.saves = saves;
        this.reader = reader;
        this.limiter = limiter;
    }

    @PostMapping("/new")
    public ResponseEntity<Made> create(HttpServletRequest request) {
        JsonNode body = reader.body(request);
        String data = reader.data(body);
        Info info = reader.info(body);
        limiter.count(NEW);
        Made made = saves.create(data, info);
        return ResponseEntity.status(HttpStatus.CREATED).header(HttpHeaders.SET_COOKIE, cookie(made.code(), request)).body(made);
    }

    /** Writes only with the code in the body. The cookie alone changes nothing, whoever sends it. */
    @PostMapping("/put")
    public ResponseEntity<Object> put(HttpServletRequest request) {
        JsonNode body = reader.body(request);
        String code = reader.code(body);
        if (code.isEmpty()) throw SeverSaveReader.notASave();
        String data = reader.data(body);
        Info info = reader.info(body);
        Put put = limiter.open(PUT_ONE, code, SeverSaveCode.isSealed(code, remembered(request)),
                () -> saves.put(code, reader.rev(body), data, info, reader.force(body))).orElseThrow(SeverSaveController::unknown);
        if (!put.written()) return ResponseEntity.status(HttpStatus.CONFLICT).body(put.now());
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, cookie(code, request))
                .body(new Written(put.now().rev(), put.now().at()));
    }

    @PostMapping("/look")
    public ResponseEntity<?> look(HttpServletRequest request) {
        return answer(request, saves::look, ResponseEntity::ok);
    }

    @PostMapping("/get")
    public ResponseEntity<?> get(HttpServletRequest request) {
        return answer(request, saves::get, (Opened game) -> ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie(game.code(), request)).body(game));
    }

    /** The code in the body counts, without one the cookie. Without both there is nothing to say. */
    private <T> ResponseEntity<?> answer(HttpServletRequest request, Function<String, Optional<T>> find,
                                         Function<T, ResponseEntity<?>> found) {
        String typed = reader.code(reader.body(request)), remembered = remembered(request);
        String code = typed.isEmpty() && remembered != null ? SeverSaveCode.inCookie(remembered) : typed;
        if (code.isEmpty()) return ResponseEntity.noContent().build();
        return found.apply(limiter.open(READ_ONE, code, SeverSaveCode.isSealed(code, remembered), () -> find.apply(code))
                .orElseThrow(SeverSaveController::unknown));
    }

    private static String remembered(HttpServletRequest request) {
        Cookie cookie = WebUtils.getCookie(request, COOKIE);
        return cookie == null ? null : cookie.getValue();
    }

    /**
     * Safari throws away all that a page has written itself when nobody has come for seven days. A cookie that the server has set
     * stays, and with it the way back to the game.
     */
    private static String cookie(String code, HttpServletRequest request) {
        return ResponseCookie.from(COOKIE, SeverSaveCode.sealed(code)).httpOnly(true).secure(!onThisComputer(request)).sameSite("Strict")
                .path(PATH).maxAge(Duration.ofDays(400)).build().toString();
    }

    /** Plain http on localhost, for whoever builds the game. Only the browser knows it, behind the proxies every page looks the same. */
    private static boolean onThisComputer(HttpServletRequest request) {
        String origin = request.getHeader(HttpHeaders.ORIGIN);
        return origin != null && origin.matches("http://(localhost|127\\.0\\.0\\.1)(:\\d{1,5})?");
    }

    static ResponseStatusException unknown() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "No saved game with this code");
    }
}
