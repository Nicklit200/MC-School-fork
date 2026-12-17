package com.mcschool.flashcard.lessons;

import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** Call after locking the occurrence; never change a substituted live or scheduled roster. */
@Service
public class OccurrenceSubstitutionGuard {
    private final JdbcTemplate jdbc;
    public OccurrenceSubstitutionGuard(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    public boolean assigned(UUID owner, String eventId) {
        Integer count=jdbc.queryForObject("""
                SELECT count(*) FROM lesson_substitution_preparation d
                JOIN online_classes c ON c.id=d.class_id
                WHERE d.source_teacher_id=? AND d.event_id=? AND d.revoked_at IS NULL
                  AND c.status IN ('SCHEDULED','LOBBY_OPEN','LIVE')
                """,Integer.class,owner,eventId);
        return count!=null&&count>0;
    }
    public void requireUnassigned(UUID owner,String eventId) {
        if (assigned(owner,eventId)) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Cancel the substitution before changing the time or participants");
    }
}
