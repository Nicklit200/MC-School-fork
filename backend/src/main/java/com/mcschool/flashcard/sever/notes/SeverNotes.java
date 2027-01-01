package com.mcschool.flashcard.sever.notes;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

/** Keeps the notes, the phones that may send them and the codes that make a phone one of them. */
@Service
public class SeverNotes {

    static final int AN_HOUR = 60;
    static final int MOST = 300;
    static final long ROOM = 300L * 1024 * 1024;

    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final SecureRandom random = new SecureRandom();

    public SeverNotes(JdbcTemplate db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    public record Code(String code, Instant until) {}

    // ---------- his side ----------

    @Transactional
    public UUID keep(String source, SeverNote.Sent note) {
        // One after the other. So the limits are counted right, and the time of a note never lies before one that
        // could be read already: whoever asks for everything after the last one he knows misses none.
        db.execute("LOCK TABLE sever_notes IN SHARE ROW EXCLUSIVE MODE");
        List<UUID> known = db.queryForList(
                "SELECT id FROM sever_notes WHERE sha256(audio) = ?", UUID.class, sha256(note.audio()));
        if (!known.isEmpty()) return known.get(0);
        Integer lately = db.queryForObject(
                "SELECT count(*) FROM sever_notes WHERE created_at > now() - interval '1 hour'", Integer.class);
        if (lately != null && lately >= AN_HOUR) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many notes, try again later");
        }
        UUID id = UUID.randomUUID();
        db.update(connection -> {
            PreparedStatement insert = connection.prepareStatement("""
                    INSERT INTO sever_notes (id, source, audio, mime, seconds, info, save, pictures)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """);
            insert.setObject(1, id);
            insert.setString(2, source);
            insert.setBytes(3, note.audio());
            insert.setString(4, note.mime());
            insert.setDouble(5, note.seconds());
            insert.setString(6, note.info().toString());
            insert.setString(7, note.save());
            insert.setArray(8, connection.createArrayOf("bytea", note.pictures().toArray(new byte[0][])));
            return insert;
        });
        trim(MOST, ROOM);
        return id;
    }

    /** Makes room: the oldest ones that are done go first, then the oldest that have been read, new ones last of all. */
    void trim(int most, long room) {
        db.update("""
                DELETE FROM sever_notes WHERE id IN (
                    SELECT id FROM (
                        SELECT id, count(*) OVER kept AS number, sum(
                            octet_length(audio) + octet_length(info) + coalesce(octet_length(save), 0)
                                + pg_column_size(pictures)) OVER kept AS size
                        FROM sever_notes
                        WINDOW kept AS (ORDER BY CASE state WHEN 'new' THEN 0 WHEN 'read' THEN 1 ELSE 2 END,
                            created_at DESC, id)
                    ) AS sorted
                    WHERE number > ? OR size > ?)
                """, most, room);
    }

    @Scheduled(initialDelayString = "PT10M", fixedDelayString = "PT6H")
    @Transactional
    public void tidy() {
        db.update("DELETE FROM sever_notes WHERE state = 'done' AND done_at < now() - interval '30 days'");
        db.update("DELETE FROM sever_note_codes WHERE expires_at < now() - interval '30 days'");
        // The cookie of such a phone is gone as well.
        db.update("DELETE FROM sever_note_phones WHERE seen_at < now() - interval '400 days'");
    }

    // ---------- his phone ----------

    /** Uses the code up and makes the secret that this phone keeps from now on. Empty: no such code, used or too old. */
    @Transactional
    public Optional<String> pair(String code, String label) {
        if (!looksRight(code)) return Optional.empty();
        int good = db.update("""
                UPDATE sever_note_codes SET used_at = now()
                WHERE code_hash = ? AND used_at IS NULL AND expires_at > now()
                """, hash(code));
        if (good == 0) return Optional.empty();
        byte[] secret = new byte[32];
        random.nextBytes(secret);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        db.update("INSERT INTO sever_note_phones (token_hash, label) VALUES (?, ?)", hash(token), label);
        return Optional.of(token);
    }

    static boolean looksRight(String code) {
        return code != null && code.matches("[0-9]{8}");
    }

    public boolean knows(String token) {
        return token != null && token.length() == 43
                && db.update("UPDATE sever_note_phones SET seen_at = now() WHERE token_hash = ?", hash(token)) > 0;
    }

    // ---------- the developer ----------

    /** Only the newest code is good: whoever still has an older one gets nothing with it. */
    @Transactional
    public Code newCode() {
        takeBack();
        String code = String.format("%08d", random.nextInt(100_000_000));
        Instant until = db.queryForObject("""
                INSERT INTO sever_note_codes (code_hash, expires_at) VALUES (?, now() + interval '24 hours')
                ON CONFLICT (code_hash) DO UPDATE SET expires_at = excluded.expires_at, used_at = NULL
                RETURNING expires_at
                """, (row, number) -> time(row, "expires_at"), hash(code));
        return new Code(code, until);
    }

    public List<SeverNote.Listed> list(Instant after) {
        return db.query("""
                SELECT id, created_at, source, state, mime, seconds, said, info, save FROM sever_notes
                WHERE created_at > ? ORDER BY created_at, id
                """, (row, number) -> new SeverNote.Listed(row.getObject("id", UUID.class), time(row, "created_at"),
                        row.getString("source"), row.getString("state"), row.getString("mime"), row.getDouble("seconds"),
                        row.getString("said"), json.readTree(row.getString("info")), row.getString("save")),
                (after == null ? Instant.EPOCH : after).atOffset(ZoneOffset.UTC));
    }

    /** Whoever has fetched it whole has read it. */
    @Transactional
    public Optional<SeverNote.Whole> get(UUID id) {
        db.update("UPDATE sever_notes SET state = 'read' WHERE id = ? AND state = 'new'", id);
        return db.query("SELECT * FROM sever_notes WHERE id = ?", (row, number) -> new SeverNote.Whole(
                row.getObject("id", UUID.class), time(row, "created_at"), row.getString("source"), row.getString("state"),
                row.getString("mime"), row.getDouble("seconds"), row.getString("said"),
                json.readTree(row.getString("info")), row.getString("save"), row.getBytes("audio"),
                List.of((byte[][]) row.getArray("pictures").getArray())), id).stream().findFirst();
    }

    /** said: his words as text. Left out, what has been written down before stays. */
    public boolean done(UUID id, String said) {
        return db.update("""
                UPDATE sever_notes SET state = 'done', said = coalesce(?, said), done_at = coalesce(done_at, now())
                WHERE id = ?
                """, said, id) > 0;
    }

    public boolean drop(UUID id) {
        return db.update("DELETE FROM sever_notes WHERE id = ?", id) > 0;
    }

    /** Returns how many there were. */
    @Transactional
    public int forgetPhones() {
        takeBack();
        return db.update("DELETE FROM sever_note_phones");
    }

    private void takeBack() {
        db.update("UPDATE sever_note_codes SET expires_at = now() WHERE used_at IS NULL AND expires_at > now()");
    }

    private static Instant time(ResultSet row, String column) throws SQLException {
        return row.getObject(column, OffsetDateTime.class).toInstant();
    }

    static String hash(String secret) {
        return HexFormat.of().formatHex(sha256(secret.getBytes(StandardCharsets.UTF_8)));
    }

    static byte[] sha256(byte[] bytes) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(bytes);
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
