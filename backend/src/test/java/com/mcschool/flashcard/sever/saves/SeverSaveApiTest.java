package com.mcschool.flashcard.sever.saves;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.auth.JwtAuthenticationFilter;
import com.mcschool.flashcard.auth.JwtService;
import com.mcschool.flashcard.auth.OnlineClassPilotAuthorizationManager;
import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.common.GlobalExceptionHandler;
import com.mcschool.flashcard.config.SecurityConfig;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Info;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Made;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Opened;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Put;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Seen;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.UserRepository;
import jakarta.servlet.http.Cookie;
import java.sql.SQLException;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.ObjectMapper;

/** The real security rules, the real reader and the real limits in front of a service that is not real. */
@WebMvcTest(useDefaultFilters = false)
@Import({SeverSaveController.class, SeverSaveOwnerController.class, SeverSaveReader.class, SeverSaveLimiter.class, SeverSaveErrors.class,
        SecurityConfig.class, OnlineClassPilotAuthorizationManager.class, JwtAuthenticationFilter.class, GlobalExceptionHandler.class})
@TestPropertySource(properties = "app.cors.allowed-origins=https://school.invalid,http://localhost:5173")
@ExtendWith(OutputCaptureExtension.class)
class SeverSaveApiTest {

    private static final String PATH = "/api/v1/public/sever-saves/", MINE = "/api/v1/sever-save", CODE = "482913077561";
    private static final String GAME = "{\"story\":3, \"gear\":{},\"bag\":[],\"chest\":[]}";
    private static final Instant AT = Instant.parse("2027-01-01T12:00:00.250Z");
    private static final Info INFO = new Info("Артур", 7, "Мастерская");
    private static final Seen SEEN = new Seen(4, AT, INFO);

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @MockitoBean private SeverSaveService saves;
    @MockitoBean private JwtService jwt;
    @MockitoBean private UserRepository users;
    @Autowired private SeverSaveLimiter limiter;

    /** The tests share the limits. Each of them has a day of its own. */
    @BeforeEach
    void anotherDay() { ((Map<?, ?>) ReflectionTestUtils.getField(limiter, "counts")).clear(); }

    /** Behind the proxies every visitor may have the same address, so here they all have it. */
    private MockHttpServletRequestBuilder ask(String route, Object body) {
        return post(PATH + route).header("X-Forwarded-For", "203.0.113.7, 10.0.0.1").contentType(MediaType.APPLICATION_JSON)
                .content(body instanceof String text ? text : json.writeValueAsString(body));
    }

    private static Map<String, Object> game(Object... more) {
        Map<String, Object> body = new HashMap<>(Map.of("data", GAME, "info", INFO));
        for (int i = 0; i < more.length; i += 2) body.put((String) more[i], more[i + 1]);
        return body;
    }

    /** As a browser brings it back: the code and the seal behind it. */
    private static Cookie cookie(String code) { return new Cookie("sever_save", code.isEmpty() ? "" : SeverSaveCode.sealed(code)); }

    /** Somebody has written it himself. */
    private static Cookie made(String value) { return new Cookie("sever_save", value); }

    private static UsernamePasswordAuthenticationToken account(UUID id, Role role) {
        return UsernamePasswordAuthenticationToken.authenticated(new AuthenticatedUser(id, null, role), null,
                List.of(new SimpleGrantedAuthority("ROLE_" + role.name())));
    }

    @Test
    void exactlyFourRoutesAreOpenAndOnlyForPost() throws Exception {
        mvc.perform(ask("look", "{}")).andExpect(status().isNoContent());
        for (String route : List.of("new", "put", "look", "get")) {
            for (HttpMethod method : List.of(HttpMethod.GET, HttpMethod.HEAD, HttpMethod.PUT, HttpMethod.PATCH, HttpMethod.DELETE)) {
                mvc.perform(request(method, PATH + route).contentType(MediaType.APPLICATION_JSON).content("{}").cookie(cookie(CODE)))
                        .andExpect(status().isUnauthorized());
            }
        }
        for (String other : List.of("", "new/", "new/1", "NEW", "list", "get/" + CODE, "reader", "put.json")) {
            mvc.perform(ask(other, game("code", CODE))).andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/api/v1/public/sever-saves").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
        verifyNoInteractions(saves);
    }

    @Test
    void aNewSaveAnswersWithItsCodeAndRemembersIt() throws Exception {
        when(saves.create(GAME, INFO)).thenReturn(new Made(CODE, 1, AT));
        mvc.perform(ask("new", game()).header("Origin", "https://school.invalid")).andExpect(status().isCreated())
                .andExpect(content().json("{\"code\":\"482913077561\",\"rev\":1,\"at\":\"2027-01-01T12:00:00.250Z\"}",
                        JsonCompareMode.STRICT))
                .andExpect(header().string("Cache-Control", containsString("no-store")))
                .andExpect(result -> {
                    Cookie set = result.getResponse().getCookie("sever_save");
                    assertThat(set.getValue()).matches(CODE + "\\.[0-9a-f]{32}");
                    assertThat(set.isHttpOnly()).isTrue();
                    assertThat(set.getSecure()).isTrue();
                    assertThat(set.getPath()).isEqualTo("/api/v1/public/sever-saves");
                    assertThat(set.getMaxAge()).isEqualTo(400 * 24 * 60 * 60);
                    assertThat(set.getAttribute("SameSite")).isEqualTo("Strict");
                    assertThat(set.getDomain()).isNull();
                });
    }

    @Test
    void onlyPlainHttpOnThisComputerGetsACookieThatIsNotSecure() throws Exception {
        when(saves.create(GAME, INFO)).thenReturn(new Made(CODE, 1, AT));
        mvc.perform(ask("new", game()).header("Origin", "http://localhost:5173")).andExpect(status().isCreated())
                .andExpect(header().string("Set-Cookie", not(containsString("Secure"))));
        mvc.perform(ask("new", game())).andExpect(header().string("Set-Cookie", containsString("Secure")));
        // Behind the proxies every page looks as if it had come by http and for another host.
        mvc.perform(ask("new", game()).header("Origin", "https://school.invalid").header("X-Forwarded-Proto", "http").header("Host", "localhost"))
                .andExpect(header().string("Set-Cookie", containsString("Secure")));
    }

    @Test
    void puttingNeedsTheCodeInTheBody() throws Exception {
        when(saves.put(CODE, 3, GAME, INFO, false)).thenReturn(Optional.of(new Put(true, SEEN)));
        mvc.perform(ask("put", game("code", "482 913 077 561", "rev", 3))).andExpect(status().isOk())
                .andExpect(content().json("{\"rev\":4,\"at\":\"2027-01-01T12:00:00.250Z\"}", JsonCompareMode.STRICT))
                .andExpect(header().string("Set-Cookie", containsString("sever_save=482913077561.")));
        mvc.perform(ask("put", game("rev", 3)).cookie(cookie(CODE))).andExpect(status().isBadRequest());
        mvc.perform(ask("put", game("rev", 3, "code", "")).cookie(cookie(CODE))).andExpect(status().isBadRequest());
        verify(saves, times(1)).put(anyString(), anyLong(), anyString(), any(), anyBoolean());
    }

    @Test
    void anotherVersionIsAConflictThatTellsWhatIsThere() throws Exception {
        when(saves.put(CODE, 2, GAME, INFO, false)).thenReturn(Optional.of(new Put(false, SEEN)));
        when(saves.put(CODE, 2, GAME, INFO, true)).thenReturn(Optional.of(new Put(true, new Seen(5, AT, INFO))));
        mvc.perform(ask("put", game("code", CODE, "rev", 2))).andExpect(status().isConflict())
                .andExpect(content().json("{\"rev\":4,\"at\":\"2027-01-01T12:00:00.250Z\",\"info\":{\"name\":\"Артур\",\"level\":7,\"title\":\"Мастерская\"}}",
                        JsonCompareMode.STRICT))
                .andExpect(header().doesNotExist("Set-Cookie"));
        mvc.perform(ask("put", game("code", CODE, "rev", 2, "force", true))).andExpect(status().isOk()).andExpect(jsonPath("$.rev").value(5));
    }

    @Test
    void theCodeInTheBodyCountsAndWithoutOneTheCookie() throws Exception {
        when(saves.look(CODE)).thenReturn(Optional.of(SEEN));
        when(saves.look("111111111111")).thenReturn(Optional.empty());
        when(saves.get(CODE)).thenReturn(Optional.of(new Opened(CODE, 4, AT, INFO, GAME)));
        String seen = "{\"rev\":4,\"at\":\"2027-01-01T12:00:00.250Z\",\"info\":{\"name\":\"Артур\",\"level\":7,\"title\":\"Мастерская\"}}";

        mvc.perform(ask("look", "{}").cookie(cookie(CODE))).andExpect(status().isOk())
                .andExpect(content().json(seen, JsonCompareMode.STRICT)).andExpect(header().doesNotExist("Set-Cookie"));
        mvc.perform(ask("look", Map.of("code", CODE)).cookie(cookie("111111111111"))).andExpect(status().isOk());
        mvc.perform(ask("look", Map.of("code", "111111111111")).cookie(cookie(CODE))).andExpect(status().isNotFound());
        mvc.perform(ask("get", "{}").cookie(cookie(CODE))).andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(CODE)).andExpect(jsonPath("$.rev").value(4)).andExpect(jsonPath("$.data").value(GAME))
                .andExpect(jsonPath("$.info.name").value("Артур")).andExpect(jsonPath("$.at").value("2027-01-01T12:00:00.250Z"))
                .andExpect(header().string("Set-Cookie", containsString("sever_save=482913077561.")));
        mvc.perform(ask("get", "{}")).andExpect(status().isNoContent()).andExpect(content().string(""));
        mvc.perform(ask("look", "{\"code\":null}").cookie(cookie(""))).andExpect(status().isNoContent());
        mvc.perform(ask("look", "").cookie(cookie(CODE))).andExpect(status().isOk());
        for (String rubbish : List.of("%zz", "."+ CODE, "\"><script>", "x." + CODE)) {
            mvc.perform(ask("look", "{}").cookie(made(rubbish))).andExpect(status().is(rubbish.startsWith(".") ? 204 : 404));
        }
        // A cookie without its seal, or with that of another code, is as good as a code that was typed.
        for (String value : List.of(CODE, CODE + ".", CODE + "." + "0".repeat(32), CODE + SeverSaveCode.sealed("111111111111").substring(12))) {
            mvc.perform(ask("look", "{}").cookie(made(value))).andExpect(status().isOk());
        }
    }

    @Test
    void nothingThatIsRefusedRepeatsWhatWasSent() throws Exception {
        when(saves.get(anyString())).thenReturn(Optional.empty());
        for (Object body : new Object[] {Map.of("code", "999888777666"), "{\"code\":\"999888777666", "{\"code\":999888777666}", "999888777666"}) {
            mvc.perform(ask("get", body)).andExpect(status().is4xxClientError())
                    .andExpect(content().string(not(containsString("9998")))).andExpect(header().doesNotExist("Set-Cookie"));
        }
        mvc.perform(ask("new", game("data", "{\"secret\":1}"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This is not a saved game"));
        mvc.perform(ask("new", game("data", GAME.replace("3", "3" + " ".repeat(SeverSaveReader.MOST_DATA))))).andExpect(status().is(413));
        mvc.perform(ask("put", " ".repeat(SeverSaveReader.MOST_BODY + 1))).andExpect(status().is(413));
        verify(saves, never()).create(any(), any());
    }

    @Test
    void sixHundredNewGamesAnHourForEverybodyTogether() throws Exception {
        when(saves.create(any(), any())).thenReturn(new Made(CODE, 1, AT));
        when(saves.put(eq(CODE), anyLong(), any(), any(), anyBoolean())).thenReturn(Optional.of(new Put(true, SEEN)));
        // What is no save does not count.
        for (int i = 0; i < 700; i++) mvc.perform(ask("new", "{}")).andExpect(status().isBadRequest());
        for (int i = 0; i < 600; i++) mvc.perform(ask("new", game())).andExpect(status().isCreated());
        mvc.perform(ask("new", game())).andExpect(status().isTooManyRequests());
        verify(saves, times(600)).create(any(), any());
        // Whoever plays already notices nothing of it.
        mvc.perform(ask("put", game("code", CODE))).andExpect(status().isOk());
    }

    @Test
    void tooManyWrongCodesShutTheDoorForTypedOnesAndForNobodyWhoPlays() throws Exception {
        when(saves.look(CODE)).thenReturn(Optional.of(SEEN));
        when(saves.get(CODE)).thenReturn(Optional.of(new Opened(CODE, 4, AT, INFO, GAME)));
        when(saves.put(eq(CODE), anyLong(), any(), any(), anyBoolean())).thenReturn(Optional.of(new Put(true, SEEN)));
        for (int i = 0; i < 4999; i++) {
            String wrong = String.valueOf(100_000_000_000L + i);
            mvc.perform(i % 3 == 0 ? ask("look", Map.of("code", wrong)) : i % 3 == 1 ? ask("get", "{}").cookie(made(wrong)) : ask("put", game("code", wrong)))
                    .andExpect(status().isNotFound());
        }
        // One child alone has typed them all, and the next one still gets in.
        mvc.perform(ask("get", Map.of("code", CODE))).andExpect(status().isOk());
        mvc.perform(ask("get", Map.of("code", "111111111111"))).andExpect(status().isNotFound());
        mvc.perform(ask("look", Map.of("code", CODE))).andExpect(status().isTooManyRequests());
        mvc.perform(ask("get", "{}").cookie(made(CODE))).andExpect(status().isTooManyRequests());
        mvc.perform(ask("put", game("code", CODE)).cookie(made(CODE + "." + "0".repeat(32)))).andExpect(status().isTooManyRequests());
        // With the cookie it is no guess: his game is found and goes on being copied.
        mvc.perform(ask("get", "{}").cookie(cookie(CODE))).andExpect(status().isOk());
        mvc.perform(ask("look", Map.of("code", CODE)).cookie(cookie(CODE))).andExpect(status().isOk());
        mvc.perform(ask("put", game("code", CODE)).cookie(cookie(CODE))).andExpect(status().isOk());
        // The cookie of one game is no key to another one.
        mvc.perform(ask("look", Map.of("code", "700100200300")).cookie(cookie(CODE))).andExpect(status().isTooManyRequests());
    }

    @Test
    void oneGameIsCopiedTwoHundredAndFortyTimesAnHour() throws Exception {
        String busy = "555666777888";
        when(saves.put(anyString(), anyLong(), any(), any(), anyBoolean())).thenReturn(Optional.of(new Put(true, SEEN)));
        for (int i = 0; i < 240; i++) mvc.perform(ask("put", game("code", busy)).cookie(cookie(busy))).andExpect(status().isOk());
        mvc.perform(ask("put", game("code", busy)).cookie(cookie(busy))).andExpect(status().isTooManyRequests());
        mvc.perform(ask("put", game("code", CODE)).cookie(cookie(CODE))).andExpect(status().isOk());
    }

    /** With the cookie a browser brings something along by itself. Another site gets nothing out of that. */
    @Test
    void anotherSiteCanSendNothing() throws Exception {
        mvc.perform(ask("look", "{}").header("Origin", "https://evil.invalid").cookie(cookie(CODE))).andExpect(status().isForbidden());
        mvc.perform(ask("look", "{}").header("Origin", "null").cookie(cookie(CODE))).andExpect(status().isForbidden());
        mvc.perform(options(PATH + "put").header("Origin", "https://evil.invalid").header("Access-Control-Request-Method", "POST")
                .header("Access-Control-Request-Headers", "content-type")).andExpect(status().isForbidden());
        mvc.perform(post(PATH + "look").contentType(MediaType.TEXT_PLAIN).content("{}").cookie(cookie(CODE))).andExpect(status().isBadRequest());
        mvc.perform(post(PATH + "look").contentType(MediaType.APPLICATION_FORM_URLENCODED).content("code=" + CODE)).andExpect(status().isBadRequest());
        when(saves.look(CODE)).thenReturn(Optional.of(SEEN));
        mvc.perform(ask("look", "{}").header("Origin", "https://school.invalid").cookie(cookie(CODE))).andExpect(status().isOk())
                .andExpect(header().doesNotExist("Access-Control-Allow-Credentials"));
        verify(saves, times(1)).look(any());
    }

    @Test
    void troubleOfTheDatabaseIsToldWithoutTheGame(CapturedOutput output) throws Exception {
        when(saves.put(any(), anyLong(), any(), any(), anyBoolean())).thenThrow(new DataIntegrityViolationException(
                "ERROR: Failing row contains (" + CODE + ", " + GAME + ")", new SQLException("row (" + CODE + ")", "23502")));
        for (int i = 0; i < 31; i++) {
            mvc.perform(ask("put", game("code", CODE))).andExpect(status().isInternalServerError())
                    .andExpect(content().string(not(containsString(CODE)))).andExpect(content().string(not(containsString("gear"))));
        }
        assertThat(output).contains("SQL state 23502").doesNotContain(CODE).doesNotContain("gear").doesNotContain("Failing row");
    }

    @Test
    void onlyTheOwnerHasASaveOfHisAccount() throws Exception {
        UUID owner = FullVersionTeachers.OWNER;
        String body = "{\"code\":\"482 913 077 561\"}";
        mvc.perform(get(MINE)).andExpect(status().isUnauthorized());
        mvc.perform(put(MINE).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isUnauthorized());
        for (UUID id : List.of(FullVersionTeachers.MATVEI, UUID.randomUUID(), owner)) {
            for (Role role : Role.values()) {
                if (id.equals(owner) && role == Role.TEACHER) continue;
                mvc.perform(get(MINE).with(authentication(account(id, role)))).andExpect(status().isNotFound());
                mvc.perform(put(MINE).with(authentication(account(id, role))).contentType(MediaType.APPLICATION_JSON).content(body))
                        .andExpect(status().isNotFound());
            }
        }
        verifyNoInteractions(saves);

        var he = authentication(account(owner, Role.TEACHER));
        when(saves.ofAccount(owner)).thenReturn(Optional.empty());
        mvc.perform(get(MINE).with(he)).andExpect(status().isNoContent());
        when(saves.ofAccount(owner)).thenReturn(Optional.of(new Opened(CODE, 4, AT, INFO, GAME)));
        mvc.perform(get(MINE).with(he)).andExpect(status().isOk()).andExpect(jsonPath("$.code").value(CODE)).andExpect(jsonPath("$.rev").value(4))
                .andExpect(jsonPath("$.data").value(GAME)).andExpect(jsonPath("$.info.level").value(7))
                .andExpect(header().string("Cache-Control", containsString("no-store")));
        when(saves.bind(CODE, owner)).thenReturn(Optional.of(SEEN));
        mvc.perform(put(MINE).with(he).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk()).andExpect(jsonPath("$.rev").value(4));
        mvc.perform(put(MINE).with(he).contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"111111111111\"}")).andExpect(status().isNotFound());
        mvc.perform(put(MINE).with(he).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isBadRequest());
    }

    /** Whoever logs one of these by mistake logs no code and no game. */
    @Test
    void whatHoldsACodeDoesNotPrintIt() {
        assertThat(new Made(CODE, 1, AT).toString()).isEqualTo("Made[rev=1]");
        assertThat(new Opened(CODE, 4, AT, INFO, GAME).toString()).isEqualTo("Opened[rev=4]");
    }
}
