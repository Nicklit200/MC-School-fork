package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

/** Short-lived, allowlisted incident timeline. No raw errors, IPs, tokens, audio or video. */
@Service
public class ConnectionDiagnosticsService {
    private static final Logger log = LoggerFactory.getLogger(ConnectionDiagnosticsService.class);
    private static final Duration RETENTION = Duration.ofDays(7);
    private static final String CLIENT = "CONN_C_", PROVIDER = "CONN_P_";
    private static final Set<String> DISCONNECTS = Set.of(
            "DISCONNECT_UNKNOWN", "DISCONNECT_CLIENT", "DISCONNECT_DUPLICATE",
            "DISCONNECT_SERVER_SHUTDOWN", "DISCONNECT_REMOVED", "DISCONNECT_ROOM_DELETED",
            "DISCONNECT_STATE_MISMATCH", "DISCONNECT_JOIN_FAILURE", "DISCONNECT_MIGRATION",
            "DISCONNECT_SIGNAL", "DISCONNECT_ROOM_CLOSED", "DISCONNECT_TIMEOUT",
            "DISCONNECT_MEDIA", "DISCONNECT_OTHER");
    private static final Set<String> CLIENT_EVENTS = Set.of(
            "CONNECTED", "RECONNECTING", "SIGNAL_RECONNECTING", "RECONNECTED",
            "QUALITY_POOR", "QUALITY_LOST", "QUALITY_RECOVERED", "BROWSER_OFFLINE",
            "BROWSER_ONLINE", "PAGE_HIDDEN", "PAGE_VISIBLE", "CAMERA_MUTED",
            "CAMERA_UNMUTED", "CAMERA_PUBLISHED", "CAMERA_UNPUBLISHED");
    private final OnlineClassAccessService access;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    public ConnectionDiagnosticsService(OnlineClassAccessService access, JdbcTemplate jdbc, Clock clock) {
        this.access = access;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** Browser-reported observations are not proof of the underlying cause. */
    @Transactional
    public void report(AuthenticatedUser actor, UUID classId, UUID eventId, String category, Instant observedAt) {
        access.requireAdmitted(actor, classId);
        if (!CLIENT_EVENTS.contains(category) && !DISCONNECTS.contains(category))
            throw new IllegalArgumentException("Unsupported connection diagnostic");
        Instant at = boundedTime(observedAt);
        if (at == null) return;
        // A retransmission uses the same ID; the actor/class namespace prevents
        // a client-chosen UUID from suppressing another user's diagnostic.
        UUID id = namespaced("browser:" + classId + ":" + actor.id() + ":" + eventId);
        jdbc.update("""
            INSERT INTO kolyn_lesson_diagnostic_events(id,class_id,user_id,category,recorded_at)
            SELECT ?,?,?,?,?
            WHERE (SELECT count(*) FROM kolyn_lesson_diagnostic_events
                   WHERE class_id=? AND user_id=? AND left(category,7)=? AND recorded_at>=?) < 240
            ON CONFLICT (id) DO NOTHING
            """, id, classId, actor.id(), CLIENT + category, Timestamp.from(at),
                classId, actor.id(), CLIENT, Timestamp.from(clock.instant().minus(Duration.ofHours(1))));
    }

    public record ProviderEvent(UUID classId, UUID userId, String webhookId, String category, Instant observedAt) {}

    /** Only emitted by the verified LiveKit webhook handler. After commit,
     * so a diagnostic write cannot roll back attendance or block a classroom. */
    @Async
    @TransactionalEventListener
    public void recordProvider(ProviderEvent event) {
        try {
            Instant at = boundedTime(event.observedAt());
            if (at == null) return;
            if (!"CONNECTED".equals(event.category()) && !"ROOM_FINISHED".equals(event.category())
                    && !DISCONNECTS.contains(event.category())) return;
            UUID id = namespaced("provider:" + event.classId() + ":" + event.userId() + ":"
                    + event.category() + ":" + (event.webhookId().isBlank() ? at : event.webhookId()));
            jdbc.update("""
                INSERT INTO kolyn_lesson_diagnostic_events(id,class_id,user_id,category,recorded_at)
                VALUES (?,?,?,?,?) ON CONFLICT (id) DO NOTHING
                """, id, event.classId(), event.userId(), PROVIDER + event.category(), Timestamp.from(at));
        } catch (RuntimeException failure) {
            log.warn("Connection diagnostic storage failed: classId={}", event.classId());
        }
    }

    public record Incident(UUID userId, String participant, String source, String category, Instant observedAt) {}

    @Transactional(readOnly = true)
    public List<Incident> timeline(AuthenticatedUser teacher, UUID classId) {
        access.requireHost(teacher, classId);
        return jdbc.query("""
            SELECT d.user_id, u.full_name, d.category, d.recorded_at
            FROM kolyn_lesson_diagnostic_events d JOIN users u ON u.id=d.user_id
            WHERE d.class_id=? AND left(d.category,7) IN ('CONN_C_','CONN_P_') AND d.recorded_at>=?
            ORDER BY d.recorded_at DESC, d.id DESC LIMIT 500
            """, (rs, row) -> {
                String category = rs.getString("category");
                return new Incident(rs.getObject("user_id", UUID.class), rs.getString("full_name"),
                        category.startsWith(PROVIDER) ? "VERIFIED_LIVEKIT_WEBHOOK" : "BROWSER_REPORTED",
                        category.substring(7), rs.getTimestamp("recorded_at").toInstant());
            }, classId, Timestamp.from(clock.instant().minus(RETENTION)));
    }

    @Scheduled(fixedDelayString = "86400000", initialDelayString = "3600000")
    public void prune() {
        jdbc.update("DELETE FROM kolyn_lesson_diagnostic_events WHERE left(category,7) IN ('CONN_C_','CONN_P_') AND recorded_at < ?",
                Timestamp.from(clock.instant().minus(RETENTION)));
    }

    private Instant boundedTime(Instant at) {
        Instant now = clock.instant();
        if (at == null || at.isAfter(now.plusSeconds(60))) return now;
        if (at.isBefore(now.minus(RETENTION))) return null;
        return at.isAfter(now) ? now : at;
    }

    private static UUID namespaced(String value) {
        return UUID.nameUUIDFromBytes(value.getBytes(StandardCharsets.UTF_8));
    }

    /** Numeric values are the LiveKit protocol enum, not inferred from error strings. */
    static String disconnectCategory(int reason) {
        return switch (reason) {
            case 0 -> "DISCONNECT_UNKNOWN";
            case 1 -> "DISCONNECT_CLIENT";
            case 2 -> "DISCONNECT_DUPLICATE";
            case 3 -> "DISCONNECT_SERVER_SHUTDOWN";
            case 4 -> "DISCONNECT_REMOVED";
            case 5 -> "DISCONNECT_ROOM_DELETED";
            case 6 -> "DISCONNECT_STATE_MISMATCH";
            case 7 -> "DISCONNECT_JOIN_FAILURE";
            case 8 -> "DISCONNECT_MIGRATION";
            case 9 -> "DISCONNECT_SIGNAL";
            case 10 -> "DISCONNECT_ROOM_CLOSED";
            case 14 -> "DISCONNECT_TIMEOUT";
            case 15 -> "DISCONNECT_MEDIA";
            default -> "DISCONNECT_OTHER";
        };
    }
}
