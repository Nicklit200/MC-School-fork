package com.mcschool.flashcard.liveclasses;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Versioned source of generated apps. Source is written once per version and never updated
 * (the database trigger enforces this too). Board state lives in the annotation log, not here.
 */
@Repository
public class KolinGeneratedAppStore {
    /** A provider call that outlives this is treated as abandoned (for example after a restart). */
    // The generator touches its row every 15 seconds, so a row this quiet has lost its server.
    static final long GENERATION_TIMEOUT_SECONDS = 75;

    public record Version(UUID id, UUID appId, UUID classId, UUID teacherId, int versionNo, UUID parentVersionId,
                          UUID worksheetId, String status, String requestKind, String requestText, int repairAttempt,
                          String runtimeVersion, String title, String libraries, String sourceJson, String sourceSha256,
                          String validationReport, String failureCode, Instant confirmedAt, Instant createdAt) {
        public boolean usable() { return "VALID".equals(status); }
    }
    public record Placement(UUID id, UUID versionId, UUID classId, String targetId, UUID studentId,
                            UUID documentId, UUID operationId, int pageNumber) {}
    public record UsageTotals(long requests, long failed, long inputTokens, long outputTokens, BigDecimal costUsd, boolean costComplete) {}

    private static final String SELECT = """
        SELECT v.*, a.class_id, a.teacher_id FROM kolyn_generated_app_versions v
        JOIN kolyn_generated_apps a ON a.id=v.app_id
        """;
    private static final RowMapper<Version> VERSION = (rs, i) -> {
        String status = rs.getString("status");
        boolean abandoned = "GENERATING".equals(status)
                && rs.getTimestamp("updated_at").toInstant().isBefore(Instant.now().minusSeconds(GENERATION_TIMEOUT_SECONDS));
        var confirmed = rs.getTimestamp("confirmed_at");
        return new Version(rs.getObject("id", UUID.class), rs.getObject("app_id", UUID.class), rs.getObject("class_id", UUID.class),
                rs.getObject("teacher_id", UUID.class), rs.getInt("version_no"), rs.getObject("parent_version_id", UUID.class),
                rs.getObject("worksheet_id", UUID.class), abandoned ? "FAILED" : status, rs.getString("request_kind"),
                rs.getString("request_text"), rs.getInt("repair_attempt"), rs.getString("runtime_version"), rs.getString("title"),
                rs.getString("libraries"), rs.getString("source_json"), rs.getString("source_sha256"),
                rs.getString("validation_report"), abandoned ? "ABANDONED" : rs.getString("failure_code"),
                confirmed == null ? null : confirmed.toInstant(), rs.getTimestamp("created_at").toInstant());
    };
    private static final RowMapper<Placement> PLACEMENT = (rs, i) -> new Placement(rs.getObject("id", UUID.class),
            rs.getObject("version_id", UUID.class), rs.getObject("class_id", UUID.class), rs.getString("target_id"),
            rs.getObject("student_id", UUID.class), rs.getObject("document_id", UUID.class),
            rs.getObject("operation_id", UUID.class), rs.getInt("page_number"));

    private final JdbcTemplate db;
    public KolinGeneratedAppStore(JdbcTemplate db) { this.db = db; }

    @Transactional
    public UUID createApp(UUID classId, UUID teacherId) {
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO kolyn_generated_apps(id,class_id,teacher_id) VALUES (?,?,?)", id, classId, teacherId);
        return id;
    }

    /** The app row lock serializes numbering, so two edits can never share a version number. */
    @Transactional
    public Version createVersion(UUID appId, UUID parentVersionId, UUID worksheetId, String kind, String requestText, int repairAttempt) {
        db.queryForObject("SELECT id FROM kolyn_generated_apps WHERE id=? FOR UPDATE", UUID.class, appId);
        Integer next = db.queryForObject("SELECT COALESCE(MAX(version_no),0)+1 FROM kolyn_generated_app_versions WHERE app_id=?", Integer.class, appId);
        UUID id = UUID.randomUUID();
        db.update("""
            INSERT INTO kolyn_generated_app_versions
              (id,app_id,version_no,parent_version_id,worksheet_id,status,request_kind,request_text,repair_attempt,runtime_version)
            VALUES (?,?,?,?,?,'GENERATING',?,?,?,?)
            """, id, appId, next, parentVersionId, worksheetId, kind, requestText, repairAttempt, KolinGeneratedAppSpec.RUNTIME_VERSION);
        return find(id).orElseThrow();
    }

    public Optional<Version> find(UUID id) {
        return db.query(SELECT + " WHERE v.id=?", VERSION, id).stream().findFirst();
    }
    public Optional<Version> findForUpdate(UUID id) {
        return db.query(SELECT + " WHERE v.id=? FOR UPDATE OF v", VERSION, id).stream().findFirst();
    }
    public Optional<Version> latestForWorksheet(UUID worksheetId) {
        return db.query(SELECT + " WHERE v.worksheet_id=? ORDER BY v.version_no DESC LIMIT 1", VERSION, worksheetId).stream().findFirst();
    }
    public List<Version> history(UUID appId) {
        return db.query(SELECT + " WHERE v.app_id=? ORDER BY v.version_no", VERSION, appId);
    }
    /** Heartbeat of a running generation. */
    public void touch(UUID id) { db.update("UPDATE kolyn_generated_app_versions SET updated_at=now() WHERE id=? AND status='GENERATING'", id); }
    public boolean generating(UUID classId, UUID teacherId) {
        Integer count = db.queryForObject("""
            SELECT COUNT(*) FROM kolyn_generated_app_versions v JOIN kolyn_generated_apps a ON a.id=v.app_id
            WHERE a.class_id=? AND a.teacher_id=? AND v.status='GENERATING' AND v.updated_at > now() - make_interval(secs => ?)
            """, Integer.class, classId, teacherId, (double) GENERATION_TIMEOUT_SECONDS);
        return count != null && count > 0;
    }

    /** Only a version still being generated can receive its source, exactly once. */
    public boolean storeSource(UUID id, String title, String libraries, String sourceJson, String sha256, int bytes) {
        return db.update("""
            UPDATE kolyn_generated_app_versions SET status='PENDING_VALIDATION',title=?,libraries=?,source_json=?,
              source_sha256=?,source_bytes=?,updated_at=now() WHERE id=? AND status='GENERATING' AND source_json IS NULL
            """, title, libraries, sourceJson, sha256, bytes, id) == 1;
    }
    public boolean finish(UUID id, String fromStatus, String status, String report, String failureCode) {
        return db.update("""
            UPDATE kolyn_generated_app_versions SET status=?,validation_report=?,failure_code=?,updated_at=now()
            WHERE id=? AND status=? AND confirmed_at IS NULL
            """, status, report, failureCode, id, fromStatus) == 1;
    }
    /** The visual review runs at most once per version: whoever claims it first decides. */
    public boolean claimReview(UUID id) {
        return db.update("UPDATE kolyn_generated_app_versions SET review_status='RUNNING',updated_at=now() WHERE id=? AND status='VALID' AND confirmed_at IS NULL AND review_status IS NULL", id) == 1;
    }
    public void finishReview(UUID id, String status, String report) {
        db.update("UPDATE kolyn_generated_app_versions SET review_status=?,review_report=?,updated_at=now() WHERE id=?", status, report, id);
    }
    public String reviewStatus(UUID id) {
        return db.query("SELECT review_status FROM kolyn_generated_app_versions WHERE id=?", rs -> rs.next() ? rs.getString(1) : null, id);
    }
    public void confirm(UUID id) {
        db.update("UPDATE kolyn_generated_app_versions SET confirmed_at=now(),updated_at=now() WHERE id=? AND status='VALID' AND confirmed_at IS NULL", id);
    }

    public Optional<Placement> placement(UUID versionId, String targetId) {
        return db.query("SELECT * FROM kolyn_generated_app_placements WHERE version_id=? AND target_id=?", PLACEMENT, versionId, targetId).stream().findFirst();
    }
    public List<Placement> placements(UUID versionId, UUID classId) {
        return db.query("SELECT * FROM kolyn_generated_app_placements WHERE version_id=? AND class_id=? ORDER BY created_at", PLACEMENT, versionId, classId);
    }
    public void place(UUID versionId, UUID classId, UUID teacherId, String targetId, UUID studentId, UUID documentId, UUID operationId, int page) {
        db.update("""
            INSERT INTO kolyn_generated_app_placements(id,version_id,class_id,teacher_id,target_id,student_id,document_id,operation_id,page_number)
            VALUES (?,?,?,?,?,?,?,?,?)
            """, UUID.randomUUID(), versionId, classId, teacherId, targetId, studentId, documentId, operationId, page);
    }

    public UUID startUsage(Version version) {
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO kolyn_generated_app_usage_events(id,version_id,class_id,teacher_id,request_kind) VALUES (?,?,?,?,?)",
                id, version.id(), version.classId(), version.teacherId(), version.requestKind());
        return id;
    }
    // Standard short-context USD per million, https://developers.openai.com/api/docs/pricing (2026-12-13).
    // Only the exact model or a dated snapshot qualifies. Never guess a price for an unknown model.
    private record Rates(BigDecimal input, BigDecimal cached, BigDecimal output) {
        Rates(String input, String cached, String output) {
            this(new BigDecimal(input), new BigDecimal(cached), new BigDecimal(output));
        }
    }
    private static final Map<String,Rates> STANDARD = Map.of(
            "gpt-6-luna", new Rates("0.10", "0.01", "0.50"),
            "gpt-6.1-terra", new Rates("1", "0.05", "5"),
            "gpt-6.2-sol", new Rates("2", "0.10", "10"),
            "gpt-6.3-astra", new Rates("8", "0.40", "40"));

    /** Cost is recorded only when every price and token count is known; otherwise it stays NULL, never zero. */
    public void finishUsage(UUID id, String state, String failureCode, String model, String responseId, Long input, Long cached,
                            Long output, Long reasoning, BigDecimal inputPrice, BigDecimal cachedPrice, BigDecimal outputPrice, long durationMs) {
        if (model != null && inputPrice == null && cachedPrice == null && outputPrice == null) {
            Rates fallback = STANDARD.get(model.replaceFirst("-[0-9]{4}-[0-9]{2}-[0-9]{2}$", ""));
            if (fallback != null) {
                inputPrice = fallback.input();
                cachedPrice = fallback.cached();
                outputPrice = fallback.output();
            }
        }
        BigDecimal cost = null;
        if (input != null && output != null && inputPrice != null && outputPrice != null && (cached == null || cached == 0 || cachedPrice != null)) {
            long cache = cached == null ? 0 : Math.min(cached, input);
            cost = BigDecimal.valueOf(input - cache).multiply(inputPrice)
                    .add(cachedPrice == null ? BigDecimal.ZERO : BigDecimal.valueOf(cache).multiply(cachedPrice))
                    .add(BigDecimal.valueOf(output).multiply(outputPrice))
                    .divide(BigDecimal.valueOf(1_000_000), 10, java.math.RoundingMode.HALF_UP);
        }
        db.update("""
            UPDATE kolyn_generated_app_usage_events SET state=?,failure_code=?,model_name=?,response_id=?,input_tokens=?,
              cached_input_tokens=?,output_tokens=?,reasoning_tokens=?,input_price_usd_per_million=?,
              cached_input_price_usd_per_million=?,output_price_usd_per_million=?,cost_usd=?,duration_ms=?,finished_at=now()
            WHERE id=? AND state='STARTED'
            """, state, failureCode, model, responseId, input, cached, output, reasoning, inputPrice, cachedPrice, outputPrice, cost, durationMs, id);
    }
    /** What one app has cost so far: every model request of all its versions, repairs and reviews included. */
    public Map<String,Object> usageOfApp(UUID appId) {
        return db.queryForObject("""
            SELECT COUNT(*) requests, COALESCE(SUM(u.input_tokens),0) input_tokens, COALESCE(SUM(u.cached_input_tokens),0) cached_tokens,
              COALESCE(SUM(u.output_tokens),0) output_tokens, COALESCE(SUM(u.reasoning_tokens),0) reasoning_tokens,
              COALESCE(SUM(u.duration_ms),0) duration_ms, SUM(u.cost_usd) cost,
              COUNT(*) FILTER (WHERE u.cost_usd IS NULL)=0 cost_complete
            FROM kolyn_generated_app_usage_events u JOIN kolyn_generated_app_versions v ON v.id=u.version_id WHERE v.app_id=?
            """, (rs, i) -> {
                var out = new java.util.LinkedHashMap<String,Object>();
                out.put("requests", rs.getLong("requests")); out.put("inputTokens", rs.getLong("input_tokens")); out.put("cachedInputTokens", rs.getLong("cached_tokens"));
                out.put("outputTokens", rs.getLong("output_tokens")); out.put("reasoningTokens", rs.getLong("reasoning_tokens")); out.put("durationMs", rs.getLong("duration_ms"));
                out.put("costUsd", rs.getBoolean("cost_complete") ? rs.getBigDecimal("cost") : null);
                return out;
            }, appId);
    }
    public UsageTotals usage(UUID classId, UUID teacherId) {
        return db.queryForObject("""
            SELECT COUNT(*) requests, COUNT(*) FILTER (WHERE state='FAILED') failed, COALESCE(SUM(input_tokens),0) input_tokens,
              COALESCE(SUM(output_tokens),0) output_tokens, SUM(cost_usd) cost,
              COUNT(*) FILTER (WHERE state<>'STARTED' AND cost_usd IS NULL)=0 cost_complete
            FROM kolyn_generated_app_usage_events WHERE class_id=? AND teacher_id=?
            """, (rs, i) -> new UsageTotals(rs.getLong("requests"), rs.getLong("failed"), rs.getLong("input_tokens"),
                rs.getLong("output_tokens"), rs.getBigDecimal("cost"), rs.getBoolean("cost_complete")), classId, teacherId);
    }
}
