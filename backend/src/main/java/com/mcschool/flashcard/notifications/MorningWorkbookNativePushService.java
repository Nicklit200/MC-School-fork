package com.mcschool.flashcard.notifications;

import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserStatus;
import jakarta.annotation.PreDestroy;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriUtils;

/** Durable deduplicated native Expo/APNs delivery to lesson teachers and active school admins. */
@Service
public class MorningWorkbookNativePushService {
    private static final Logger LOG = LoggerFactory.getLogger(MorningWorkbookNativePushService.class);
    private static final ZoneId BERLIN = ZoneId.of("Europe/Berlin");
    private final JdbcTemplate db;
    private final UserRepository users;
    private final NativePushDevices devices;
    private final ExpoPushService expo;
    private final AtomicBoolean busy = new AtomicBoolean();
    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread thread = new Thread(r, "morning-native-push");
        thread.setDaemon(true);
        return thread;
    });

    public MorningWorkbookNativePushService(JdbcTemplate db, UserRepository users,
            NativePushDevices devices, ExpoPushService expo) {
        this.db = db;
        this.users = users;
        this.devices = devices;
        this.expo = expo;
    }

    record Delivery(UUID teacher, String event, LocalDate date, UUID recipient, UUID device,
                    String eventState, UUID claim, int attempts) {}

    public void enqueue(UUID teacherId, String eventId, LocalDate date, boolean ready) {
        var recipients = new LinkedHashMap<UUID, User>();
        users.findById(teacherId).filter(u -> eligible(u, teacherId)).ifPresent(u -> recipients.put(u.getId(),u));
        for (User admin : users.findAdminAccountsByRole(Role.ADMIN))
            if (eligible(admin, teacherId)) recipients.put(admin.getId(),admin);
        for (User recipient : recipients.values()) {
            for (var device : devices.devicesFor(recipient.getId())) {
                db.update("""
                    INSERT INTO morning_workbook_native_push(teacher_id,event_id,lesson_date,recipient_id,device_id,event_state)
                    VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING
                    """, teacherId, eventId, date, recipient.getId(), device.id(), ready ? "READY" : "FAILED");
            }
        }
    }

    static boolean eligible(User user, UUID teacher) {
        return user != null && !user.isArchived() && user.getStatus() == UserStatus.ACTIVE
                && (user.getRole() == Role.ADMIN || (user.getRole() == Role.TEACHER && teacher.equals(user.getId())));
    }

    static String previewPath(UUID teacher, String event) {
        return "/lesson-workbook-preview/" + teacher + "/" + UriUtils.encodePathSegment(event, StandardCharsets.UTF_8);
    }

    @Scheduled(fixedDelay = 10000, initialDelay = 10000)
    public void dispatch() {
        if (!busy.compareAndSet(false, true)) return;
        try {
            worker.submit(() -> {
                try {
                    for (int i = 0; i < 10; i++) {
                        var next = claim();
                        if (next == null) break;
                        send(next);
                    }
                } catch (RuntimeException failure) {
                    LOG.warn("Morning native push dispatch failed type={}", failure.getClass().getSimpleName());
                } finally { busy.set(false); }
            });
        } catch (RuntimeException failure) { busy.set(false); throw failure; }
    }

    private Delivery claim() {
        UUID claim = UUID.randomUUID();
        var rows = db.query("""
            WITH next AS (
                SELECT teacher_id,event_id,lesson_date,device_id,event_state
                FROM morning_workbook_native_push
                WHERE lesson_date=?
                  AND (state='QUEUED'
                    OR (state='FAILED' AND attempts<4 AND updated_at<now()-interval '1 minute')
                    OR (state='SENDING' AND attempts<4 AND updated_at<now()-interval '5 minutes'))
                ORDER BY updated_at
                FOR UPDATE SKIP LOCKED LIMIT 1
            )
            UPDATE morning_workbook_native_push p SET state='SENDING',claim_id=?,attempts=p.attempts+1,updated_at=now()
            FROM next n WHERE p.teacher_id=n.teacher_id AND p.event_id=n.event_id AND p.lesson_date=n.lesson_date
              AND p.device_id=n.device_id AND p.event_state=n.event_state
            RETURNING p.teacher_id,p.event_id,p.lesson_date,p.recipient_id,p.device_id,p.event_state,p.attempts
            """, (rs,i) -> new Delivery(rs.getObject("teacher_id",UUID.class),rs.getString("event_id"),
                    rs.getObject("lesson_date",LocalDate.class),rs.getObject("recipient_id",UUID.class),
                    rs.getObject("device_id",UUID.class),rs.getString("event_state"),claim,rs.getInt("attempts")),
                LocalDate.now(BERLIN), claim);
        return rows.isEmpty() ? null : rows.get(0);
    }

    private void send(Delivery delivery) {
        try {
            User recipient = users.findById(delivery.recipient()).orElse(null);
            if (!eligible(recipient, delivery.teacher())) { finish(delivery, "SKIPPED"); return; }
            var device = devices.devicesFor(delivery.recipient()).stream()
                    .filter(d -> d.id().equals(delivery.device())).findFirst().orElse(null);
            if (device == null) { finish(delivery,"SKIPPED"); return; }
            boolean ready = "READY".equals(delivery.eventState());
            expo.send(device.token(), ready ? "Тетради готовы" : "Ошибка подготовки тетради",
                    ready ? "Персональные тетради и ответы готовы. Нажмите, чтобы открыть."
                          : "Не удалось подготовить одну из тетрадей. Нажмите, чтобы проверить урок.",
                    previewPath(delivery.teacher(), delivery.event()));
            finish(delivery, "ACCEPTED");
            LOG.info("Morning native push accepted teacher={} event={} recipient={} platform={} state={}",
                    delivery.teacher(), delivery.event(), delivery.recipient(),device.platform(),delivery.eventState());
        } catch (ExpoPushService.DeviceNotRegisteredException failure) {
            devices.disable(delivery.device());
            finish(delivery,"SKIPPED");
        } catch (RuntimeException failure) {
            finish(delivery,"FAILED");
            LOG.warn("Morning native push failed event={} recipient={} attempt={} type={}",
                    delivery.event(),delivery.recipient(),delivery.attempts(),failure.getClass().getSimpleName());
        }
    }

    private void finish(Delivery delivery,String state) {
        db.update("""
            UPDATE morning_workbook_native_push SET state=?,claim_id=NULL,updated_at=now()
            WHERE teacher_id=? AND event_id=? AND lesson_date=? AND device_id=? AND event_state=? AND claim_id=?
            """,state,delivery.teacher(),delivery.event(),delivery.date(),delivery.device(),delivery.eventState(),delivery.claim());
    }

    @PreDestroy public void close() { worker.shutdownNow(); }
}
