package com.mcschool.flashcard.sever.notes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.users.Role;
import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.containers.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * The whole way with a real PostgreSQL: a container, or without Docker a database of one's own on this machine in
 * SEVER_TEST_DATABASE_URL. Its tables are emptied, so nothing but such a one is accepted.
 */
@SpringBootTest
@AutoConfigureMockMvc
@EnabledIf("database")
class SeverNotesIntegrationTest {

    private static final String SITE = "/api/v1/sever-notes";
    private static final String LINK = "/api/v1/public/sever-notes";
    private static final String KEY = "a key for this test only";
    private static final byte[] JPEG = {(byte) 0xff, (byte) 0xd8, (byte) 0xff, (byte) 0xe0, 5};

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate db;
    @Autowired private SeverNotes notes;
    @Autowired private CodeGuesses guesses;
    @Autowired private ObjectMapper json;
    private int recordings;

    static boolean database() {
        return System.getenv("SEVER_TEST_DATABASE_URL") != null || DockerClientFactory.instance().isDockerAvailable();
    }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry properties) {
        String own = System.getenv("SEVER_TEST_DATABASE_URL");
        if (own != null) {
            if (!own.matches("jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/sever_notes_test[a-z0-9_]*")) {
                throw new IllegalStateException("Only a local database sever_notes_test");
            }
            properties.add("spring.datasource.url", () -> own);
            properties.add("spring.datasource.username", () -> System.getenv().getOrDefault("SEVER_TEST_DATABASE_USER", "postgres"));
            properties.add("spring.datasource.password", () -> "");
        } else {
            PostgreSQLContainer<?> container = new PostgreSQLContainer<>("postgres:16-alpine");
            container.start();
            properties.add("spring.datasource.url", container::getJdbcUrl);
            properties.add("spring.datasource.username", container::getUsername);
            properties.add("spring.datasource.password", container::getPassword);
        }
        properties.add("spring.datasource.hikari.maximum-pool-size", () -> 4);
        properties.add("app.sever.notes-reader", () -> SeverNotes.hash(KEY));
    }

    @BeforeEach
    void empty() {
        db.execute("TRUNCATE TABLE sever_notes, sever_note_phones, sever_note_codes");
        guesses.fresh();
    }

    // ---------- who may what ----------

    @Test
    void fromTheSiteOnlyHeHimselfSends() throws Exception {
        assertThat(call(post(SITE), note()).getStatus()).isEqualTo(401);
        for (Role role : Role.values()) {
            assertThat(call(post(SITE).with(as(UUID.randomUUID(), role)), note()).getStatus()).as(role.name()).isEqualTo(404);
            if (role != Role.TEACHER) {
                assertThat(call(post(SITE).with(as(FullVersionTeachers.OWNER, role)), note()).getStatus()).isEqualTo(404);
            }
        }
        assertThat(call(post(SITE).with(as(FullVersionTeachers.MATVEI, Role.TEACHER)), note()).getStatus()).isEqualTo(404);
        assertThat(count("sever_notes")).isZero();

        MockHttpServletResponse kept = call(post(SITE).with(as(FullVersionTeachers.OWNER, Role.TEACHER)), note());
        assertThat(kept.getStatus()).isEqualTo(201);
        JsonNode listed = read("list", Map.of()).get("notes");
        assertThat(listed.size()).isEqualTo(1);
        assertThat(listed.get(0).get("id").asString()).isEqualTo(body(kept).get("id").asString());
        assertThat(listed.get(0).get("source").asString()).isEqualTo("site");
    }

    /** His sign-in is for the site. The open link knows only phones, and the key of the developer is no phone. */
    @Test
    void aStrangerByTheOpenLinkIsToldNothing() throws Exception {
        assertThat(call(post(LINK), note()).getStatus()).isEqualTo(404);
        assertThat(call(post(LINK).cookie(new Cookie("sever_phone", "x".repeat(43))), note()).getStatus()).isEqualTo(404);
        assertThat(call(post(LINK).header("X-Sever-Reader", KEY), note()).getStatus()).isEqualTo(404);
        assertThat(call(post(LINK).with(as(FullVersionTeachers.OWNER, Role.TEACHER)), note()).getStatus()).isEqualTo(404);
        MockHttpServletResponse me = call(post(LINK + "/me"), Map.of());
        assertThat(me.getStatus()).isEqualTo(200);
        assertThat(me.getContentAsString()).isEqualTo("{\"paired\":false}");
        assertThat(me.getHeader("Set-Cookie")).isNull();
        assertThat(count("sever_notes")).isZero();
    }

    @Test
    void nothingIsThereForGetAndNothingBesidesTheseRoutes() throws Exception {
        for (String route : List.of("", "/pair", "/me", "/reader/list", "/reader/get", "/reader/done", "/reader/code",
                "/reader/drop", "/reader/phones/forget")) {
            assertThat(mvc.perform(get(LINK + route).header("X-Sever-Reader", KEY)).andReturn().getResponse().getStatus())
                    .as(route).isEqualTo(401);
        }
        assertThat(call(post(LINK + "/reader"), Map.of()).getStatus()).isEqualTo(401);
        assertThat(call(post(LINK + "/reader/list/all"), Map.of()).getStatus()).isEqualTo(401);
    }

    // ---------- pairing ----------

    @Test
    void aCodeMakesAPhoneHisOnceAndForGood() throws Exception {
        String code = code();
        assertThat(code).matches("[0-9]{8}");
        MockHttpServletResponse pairing = pair(code);
        assertThat(pairing.getStatus()).isEqualTo(200);
        assertThat(pairing.getContentAsString()).isEqualTo("{\"paired\":true}");
        assertThat(pairing.getHeader("Set-Cookie")).startsWith("sever_phone=").contains("; Path=/api/v1/public/sever-notes;")
                .contains("Max-Age=34560000").contains("; Secure").contains("; HttpOnly").contains("; SameSite=Strict");
        Cookie phone = phone(pairing);

        // The same code again: worth nothing any more.
        assertThat(pair(code).getStatus()).isEqualTo(404);

        MockHttpServletResponse me = call(post(LINK + "/me").cookie(phone).header("Origin", "http://localhost:5173"), Map.of());
        assertThat(me.getContentAsString()).isEqualTo("{\"paired\":true}");
        assertThat(me.getHeader("Set-Cookie")).contains(phone.getValue()).contains("Max-Age=34560000").doesNotContain("Secure");

        // A page of somebody else cannot use the cookie, even if a browser sent it along.
        assertThat(call(post(LINK).cookie(phone).header("Origin", "https://strange.example"), note()).getStatus()).isEqualTo(403);
        assertThat(count("sever_notes")).isZero();
        assertThat(call(post(LINK).cookie(phone).header("Origin", "https://mindcrafti.de"), note()).getStatus()).isEqualTo(201);
        assertThat(read("list", Map.of()).get("notes").get(0).get("source").asString()).isEqualTo("link");

        // Neither can be read from the database, and no answer has given the code back.
        assertThat(db.queryForObject("SELECT token_hash FROM sever_note_phones", String.class))
                .isEqualTo(SeverNotes.hash(phone.getValue())).isNotEqualTo(phone.getValue());
        assertThat(db.queryForObject("SELECT code_hash FROM sever_note_codes", String.class)).isEqualTo(SeverNotes.hash(code));
    }

    @Test
    void anOldCodeAndNoCodeAreWorthNothing() throws Exception {
        String code = code();
        db.update("UPDATE sever_note_codes SET expires_at = now() - interval '1 second'");
        assertThat(pair(code).getStatus()).isEqualTo(404);
        for (String wrong : List.of("", "1234567", "123456789", "1234 678", "１２３４５６７８")) {
            assertThat(pair(wrong).getStatus()).as(wrong).isEqualTo(404);
        }
        assertThat(call(post(LINK + "/pair"), Map.of()).getStatus()).isEqualTo(404);
        Duration life = Duration.between(Instant.now(), Instant.parse(read("code", Map.of()).get("until").asString()));
        assertThat(life).isBetween(Duration.ofHours(23), Duration.ofHours(24).plusMinutes(1));
    }

    /** Somebody tries codes as fast as he can: the right one gets him in, if it is asked for before that, and a new one at once. */
    @Test
    void wrongCodesKeepHimOutOnlyUntilThereIsANewOne() throws Exception {
        String code = code(), wrong = code.equals("00000000") ? "00000001" : "00000000";
        for (int i = 0; i < 20; i++) assertThat(pair(wrong).getStatus()).isEqualTo(404);
        for (int i = 20; i < CodeGuesses.ALTOGETHER; i++) guesses.mayTry(Instant.now());
        assertThat(pair(code).getStatus()).isEqualTo(429);
        // What is no code at all is told so without being counted.
        assertThat(pair("12").getStatus()).isEqualTo(404);
        assertThat(pair(code()).getStatus()).isEqualTo(200);
    }

    @Test
    void onlyTheNewestCodeIsGood() throws Exception {
        String first = code(), second = code();
        assertThat(pair(first).getStatus()).isEqualTo(404);
        assertThat(pair(second).getStatus()).isEqualTo(200);
    }

    /** His phone is lost or sold. */
    @Test
    void phonesCanBeTakenBackAndCodesWithThem() throws Exception {
        Cookie phone = phone(pair(code()));
        assertThat(call(post(LINK).cookie(phone), note()).getStatus()).isEqualTo(201);
        String open = code();
        assertThat(read("phones/forget", Map.of()).get("phones").asInt()).isEqualTo(1);
        assertThat(call(post(LINK).cookie(phone), note()).getStatus()).isEqualTo(404);
        assertThat(call(post(LINK + "/me").cookie(phone), Map.of()).getContentAsString()).isEqualTo("{\"paired\":false}");
        assertThat(pair(open).getStatus()).isEqualTo(404);
        // What he has said before is still there.
        assertThat(count("sever_notes")).isEqualTo(1);
    }

    @Test
    void aNoteThatShouldNeverHaveBeenSpokenIsGoneAtOnce() throws Exception {
        UUID wrong = send(note()), good = send(note());
        assertThat(read("drop", Map.of("id", wrong)).get("id").asString()).isEqualTo(wrong.toString());
        assertThat(kept()).containsExactly(good);
        for (Object id : List.of(wrong, "x", "")) {
            assertThat(call(post(LINK + "/reader/drop").header("X-Sever-Reader", KEY), Map.of("id", id)).getStatus()).isEqualTo(404);
        }
        assertThat(kept()).containsExactly(good);
    }

    // ---------- the developer ----------

    @Test
    void onlyTheKeyOfTheDeveloperReads() throws Exception {
        UUID id = send(note());
        for (String route : List.of("list", "get", "done", "code", "drop", "phones/forget")) {
            for (String key : new String[] {null, "", "wrong", SeverNotes.hash(KEY)}) {
                MockHttpServletRequestBuilder request = post(LINK + "/reader/" + route)
                        .with(as(FullVersionTeachers.OWNER, Role.TEACHER));
                if (key != null) request.header("X-Sever-Reader", key);
                assertThat(call(request, Map.of("id", id)).getStatus()).as(route + " " + key).isEqualTo(404);
            }
        }
        assertThat(count("sever_note_codes")).isZero();
        assertThat(db.queryForObject("SELECT state FROM sever_notes", String.class)).isEqualTo("new");
    }

    @Test
    void whatGoesInComesOut() throws Exception {
        byte[] sound = new byte[40_000];
        for (int i = 0; i < sound.length; i++) sound[i] = (byte) (i * 31);
        Map<String, Object> note = note();
        note.put("audio", Base64.getEncoder().encodeToString(sound));
        note.put("mime", "audio/mp4; codecs=\"mp4a.40.2\"");
        note.put("seconds", 12.4);
        note.put("info", Map.of("place", "Сосновый бор", "hero", List.of(1.5, -2)));
        note.put("save", "{\"name\":\"Ваня\"}");
        UUID id = send(note);

        JsonNode listed = read("list", Map.of()).get("notes").get(0);
        assertThat(listed.get("state").asString()).isEqualTo("new");
        assertThat(listed.get("info").get("place").asString()).isEqualTo("Сосновый бор");
        assertThat(listed.get("save").asString()).isEqualTo("{\"name\":\"Ваня\"}");
        assertThat(listed.has("audio")).isFalse();
        assertThat(listed.has("pictures")).isFalse();

        JsonNode whole = read("get", Map.of("id", id));
        assertThat(whole.get("state").asString()).isEqualTo("read");
        assertThat(whole.get("mime").asString()).isEqualTo("audio/mp4; codecs=\"mp4a.40.2\"");
        assertThat(whole.get("seconds").asDouble()).isEqualTo(12.4);
        assertThat(Base64.getDecoder().decode(whole.get("audio").asString())).isEqualTo(sound);
        assertThat(whole.get("pictures").size()).isEqualTo(2);
        assertThat(Base64.getDecoder().decode(whole.get("pictures").get(1).asString())).isEqualTo(JPEG);

        read("done", Map.of("id", id, "said", "кнопка мешает"));
        assertThat(read("get", Map.of("id", id)).get("state").asString()).isEqualTo("done");
        // Said again without the words: they stay.
        read("done", Map.of("id", id));
        assertThat(read("list", Map.of()).get("notes").get(0).get("said").asString()).isEqualTo("кнопка мешает");

        assertThat(call(post(LINK + "/reader/get").header("X-Sever-Reader", KEY), Map.of("id", UUID.randomUUID())).getStatus()).isEqualTo(404);
        assertThat(call(post(LINK + "/reader/done").header("X-Sever-Reader", KEY), Map.of("id", "no id")).getStatus()).isEqualTo(404);
        assertThat(call(post(LINK + "/reader/list").header("X-Sever-Reader", KEY), Map.of("after", "yesterday")).getStatus()).isEqualTo(400);
    }

    @Test
    void afterTheLastKnownOneComesEveryNewerOneAndNotItself() throws Exception {
        UUID first = send(note()), second = send(note()), third = send(note());
        JsonNode all = read("list", Map.of()).get("notes");
        assertThat(ids(all)).containsExactly(first, second, third);
        assertThat(ids(read("list", Map.of("after", all.get(0).get("at").asString())).get("notes"))).containsExactly(second, third);
        assertThat(ids(read("list", Map.of("after", all.get(2).get("at").asString())).get("notes"))).isEmpty();
    }

    // ---------- limits ----------

    @Test
    void whatIsTooLongOrNoNoteIsRefused() throws Exception {
        var he = as(FullVersionTeachers.OWNER, Role.TEACHER);
        assertThat(raw(post(SITE).with(he), new byte[SeverNotesController.NOTE + 1])).isEqualTo(413);
        Map<String, Object> loud = note();
        loud.put("audio", Base64.getEncoder().encodeToString(new byte[SeverNote.AUDIO + 1]));
        assertThat(call(post(SITE).with(he), loud).getStatus()).isEqualTo(413);
        Map<String, Object> talkative = note();
        talkative.put("info", Map.of("text", "x".repeat(SeverNote.INFO)));
        assertThat(call(post(SITE).with(he), talkative).getStatus()).isEqualTo(413);
        for (String broken : List.of("{", "null", "[]", "{}", "\"text\"", "{\"audio\":\"%%%\"}")) {
            assertThat(raw(post(SITE).with(he), broken.getBytes())).as(broken).isEqualTo(400);
        }
        // What a form on a strange page could send.
        assertThat(mvc.perform(post(SITE).with(he).contentType("text/plain").content(json.writeValueAsBytes(note())))
                .andReturn().getResponse().getStatus()).isEqualTo(415);
        assertThat(count("sever_notes")).isZero();
    }

    @Test
    void sentTwiceItIsStillOneNote() throws Exception {
        Map<String, Object> note = note();
        assertThat(send(note)).isEqualTo(send(note));
        assertThat(count("sever_notes")).isEqualTo(1);
    }

    @Test
    void sixtyAnHour() throws Exception {
        for (int i = 0; i < SeverNotes.AN_HOUR; i++) send(note());
        var he = as(FullVersionTeachers.OWNER, Role.TEACHER);
        assertThat(call(post(SITE).with(he), note()).getStatus()).isEqualTo(429);
        db.update("UPDATE sever_notes SET created_at = created_at - interval '61 minutes'");
        assertThat(call(post(SITE).with(he), note()).getStatus()).isEqualTo(201);
    }

    @Test
    void theOldestDoneOnesMakeRoomFirst() throws Exception {
        List<UUID> all = new ArrayList<>();
        for (int i = 0; i < 6; i++) all.add(send(note()));
        // The newest two are done, one is read, the oldest three have never been heard.
        notes.done(all.get(5), null);
        notes.done(all.get(4), null);
        notes.get(all.get(3));
        notes.trim(5, Long.MAX_VALUE);
        assertThat(kept()).containsExactly(all.get(0), all.get(1), all.get(2), all.get(3), all.get(5));
        notes.trim(3, Long.MAX_VALUE);
        assertThat(kept()).containsExactly(all.get(0), all.get(1), all.get(2));
        // By size as well: two of them fit, not three. Then the oldest goes.
        Long size = db.queryForObject("SELECT max(octet_length(audio) + octet_length(info) + octet_length(save) "
                + "+ pg_column_size(pictures)) FROM sever_notes", Long.class);
        notes.trim(300, size * 2);
        assertThat(kept()).containsExactly(all.get(1), all.get(2));
    }

    @Test
    void doneOnesStayForThirtyDays() throws Exception {
        UUID old = send(note()), recent = send(note()), open = send(note());
        notes.done(old, "a");
        notes.done(recent, "b");
        db.update("UPDATE sever_notes SET created_at = created_at - interval '90 days'");
        db.update("UPDATE sever_notes SET done_at = now() - interval '31 days' WHERE id = ?", old);
        db.update("INSERT INTO sever_note_phones (token_hash, label, seen_at) VALUES ('a', 'x', now() - interval '401 days'), ('b', 'x', now())");
        notes.tidy();
        assertThat(kept()).containsExactly(recent, open);
        assertThat(db.queryForList("SELECT token_hash FROM sever_note_phones", String.class)).containsExactly("b");
    }

    // ---------- help ----------

    private Map<String, Object> note() {
        Map<String, Object> note = new HashMap<>();
        note.put("mime", "audio/webm;codecs=opus");
        note.put("seconds", 3.5);
        note.put("audio", Base64.getEncoder().encodeToString(("recording " + ++recordings).getBytes()));
        note.put("info", Map.of("place", "home"));
        note.put("save", "{\"v\":3}");
        note.put("pictures", List.of(Base64.getEncoder().encodeToString(JPEG), Base64.getEncoder().encodeToString(JPEG)));
        return note;
    }

    private UUID send(Map<String, Object> note) throws Exception {
        MockHttpServletResponse kept = call(post(SITE).with(as(FullVersionTeachers.OWNER, Role.TEACHER)), note);
        assertThat(kept.getStatus()).isEqualTo(201);
        return UUID.fromString(body(kept).get("id").asString());
    }

    private String code() throws Exception {
        return read("code", Map.of()).get("code").asString();
    }

    private MockHttpServletResponse pair(String code) throws Exception {
        return call(post(LINK + "/pair").header("Origin", "https://mindcrafti.de")
                .header("User-Agent", "Mozilla/5.0 (iPhone)"), Map.of("code", code));
    }

    private static Cookie phone(MockHttpServletResponse pairing) {
        return new Cookie("sever_phone", pairing.getHeader("Set-Cookie").replaceAll("^sever_phone=([^;]+);.*$", "$1"));
    }

    private JsonNode read(String route, Map<String, ?> body) throws Exception {
        MockHttpServletResponse answer = call(post(LINK + "/reader/" + route).header("X-Sever-Reader", KEY), body);
        assertThat(answer.getStatus()).as(route).isEqualTo(200);
        return body(answer);
    }

    private JsonNode body(MockHttpServletResponse answer) throws Exception {
        return json.readTree(answer.getContentAsByteArray());
    }

    private MockHttpServletResponse call(MockHttpServletRequestBuilder request, Map<String, ?> body) throws Exception {
        return mvc.perform(request.contentType("application/json").content(json.writeValueAsBytes(body))).andReturn().getResponse();
    }

    private int raw(MockHttpServletRequestBuilder request, byte[] body) throws Exception {
        return mvc.perform(request.contentType("application/json").content(body)).andReturn().getResponse().getStatus();
    }

    private static org.springframework.test.web.servlet.request.RequestPostProcessor as(UUID id, Role role) {
        return authentication(UsernamePasswordAuthenticationToken.authenticated(new AuthenticatedUser(id, "", role), null,
                List.of(new SimpleGrantedAuthority("ROLE_" + role.name()))));
    }

    private int count(String table) {
        return db.queryForObject("SELECT count(*) FROM " + table, Integer.class);
    }

    private List<UUID> kept() {
        return db.queryForList("SELECT id FROM sever_notes ORDER BY created_at", UUID.class);
    }

    private static List<UUID> ids(JsonNode notes) {
        List<UUID> ids = new ArrayList<>();
        notes.forEach(note -> ids.add(UUID.fromString(note.get("id").asString())));
        return ids;
    }
}
