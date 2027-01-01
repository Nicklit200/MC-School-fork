package com.mcschool.flashcard.sever.saves;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/**
 * Keeps the saved games of «Северный рубеж». A save is one text, stored exactly as the game has sent it, and a number that counts its
 * versions. Whoever brings a code of it may read and write it.
 */
@Service
public class SeverSaveService {

    /** What another phone shows of a game before it is loaded. */
    public record Info(String name, int level, String title) {}

    /** A version of a save, without the game itself. */
    public record Seen(long rev, Instant at, Info info) {}

    /** What is there now, and whether that is the game that was sent. */
    public record Put(boolean written, Seen now) {}

    /** A new save. Like the next one it never prints what must not get into a log. */
    public record Made(String code, long rev, Instant at) {
        @Override public String toString() { return "Made[rev=" + rev + "]"; }
    }

    /** A save with the game itself and a code that opens it. */
    public record Opened(String code, long rev, Instant at, Info info, String data) {
        @Override public String toString() { return "Opened[rev=" + rev + "]"; }
    }

    private record Row(UUID id, Seen seen, String data) {
        Opened with(String code) { return new Opened(code, seen.rev(), seen.at(), seen.info(), data); }
        @Override public String toString() { return "Row[rev=" + seen.rev() + "]"; }
    }

    private record Stock(long saves, long bytes, Instant at) {}

    static final int MOST_SAVES = 50_000;
    /** All tables together. The disk belongs to the whole school, and nobody has to sign in to write here. */
    static final long MOST_BYTES = 1L << 30;

    private static final Logger log = LoggerFactory.getLogger(SeverSaveService.class);
    private static final String SEEN = "s.id, s.rev, s.saved_at, s.name, s.level, s.title";

    private final JdbcTemplate db;
    private final TransactionTemplate tx;
    private final long mostBytes;
    private final AtomicReference<Stock> stock = new AtomicReference<>(new Stock(0, 0, Instant.EPOCH));

    @Autowired
    public SeverSaveService(JdbcTemplate db, PlatformTransactionManager transactions) {
        this(db, transactions, MOST_BYTES);
    }

    SeverSaveService(JdbcTemplate db, PlatformTransactionManager transactions, long mostBytes) {
        this.db = db;
        this.tx = new TransactionTemplate(transactions);
        this.mostBytes = mostBytes;
    }

    /** A new save with a code of its own. */
    public Made create(String data, Info info) {
        // What nobody has touched for a year and a half makes room, a few at a time. A game that is bound to an account stays.
        db.update("""
                WITH old AS (
                    SELECT id FROM sever_saves WHERE touched_on < CURRENT_DATE - 540 AND owner_id IS NULL
                    ORDER BY touched_on LIMIT 20 FOR UPDATE SKIP LOCKED)
                DELETE FROM sever_saves s USING old WHERE s.id = old.id
                """);
        if (full(stock())) throw noRoom();
        Made made = tx.execute(status -> {
            UUID id = UUID.randomUUID();
            Row row = first("""
                    INSERT INTO sever_saves AS s (id, rev, data, name, level, title, saved_at)
                    VALUES (?, 1, ?, ?, ?, ?, date_trunc('milliseconds', clock_timestamp())) RETURNING %s, '' AS data
                    """, id, data, info.name(), info.level(), info.title()).orElseThrow();
            return new Made(newCode(id, false), row.seen().rev(), row.seen().at());
        });
        stock.updateAndGet(there -> new Stock(there.saves() + 1, there.bytes(), there.at()));
        return made;
    }

    /**
     * Overwrites a save, if this phone names its newest version: whatever somebody else has written meanwhile is never overwritten, also
     * not by a request that was on its way for an hour. The row stays locked from the first look to the end, so that of two phones at the
     * same moment only one is right. force: his player has decided against the version that goes, so it is kept. Empty: nobody knows
     * this code.
     */
    public Optional<Put> put(String code, long rev, String data, Info info, boolean force) {
        // Whoever plays already may go on when no new ones may come any more, but not without an end.
        if (stock().bytes() >= 2 * mostBytes) throw noRoom();
        String hash = SeverSaveCode.hash(code);
        return Optional.ofNullable(tx.execute(status -> {
            Row old = first("""
                    SELECT %s, s.data FROM sever_save_codes c JOIN sever_saves s ON s.id = c.save_id
                    WHERE c.code_hash = ? FOR UPDATE OF s
                    """, hash).orElse(null);
            if (old == null) return null;
            touch(old.id(), hash);
            // The same game once more: the answer was lost on its way to the phone. Nothing is overwritten, so nothing is kept either,
            // and no older game is pushed out by it.
            if (old.data().equals(data)) return new Put(true, old.seen());
            if (old.seen().rev() != rev) return new Put(false, old.seen());
            keep(old.id(), force || info.level() < old.seen().info().level());
            return new Put(true, first("""
                    UPDATE sever_saves s SET rev = s.rev + 1, data = ?, name = ?, level = ?, title = ?,
                        saved_at = date_trunc('milliseconds', clock_timestamp())
                    WHERE s.id = ? RETURNING %s, '' AS data
                    """, data, info.name(), info.level(), info.title(), old.id()).orElseThrow().seen());
        }));
    }

    public Optional<Seen> look(String code) {
        return open(code, "'' AS data").map(Row::seen);
    }

    public Optional<Opened> get(String code) {
        return open(code, "s.data").map(row -> row.with(code));
    }

    /**
     * The game that is bound to this account. Its codes are not known here, so the device that asks gets a new one. All the others go
     * on working: a phone that plays right now is never shut out because a computer was switched on. Of the codes made this way the
     * fifty stay that were used last.
     */
    public Optional<Opened> ofAccount(UUID owner) {
        return Optional.ofNullable(tx.execute(status -> {
            Row row = first("""
                    SELECT %s, s.data FROM sever_saves s WHERE s.owner_id = ? ORDER BY s.bound_at DESC LIMIT 1
                    """, owner).orElse(null);
            if (row == null) return null;
            String code = newCode(row.id(), true);
            touch(row.id(), SeverSaveCode.hash(code));
            db.update("""
                    DELETE FROM sever_save_codes WHERE save_id = ? AND for_account AND code_hash NOT IN (
                        SELECT code_hash FROM sever_save_codes WHERE save_id = ? AND for_account ORDER BY used_at DESC LIMIT 50)
                    """, row.id(), row.id());
            return row.with(code);
        }));
    }

    /** Binds a save to an account. The newest binding counts. A game bound earlier is still there for whoever has its code. */
    public Optional<Seen> bind(String code, UUID owner) {
        return first("""
                UPDATE sever_saves s SET owner_id = ?, bound_at = clock_timestamp(), touched_on = CURRENT_DATE
                FROM sever_save_codes c WHERE c.save_id = s.id AND c.code_hash = ? RETURNING %s, '' AS data
                """, owner, SeverSaveCode.hash(code)).map(Row::seen);
    }

    private Optional<Row> open(String code, String data) {
        String hash = SeverSaveCode.hash(code);
        Optional<Row> row = first("SELECT %s, " + data + " FROM sever_save_codes c JOIN sever_saves s ON s.id = c.save_id "
                + "WHERE c.code_hash = ?", hash);
        row.ifPresent(found -> touch(found.id(), hash));
        return row;
    }

    /** Somebody still has this game. Written down once a day for the save and once an hour for the code. */
    private void touch(UUID save, String hash) {
        db.update("UPDATE sever_saves SET touched_on = CURRENT_DATE WHERE id = ? AND touched_on < CURRENT_DATE", save);
        db.update("UPDATE sever_save_codes SET used_at = now() WHERE code_hash = ? AND used_at < now() - interval '1 hour'", hash);
    }

    /**
     * Puts the old version aside before it is overwritten: always, or when none was for six hours. The newest six stay, and of the
     * others the one that had come furthest: whoever has begun again by mistake may notice it only next week.
     */
    private void keep(UUID save, boolean always) {
        int kept = db.update("""
                INSERT INTO sever_save_backups(save_id, rev, data, name, level, title, saved_at)
                SELECT s.id, s.rev, s.data, s.name, s.level, s.title, s.saved_at FROM sever_saves s
                WHERE s.id = ? AND (? OR NOT EXISTS (
                    SELECT 1 FROM sever_save_backups b WHERE b.save_id = s.id AND b.kept_at > now() - interval '6 hours'))
                """, save, always);
        if (kept > 0) db.update("""
                DELETE FROM sever_save_backups WHERE save_id = ? AND id NOT IN (
                    SELECT id FROM sever_save_backups WHERE save_id = ? ORDER BY id DESC LIMIT 6)
                    AND id <> (SELECT id FROM sever_save_backups WHERE save_id = ? ORDER BY level DESC, id DESC LIMIT 1)
                """, save, save, save);
    }

    private String newCode(UUID save, boolean forAccount) {
        for (int tries = 0; tries < 5; tries++) {
            String code = SeverSaveCode.make();
            if (db.update("INSERT INTO sever_save_codes(code_hash, save_id, for_account) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
                    SeverSaveCode.hash(code), save, forAccount) == 1) return code;
        }
        throw new IllegalStateException("No free code for a saved game");
    }

    /** How much there is. Counted once a minute, in between only what is made here is added. */
    private Stock stock() {
        Instant now = Instant.now();
        Stock known = stock.get();
        if (known.at().isAfter(now.minusSeconds(60))) return known;
        Stock counted = db.queryForObject("""
                SELECT count(*), pg_total_relation_size('sever_saves') + pg_total_relation_size('sever_save_backups')
                    + pg_total_relation_size('sever_save_codes') FROM sever_saves
                """, (row, n) -> new Stock(row.getLong(1), row.getLong(2), now));
        stock.set(counted);
        if (full(counted)) log.warn("No more room for saved games: {} of them in {} MB", counted.saves(), counted.bytes() >> 20);
        return counted;
    }

    private boolean full(Stock there) { return there.saves() >= MOST_SAVES || there.bytes() >= mostBytes; }

    private static ResponseStatusException noRoom() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "No more room for saved games");
    }

    /** The first row of a statement that answers with the fields of {@link #SEEN} and the game. */
    private Optional<Row> first(String sql, Object... values) {
        return db.query(sql.formatted(SEEN), SeverSaveService::row, values).stream().findFirst();
    }

    private static Row row(ResultSet row, int number) throws SQLException {
        return new Row(row.getObject("id", UUID.class), new Seen(row.getLong("rev"), row.getTimestamp("saved_at").toInstant(),
                new Info(row.getString("name"), row.getInt("level"), row.getString("title"))), row.getString("data"));
    }
}
