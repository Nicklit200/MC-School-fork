package com.mcschool.flashcard.sever.saves;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.mcschool.flashcard.AbstractIntegrationTest;
import com.mcschool.flashcard.auth.JwtService;
import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Info;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Made;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Opened;
import com.mcschool.flashcard.sever.saves.SeverSaveService.Put;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** The saved games on a real database: nothing is lost, nothing is overwritten in silence, and no code can be read there. */
class SeverSaveIntegrationTest extends AbstractIntegrationTest {

    private static final String PATH = "/api/v1/public/sever-saves/", MINE = "/api/v1/sever-save";
    private static final Info LOW = new Info("Артур", 3, "Начало"), HIGH = new Info("Артур", 12, "Гараж");

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @Autowired private SeverSaveService saves;
    @Autowired private JdbcTemplate db;
    @Autowired private PlatformTransactionManager transactions;
    @Autowired private UserRepository users;
    @Autowired private JwtService tokens;

    @BeforeEach
    void noSaves() {
        db.execute("TRUNCATE sever_saves CASCADE");
    }

    private static String game(int version) { return "{\"story\": " + version + ",\"gear\":{},\"bag\":[],\"chest\":[]}"; }

    private MockHttpServletResponse ask(String route, String cookie, Object... fields) throws Exception {
        Map<String, Object> body = new HashMap<>();
        for (int i = 0; i < fields.length; i += 2) body.put((String) fields[i], fields[i + 1]);
        var request = post(PATH + route).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        if (cookie != null) request.cookie(new Cookie("sever_save", cookie));
        return mvc.perform(request).andReturn().getResponse();
    }

    private JsonNode read(MockHttpServletResponse response) throws Exception {
        return json.readTree(response.getContentAsString(StandardCharsets.UTF_8));
    }

    private List<Long> kept() {
        return db.queryForList("SELECT rev FROM sever_save_backups ORDER BY id", Long.class);
    }

    private int count(String table) { return db.queryForObject("SELECT count(*) FROM " + table, Integer.class); }

    @Test
    void aGameGoesToAnotherPhoneExactlyAsItWas() throws Exception {
        String text = " {\"story\" : 3.50,\n\t\"gear\":{ }, \"bag\":[null, {\"k\":\"axe\"}],\"chest\":[],\"look\":{\"name\":\"Ж \\u0416 \\\" \\\\ \\u0000 \\ud83d \uD83D\uDC3B\"}}\r\n";
        MockHttpServletResponse made = ask("new", null, "data", text, "info", Map.of("name", "Артур", "level", 7, "title", "Мастерская"));
        assertThat(made.getStatus()).isEqualTo(201);
        JsonNode first = read(made);
        String code = first.path("code").stringValue();
        assertThat(code).matches("[1-9][0-9]{11}");
        assertThat(first.path("rev").longValue()).isEqualTo(1);
        assertThat(made.getCookie("sever_save").getValue()).matches(code + "\\.[0-9a-f]{32}");

        // Another phone, where the code was typed in, and this one after its memory was wiped.
        for (MockHttpServletResponse got : List.of(ask("get", null, "code", code.replaceAll("(...)", "$1 ")), ask("get", code))) {
            assertThat(got.getStatus()).isEqualTo(200);
            assertThat(got.getCookie("sever_save").getValue()).isEqualTo(made.getCookie("sever_save").getValue());
            JsonNode game = read(got);
            assertThat(game.path("data").stringValue()).isEqualTo(text);
            assertThat(game.path("code").stringValue()).isEqualTo(code);
            assertThat(game.path("at")).isEqualTo(first.path("at"));
            assertThat(game.path("info")).isEqualTo(json.readTree("{\"name\":\"Артур\",\"level\":7,\"title\":\"Мастерская\"}"));
        }
        JsonNode seen = read(ask("look", code));
        assertThat(seen.path("at")).isEqualTo(first.path("at"));
        assertThat(seen.has("data")).isFalse();
        assertThat(Instant.parse(first.path("at").stringValue())).isBetween(Instant.now().minusSeconds(60), Instant.now().plusSeconds(5));
        assertThat(ask("look", "482913077561").getStatus()).isEqualTo(404);
        assertThat(ask("get", null).getStatus()).isEqualTo(204);
    }

    @Test
    void theDatabaseDoesNotKnowTheCode() {
        Made made = saves.create(game(1), LOW);
        saves.put(made.code(), 1, game(2), LOW, true);
        for (String table : List.of("sever_saves", "sever_save_codes", "sever_save_backups")) {
            assertThat(db.queryForList("SELECT t::text FROM " + table + " t", String.class)).isNotEmpty()
                    .noneMatch(row -> row.contains(made.code()));
        }
        assertThat(db.queryForObject("SELECT code_hash = encode(sha256(?::bytea), 'hex') FROM sever_save_codes", Boolean.class, made.code())).isTrue();
    }

    @Test
    void aPhoneThatKnowsAnOlderVersionOverwritesNothing() throws Exception {
        String code = saves.create(game(1), LOW).code();
        Map<String, Object> info = Map.of("name", "Артур", "level", 4, "title", "Дальше");
        JsonNode second = read(ask("put", null, "code", code, "rev", 1, "data", game(2), "info", info));
        assertThat(second.path("rev").longValue()).isEqualTo(2);

        MockHttpServletResponse late = ask("put", null, "code", code, "rev", 1, "data", game(3), "info", info);
        assertThat(late.getStatus()).isEqualTo(409);
        assertThat(late.getCookies()).isEmpty();
        assertThat(read(late).path("rev").longValue()).isEqualTo(2);
        assertThat(read(late).path("at")).isEqualTo(second.path("at"));
        assertThat(read(late).path("info").path("title").stringValue()).isEqualTo("Дальше");
        assertThat(saves.get(code).orElseThrow().data()).isEqualTo(game(2));
        assertThat(ask("put", null, "code", code, "data", game(3), "info", info).getStatus()).as("knows no version").isEqualTo(409);

        // He may decide against the version he has been shown. One that has come after it is never meant by that.
        assertThat(ask("put", null, "code", code, "rev", 1, "data", game(3), "info", info, "force", true).getStatus()).isEqualTo(409);
        assertThat(saves.get(code).orElseThrow().data()).isEqualTo(game(2));
        JsonNode forced = read(ask("put", null, "code", code, "rev", 2, "data", game(3), "info", info, "force", true));
        assertThat(forced.path("rev").longValue()).isEqualTo(3);
        assertThat(saves.get(code).orElseThrow().data()).isEqualTo(game(3));
        assertThat(kept()).containsExactly(1L, 2L);
        assertThat(ask("put", null, "code", "482913077561", "rev", 1, "data", game(3), "info", info, "force", true).getStatus()).isEqualTo(404);
    }

    /** It hung in a tunnel, or the browser has sent it twice. Meanwhile the game went on. */
    @Test
    void aRequestThatComesMuchTooLateOverwritesNothing() {
        String code = saves.create(game(1), LOW).code();
        for (int rev = 1; rev <= 5; rev++) assertThat(saves.put(code, rev, game(rev + 1), HIGH, rev == 3).orElseThrow().written()).isTrue();
        for (int rev = 0; rev <= 5; rev++) {
            for (boolean force : new boolean[] {false, true}) assertThat(saves.put(code, rev, game(90 + rev), HIGH, force).orElseThrow().written()).isFalse();
        }
        assertThat(saves.get(code)).map(Opened::data).contains(game(6));
        assertThat(saves.look(code).orElseThrow().rev()).isEqualTo(6);
    }

    /** The answer did not reach the phone, so it sends the same game again. That is neither a conflict nor a new version. */
    @Test
    void theSameGameOnceMoreChangesNothing() {
        String code = saves.create(game(1), LOW).code();
        Put written = saves.put(code, 1, game(2), LOW, false).orElseThrow();
        assertThat(saves.put(code, 1, game(2), LOW, false)).contains(written);
        for (int i = 0; i < 10; i++) assertThat(saves.put(code, 1, game(2), LOW, true)).contains(written);
        assertThat(saves.put(code, 2, game(2), LOW, false)).contains(written);
        assertThat(written.now().rev()).isEqualTo(2);
        assertThat(kept()).as("the older game is still there").containsExactly(1L);
    }

    @Test
    void ofManyPhonesAtTheSameMomentOnlyOneIsRight() throws Exception {
        String code = saves.create(game(1), LOW).code();
        ExecutorService pool = Executors.newFixedThreadPool(8);
        for (int round = 1; round <= 5; round++) {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Put>> answers = new ArrayList<>();
            for (int phone = 0; phone < 8; phone++) {
                int rev = round, story = round * 100 + phone;
                answers.add(pool.submit(() -> {
                    start.await();
                    return saves.put(code, rev, game(story), LOW, false).orElseThrow();
                }));
            }
            start.countDown();
            int written = 0;
            for (Future<Put> answer : answers) {
                assertThat(answer.get().now().rev()).isEqualTo(round + 1);
                if (answer.get().written()) written++;
            }
            assertThat(written).isEqualTo(1);
        }
        pool.shutdown();
        assertThat(saves.look(code).orElseThrow().rev()).isEqualTo(6);
    }

    @Test
    void anOldVersionIsKeptEverySixHoursAndBeforeEveryLoss() {
        String code = saves.create(game(1), LOW).code();
        for (int rev = 1; rev <= 4; rev++) saves.put(code, rev, game(rev + 1), HIGH, false);
        assertThat(kept()).as("the first one, and then none within six hours").containsExactly(1L);
        db.update("UPDATE sever_save_backups SET kept_at = now() - interval '5 hours 59 minutes'");
        saves.put(code, 5, game(6), HIGH, false);
        assertThat(kept()).containsExactly(1L);
        db.update("UPDATE sever_save_backups SET kept_at = now() - interval '6 hours 1 minute'");
        saves.put(code, 6, game(7), HIGH, false);
        assertThat(kept()).containsExactly(1L, 6L);
        // A new game where a better one was.
        saves.put(code, 7, game(0), LOW, false);
        assertThat(kept()).containsExactly(1L, 6L, 7L);
        assertThat(db.queryForObject("SELECT data || level || title FROM sever_save_backups WHERE rev = 7", String.class))
                .isEqualTo(game(7) + 12 + "Гараж");
        for (int rev = 8; rev <= 11; rev++) saves.put(code, rev, game(rev + 1), LOW, true);
        assertThat(kept()).as("the newest six").containsExactly(6L, 7L, 8L, 9L, 10L, 11L);
        for (int rev = 12; rev <= 30; rev++) saves.put(code, rev, game(rev + 1), LOW, true);
        assertThat(kept()).as("the newest six, and the one that had come furthest").containsExactly(7L, 25L, 26L, 27L, 28L, 29L, 30L);
        // As soon as the new game has come further it is as good as all the others.
        saves.put(code, 31, game(32), new Info("Артур", 20, "Дальше"), false);
        for (int rev = 32; rev <= 38; rev++) saves.put(code, rev, game(rev + 1), new Info("Артур", 20, "Дальше"), true);
        assertThat(kept()).containsExactly(33L, 34L, 35L, 36L, 37L, 38L);

        String other = saves.create(game(1), LOW).code();
        saves.put(other, 1, game(2), LOW, true);
        assertThat(kept()).as("each save has its own six").hasSize(7).endsWith(1L);
    }

    /** Exactly the two statements that stand in V165: whoever needs them one day has no time to try them out. */
    @Test
    void aKeptVersionComesBackByHand() throws Exception {
        String sql = new ClassPathResource("db/migration/V165__sever_saves.sql").getContentAsString(StandardCharsets.UTF_8);
        String find = byHand(sql, "SELECT b.id, b.rev"), bring = byHand(sql, "WITH old AS");
        String good = "{\"story\":3,\"gear\":{},\"bag\":[{\"k\":\"axe\"}],\"chest\":[],\"built\":[{\"line\":[]}],\"line\":{\"abcde1234\":57,\"fghij5678\":4}}";
        String bad = good.replace("{\"k\":\"axe\"}", "").replace(":4}}", ":9}}");
        String code = saves.create(good, HIGH).code(), other = saves.create(game(5), LOW).code();
        saves.put(code, 1, bad, LOW, true);
        assertThat(saves.put(other, 1, game(6), LOW, true).orElseThrow().written()).isTrue();

        List<Map<String, Object>> found = db.queryForList(find.replace("the twelve digits", code));
        assertThat(found).hasSize(1).first().extracting("rev", "level", "title").containsExactly(1L, 12, "Гараж");
        assertThat(db.update(bring.replace("17", found.get(0).get("id").toString()))).isEqualTo(1);

        Opened now = saves.get(code).orElseThrow();
        assertThat(now.data()).isEqualTo(good.replace("\"fghij5678\":4}", "\"fghij5678\":4,\"byhand3\":1}"));
        assertThat(now.rev()).isEqualTo(3);
        assertThat(now.info()).isEqualTo(HIGH);
        assertThat(db.queryForList("SELECT b.data FROM sever_save_backups b JOIN sever_saves s ON s.id = b.save_id WHERE s.level = 12 ORDER BY b.id", String.class))
                .as("what was there is kept as well").containsExactly(good, bad);
        assertThat(saves.get(other).orElseThrow().data()).as("nobody else is touched").isEqualTo(game(6));
        // The phone that has gone on knows an older version, so it has to ask first.
        assertThat(saves.put(code, 2, bad + " ", LOW, false).orElseThrow().written()).isFalse();
    }

    private static String byHand(String sql, String from) {
        String text = sql.substring(sql.indexOf("--   " + from));
        return text.substring(0, text.indexOf(';')).replaceAll("(?m)^-- +", "");
    }

    @Test
    void whatNobodyHasTouchedForAYearAndAHalfMakesRoomAFewAtATime() {
        String used = saves.create(game(1), LOW).code(), bound = saves.create(game(2), LOW).code(), young = saves.create(game(3), LOW).code();
        saves.bind(bound, UUID.randomUUID());
        List<String> old = new ArrayList<>();
        for (int i = 0; i < 25; i++) {
            old.add(saves.create(game(10 + i), LOW).code());
            saves.put(old.get(i), 1, game(50 + i), LOW, true);
        }
        db.update("UPDATE sever_saves SET touched_on = CURRENT_DATE - 541");
        db.update("UPDATE sever_saves SET touched_on = CURRENT_DATE - 540 WHERE data = ?", game(3));
        assertThat(saves.look(used)).as("who looks at it has touched it").isPresent();

        saves.create(game(4), LOW);
        assertThat(count("sever_saves")).isEqualTo(4 + 5);
        saves.create(game(5), LOW);
        assertThat(count("sever_saves")).isEqualTo(5);
        assertThat(count("sever_save_codes")).isEqualTo(5);
        assertThat(count("sever_save_backups")).isZero();
        for (String code : List.of(used, bound, young)) assertThat(saves.get(code)).isPresent();
        assertThat(old).allSatisfy(code -> assertThat(saves.look(code)).isEmpty());
    }

    @Test
    void fiftyThousandSavesAreEnough() {
        db.update("INSERT INTO sever_saves(id, rev, data, name, level, title, saved_at) "
                + "SELECT gen_random_uuid(), 1, '{}', '', 1, '', now() FROM generate_series(1, 49999)");
        // One that has just been started, the other one has counted before they came.
        SeverSaveService fresh = new SeverSaveService(db, transactions);
        String last = fresh.create(game(1), LOW).code();
        assertThatThrownBy(() -> fresh.create(game(2), LOW)).isInstanceOfSatisfying(ResponseStatusException.class,
                ex -> assertThat(ex.getStatusCode().value()).isEqualTo(503));
        assertThat(count("sever_saves")).isEqualTo(50_000);
        assertThat(fresh.put(last, 1, game(2), LOW, false).orElseThrow().written()).as("who plays already goes on").isTrue();

        // Forgotten ones are removed even when there is no room, and then there is some again.
        db.update("UPDATE sever_saves SET touched_on = CURRENT_DATE - 600 WHERE data = '{}'");
        assertThatThrownBy(() -> fresh.create(game(3), LOW)).isInstanceOf(ResponseStatusException.class);
        assertThat(count("sever_saves")).isEqualTo(49_980);
        assertThat(new SeverSaveService(db, transactions).create(game(3), LOW).rev()).isEqualTo(1);
    }

    /** The disk belongs to the whole school. */
    @Test
    void theyNeverGrowWithoutAnEnd() {
        String code = saves.create(game(1), LOW).code();
        long there = db.queryForObject("SELECT pg_total_relation_size('sever_saves') + pg_total_relation_size('sever_save_backups') + pg_total_relation_size('sever_save_codes')", Long.class);
        SeverSaveService roomy = new SeverSaveService(db, transactions, there + 1), full = new SeverSaveService(db, transactions, there),
                over = new SeverSaveService(db, transactions, there / 2);
        assertThat(roomy.create(game(2), LOW).rev()).isEqualTo(1);
        assertThatThrownBy(() -> full.create(game(3), LOW)).isInstanceOfSatisfying(ResponseStatusException.class,
                ex -> assertThat(ex.getStatusCode().value()).isEqualTo(503));
        assertThat(full.put(code, 1, game(2), LOW, false).orElseThrow().written()).as("who plays already goes on").isTrue();
        assertThatThrownBy(() -> over.put(code, 2, game(3), LOW, false)).isInstanceOfSatisfying(ResponseStatusException.class,
                ex -> assertThat(ex.getStatusCode().value()).isEqualTo(503));
        assertThat(over.get(code).orElseThrow().data()).as("reading needs no room").isEqualTo(game(2));
        assertThat(count("sever_saves")).isEqualTo(2);
    }

    @Test
    void theOwnerGetsHisGameBackWithHisSignIn() throws Exception {
        UUID owner = FullVersionTeachers.OWNER;
        db.update("INSERT INTO users(id, full_name, email, role, status, created_at, updated_at) VALUES (?, 'Owner', 'owner@test.local', 'TEACHER', 'ACTIVE', now(), now())", owner);
        String he = "Bearer " + tokens.generateToken(users.findById(owner).orElseThrow());
        String other = "Bearer " + tokens.generateToken(users.save(User.activeTeacher("Teacher", "teacher@test.local", "teacher", "unused")));
        mvc.perform(get(MINE)).andExpect(status().isUnauthorized());
        mvc.perform(get(MINE).header("Authorization", other)).andExpect(status().isNotFound());
        mvc.perform(get(MINE).header("Authorization", he)).andExpect(status().isNoContent());

        String phone = saves.create(game(1), LOW).code();
        mvc.perform(put(MINE).header("Authorization", other).contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + phone + "\"}"))
                .andExpect(status().isNotFound());
        mvc.perform(put(MINE).header("Authorization", he).contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + phone + "\"}"))
                .andExpect(status().isOk());

        JsonNode game = read(mvc.perform(get(MINE).header("Authorization", he)).andExpect(status().isOk()).andReturn().getResponse());
        String computer = game.path("code").stringValue();
        assertThat(computer).isNotEqualTo(phone);
        assertThat(game.path("data").stringValue()).isEqualTo(game(1));
        assertThat(game.path("info").path("level").intValue()).isEqualTo(3);
        // Both go on, and each sees what the other one has done.
        assertThat(saves.put(computer, 1, game(2), LOW, false).orElseThrow().written()).isTrue();
        assertThat(saves.put(phone, 1, game(3), LOW, false).orElseThrow().written()).isFalse();
        assertThat(saves.put(phone, 2, game(3), LOW, false).orElseThrow().written()).isTrue();
        assertThat(saves.look(computer).orElseThrow().rev()).isEqualTo(3);
    }

    @Test
    void theNewestBindingCountsAndNoDeviceIsShutOut() {
        UUID owner = UUID.randomUUID();
        String first = saves.create(game(1), LOW).code(), second = saves.create(game(2), HIGH).code();
        assertThat(saves.bind("482913077561", owner)).isEmpty();
        assertThat(saves.ofAccount(owner)).isEmpty();
        saves.bind(first, owner);
        saves.bind(second, owner);
        assertThat(saves.ofAccount(owner)).map(Opened::data).contains(game(2));
        saves.bind(first, owner);
        Opened mine = saves.ofAccount(owner).orElseThrow();
        assertThat(mine.data()).isEqualTo(game(1));

        // A computer that plays for weeks while the phone is opened again and again: of the made ones those stay that were used last.
        for (int i = 0; i < 60; i++) {
            db.update("UPDATE sever_save_codes SET used_at = used_at - interval '2 hours'");
            assertThat(saves.look(mine.code())).isPresent();
            saves.ofAccount(owner);
        }
        assertThat(db.queryForObject("SELECT count(*) FROM sever_save_codes WHERE for_account AND save_id = (SELECT save_id FROM sever_save_codes WHERE code_hash = ?)",
                Integer.class, SeverSaveCode.hash(first))).isEqualTo(50);
        assertThat(saves.get(mine.code())).isPresent();
        assertThat(saves.get(first)).as("the code it was made with is never one of them").isPresent();
        assertThat(saves.get(second)).isPresent();
    }
}
