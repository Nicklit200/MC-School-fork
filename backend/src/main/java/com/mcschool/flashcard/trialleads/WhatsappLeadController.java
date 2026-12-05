package com.mcschool.flashcard.trialleads;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.sql.Timestamp;
import java.time.Instant;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class WhatsappLeadController {
    private final JdbcTemplate jdbc;
    private final MetaFunnelService metaFunnelService;
    public WhatsappLeadController(JdbcTemplate jdbc, MetaFunnelService metaFunnelService) {
        this.jdbc = jdbc;
        this.metaFunnelService = metaFunnelService;
    }

    // Form-encoded POST supports sendBeacon on mobile without a CORS preflight.
    // Only explicit opt-in permits attribution; never collect a phone or send Meta events here.
    @PostMapping("/public/whatsapp-attempts")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void capture(@RequestParam UUID id, @RequestParam(required=false) String sessionId,
            @RequestParam(required=false) String grade, @RequestParam(required=false) String schoolType,
            @RequestParam(required=false) String subject, @RequestParam(required=false) String goal,
            @RequestParam(required=false) String priority,
            @RequestParam(required=false) Boolean marketingConsent,
            @RequestParam(required=false) String fbp,
            @RequestParam(required=false) String fbc,
            @RequestParam(required=false) String eventSourceUrl,
            @RequestParam(required=false) Boolean revokeConsent) {
        String session = bounded(sessionId, 80);
        if (Boolean.TRUE.equals(revokeConsent)) {
            if (!validSession(session)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Missing consent session");
            revoke(session);
            return;
        }
        // Consent comes from the visitor at the click, not from an administrator.
        String sourceUrl = Boolean.TRUE.equals(marketingConsent) && validSession(session)
                ? whatsappSourceUrl(eventSourceUrl) : null;
        boolean consented = sourceUrl != null;
        // No consented session ID: retain only the anonymous contact action.
        jdbc.update("""
                INSERT INTO whatsapp_lead_attempts (id,session_id,grade,school_type,subject,goal,priority,evidence,
                    meta_marketing_consent,meta_fbp,meta_fbc,meta_event_source_url,meta_consent_at)
                VALUES (COALESCE(md5('whatsapp:' || CAST(? AS VARCHAR))::uuid, ?), ?, ?, ?, ?, ?, ?, 'CLICK',
                    ?,?,?,?,CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE NULL END)
                ON CONFLICT (id) DO UPDATE SET
                    grade=COALESCE(EXCLUDED.grade,whatsapp_lead_attempts.grade),
                    school_type=COALESCE(EXCLUDED.school_type,whatsapp_lead_attempts.school_type),
                    subject=COALESCE(EXCLUDED.subject,whatsapp_lead_attempts.subject),
                    goal=COALESCE(EXCLUDED.goal,whatsapp_lead_attempts.goal),
                    priority=COALESCE(EXCLUDED.priority,whatsapp_lead_attempts.priority),
                    meta_marketing_consent=CASE WHEN whatsapp_lead_attempts.meta_revoked_at IS NULL
                        THEN whatsapp_lead_attempts.meta_marketing_consent OR EXCLUDED.meta_marketing_consent ELSE FALSE END,
                    meta_fbp=CASE WHEN whatsapp_lead_attempts.meta_revoked_at IS NULL
                        THEN COALESCE(whatsapp_lead_attempts.meta_fbp,EXCLUDED.meta_fbp) ELSE NULL END,
                    meta_fbc=CASE WHEN whatsapp_lead_attempts.meta_revoked_at IS NULL
                        THEN COALESCE(whatsapp_lead_attempts.meta_fbc,EXCLUDED.meta_fbc) ELSE NULL END,
                    meta_event_source_url=CASE WHEN whatsapp_lead_attempts.meta_revoked_at IS NULL
                        THEN COALESCE(whatsapp_lead_attempts.meta_event_source_url,EXCLUDED.meta_event_source_url) ELSE NULL END,
                    meta_consent_at=CASE WHEN whatsapp_lead_attempts.meta_revoked_at IS NULL
                        THEN COALESCE(EXCLUDED.meta_consent_at,whatsapp_lead_attempts.meta_consent_at) ELSE NULL END,
                    evidence='CLICK', updated_at=CURRENT_TIMESTAMP
                WHERE whatsapp_lead_attempts.decision='PENDING'
                """, session, id, session, session==null?null:bounded(grade,80),
                session==null?null:bounded(schoolType,120), session==null?null:bounded(subject,120),
                session==null?null:bounded(goal,500), session==null?null:bounded(priority,500),
                consented,consented?TrialLeadController.metaIdentifier(bounded(fbp,500),false):null,
                consented?TrialLeadController.metaIdentifier(bounded(fbc,500),true):null,
                sourceUrl,consented);
    }

    private void revoke(String session) {
        // A tombstone prevents a delayed/retried click from restoring revoked consent.
        jdbc.update("""
                INSERT INTO whatsapp_lead_attempts(id,session_id,evidence,meta_revoked_at)
                VALUES (md5('whatsapp:' || CAST(? AS VARCHAR))::uuid,?,'CLICK',CURRENT_TIMESTAMP)
                ON CONFLICT (id) DO UPDATE SET meta_marketing_consent=FALSE,meta_fbp=NULL,
                    meta_fbc=NULL,meta_event_source_url=NULL,meta_consent_at=NULL,
                    meta_revoked_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP
                """,session,session);
        jdbc.update("""
                UPDATE trial_leads l SET meta_marketing_consent=FALSE,meta_fbp=NULL,meta_fbc=NULL,
                    meta_event_source_url=NULL,updated_at=CURRENT_TIMESTAMP
                FROM whatsapp_lead_attempts a
                WHERE a.session_id=? AND a.lead_id=l.id AND l.client_id=a.session_id
                    AND l.contact_channel='WHATSAPP'
                """,session);
    }

    private static boolean validSession(String session) {
        if (session==null) return false;
        try { return UUID.fromString(session).toString().equalsIgnoreCase(session); }
        catch (IllegalArgumentException ex) { return false; }
    }

    static String whatsappSourceUrl(String raw) {
        String safe=TrialLeadController.eventSourceUrl(raw);
        if (safe==null) return null;
        URI uri=URI.create(safe);
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getPort()!=-1) return null;
        return ("mindcrafti.de".equalsIgnoreCase(uri.getHost()) ||
                "www.mindcrafti.de".equalsIgnoreCase(uri.getHost())) ? safe : null;
    }

    private MetaAttempt consentedAttribution(Attempt attempt) {
        if (attempt==null || !"CLICK".equals(attempt.evidence()) || !validSession(attempt.sessionId())) return null;
        // The confirmation transaction already holds the attempt row lock.
        var matches=jdbc.query("""
                SELECT meta_fbp,meta_fbc,meta_event_source_url
                FROM whatsapp_lead_attempts
                WHERE id=? AND meta_marketing_consent AND meta_revoked_at IS NULL
                    AND meta_consent_at > CURRENT_TIMESTAMP - INTERVAL '7 days'
                    AND meta_consent_at <= CURRENT_TIMESTAMP
                """,(rs,n)->new MetaAttempt(rs.getString("meta_fbp"),rs.getString("meta_fbc"),
                rs.getString("meta_event_source_url")),attempt.id());
        if (matches.isEmpty() || whatsappSourceUrl(matches.get(0).sourceUrl())==null) return null;
        return matches.get(0);
    }

    private record MetaAttempt(String fbp,String fbc,String sourceUrl) {}

    private static final String ATTEMPTS = """
            SELECT a.id,a.session_id,a.evidence,a.decision,a.lead_id,a.created_at,
                   COALESCE(a.grade,v.grade) grade,COALESCE(a.school_type,v.school_type) school_type,
                   COALESCE(a.subject,v.subject) subject,COALESCE(a.goal,v.goal) goal,
                   COALESCE(a.priority,v.priority) priority,
                   COALESCE(NULLIF(v.source,''),NULLIF(v.referrer,'')) source
            FROM whatsapp_lead_attempts a LEFT JOIN site_visits v ON v.session_id=a.session_id
            """;

    @GetMapping("/admin/trial-leads/whatsapp-attempts")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Attempt> listAttempts() {
        return jdbc.query(ATTEMPTS+"""
                WHERE a.decision<>'CONFIRMED'
                  AND NOT EXISTS (SELECT 1 FROM trial_leads l WHERE l.client_id=a.session_id)
                ORDER BY CASE WHEN a.decision='PENDING' THEN 0 ELSE 1 END,a.created_at DESC
                LIMIT 200
                """, WhatsappLeadController::readAttempt);
    }

    @PostMapping("/admin/trial-leads/whatsapp-attempts/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void reject(@PathVariable UUID id) {
        int changed=jdbc.update("""
                UPDATE whatsapp_lead_attempts SET decision='NO_MESSAGE',updated_at=CURRENT_TIMESTAMP
                WHERE id=? AND decision<>'CONFIRMED'
                """, id);
        if(changed==0) throw new ResponseStatusException(HttpStatus.CONFLICT,"Attempt not found or already confirmed");
    }

    // Also accepts an inbound chat without a recorded click. Admin provides the real phone.
    // Only stored visitor consent can authorize Meta; never use the admin's browser.
    @PostMapping("/admin/trial-leads/whatsapp-confirm")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public Map<String,Object> confirm(@Valid @RequestBody ConfirmRequest request) {
        String phone=normalizePhone(request.phone());
        Attempt attempt=null;
        if(request.attemptId()!=null) {
            var attempts=jdbc.query(ATTEMPTS+" WHERE a.id=? FOR UPDATE OF a",
                    WhatsappLeadController::readAttempt,request.attemptId());
            if(attempts.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Attempt not found");
            attempt=attempts.get(0);
            if("CONFIRMED".equals(attempt.decision()) && attempt.leadId()==null)
                throw new ResponseStatusException(HttpStatus.CONFLICT,"Confirmed lead was deleted");
            if(attempt.leadId()!=null) {
                var old=findById(attempt.leadId());
                if(old==null || !phone.equals(old.phone()))
                    throw new ResponseStatusException(HttpStatus.CONFLICT,"Attempt already belongs to another lead");
                return result(old.id(),false,old.status());
            }
        }
        String requestedSession=bounded(request.sessionId(),80);
        String session=attempt==null?requestedSession:attempt.sessionId();
        if(attempt!=null && requestedSession!=null && !requestedSession.equals(session))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Session does not match attempt");
        Visit visit=null;
        if(session!=null) {
            var visits=jdbc.query("""
                    SELECT grade,school_type,subject,goal,priority,COALESCE(NULLIF(source,''),NULLIF(referrer,'')) source
                    FROM site_visits WHERE session_id=?
                    """,(rs,n)->new Visit(rs.getString("grade"),rs.getString("school_type"),rs.getString("subject"),
                    rs.getString("goal"),rs.getString("priority"),rs.getString("source")),session);
            if(!visits.isEmpty()) visit=visits.get(0);
            if(attempt==null && visit==null)
                throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Visit not found");
        }
        jdbc.queryForObject("SELECT 1 FROM pg_advisory_xact_lock(hashtext(?))",Integer.class,"whatsapp:"+phone);
        Existing existing=findBySession(session);
        if(existing!=null && !phone.equals(existing.phone()))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Visit already belongs to another phone");
        if(existing==null) {
            var matches=jdbc.query("""
                    SELECT id,phone,status FROM trial_leads
                    WHERE regexp_replace(phone,'[^0-9]','','g')=?
                    ORDER BY created_at DESC LIMIT 1 FOR UPDATE
                    """,WhatsappLeadController::readExisting,phone.substring(1));
            if(!matches.isEmpty()) existing=matches.get(0);
        }
        boolean created=false;
        if(existing==null) {
            Instant time=request.createdAt()!=null?request.createdAt():attempt!=null?attempt.createdAt():Instant.now();
            if(time.isAfter(Instant.now().plusSeconds(300))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Date is in the future");
            UUID id=UUID.randomUUID();
            UUID trackingToken=UUID.randomUUID();
            MetaAttempt attribution=consentedAttribution(attempt);
            boolean consented=attribution!=null;
            String source=first(attempt==null?null:attempt.source(),visit==null?null:visit.source(),
                    bounded(request.source(),500),"WhatsApp (вручную)");
            int changed=jdbc.update("""
                    INSERT INTO trial_leads(id,tracking_token,phone,grade,school_type,subject,goal,priority,
                        source,status,client_id,created_at,contact_channel,meta_marketing_consent,
                        meta_fbp,meta_fbc,meta_event_source_url)
                    VALUES (?,?,?,?,?,?,?,?,?,'CONTACTED',?,?,'WHATSAPP',?,?,?,?)
                    ON CONFLICT DO NOTHING
                    """,id,trackingToken,phone,
                    first(bounded(request.grade(),80),attempt==null?null:attempt.grade(),visit==null?null:visit.grade()),
                    first(bounded(request.schoolType(),120),attempt==null?null:attempt.schoolType(),visit==null?null:visit.schoolType()),
                    first(bounded(request.subject(),120),attempt==null?null:attempt.subject(),visit==null?null:visit.subject()),
                    first(bounded(request.goal(),500),attempt==null?null:attempt.goal(),visit==null?null:visit.goal()),
                    first(bounded(request.priority(),500),attempt==null?null:attempt.priority(),visit==null?null:visit.priority()),
                    source,session,Timestamp.from(time),consented,
                    consented?attribution.fbp():null,consented?attribution.fbc():null,
                    consented?attribution.sourceUrl():null);
            if(changed==1) {
                existing=new Existing(id,phone,"CONTACTED");
                created=true;
                if (consented) metaFunnelService.recordLead(id,trackingToken);
            }
            else {
                existing=findBySession(session);
                if(existing==null || !phone.equals(existing.phone()))
                    throw new ResponseStatusException(HttpStatus.CONFLICT,"A different lead was created concurrently");
            }
        }
        if(attempt!=null) {
            jdbc.update("UPDATE whatsapp_lead_attempts SET decision='CONFIRMED',lead_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
                    existing.id(),attempt.id());
        } else if(session!=null) {
            jdbc.update("""
                    UPDATE whatsapp_lead_attempts SET decision='CONFIRMED',lead_id=?,updated_at=CURRENT_TIMESTAMP
                    WHERE session_id=? AND decision<>'CONFIRMED'
                    """,existing.id(),session);
        }
        return result(existing.id(),created,existing.status());
    }

    private Existing findBySession(String session) {
        if(session==null) return null;
        var rows=jdbc.query("SELECT id,phone,status FROM trial_leads WHERE client_id=? FOR UPDATE",
                WhatsappLeadController::readExisting,session);
        return rows.isEmpty()?null:rows.get(0);
    }
    private Existing findById(UUID id) {
        var rows=jdbc.query("SELECT id,phone,status FROM trial_leads WHERE id=? FOR UPDATE",
                WhatsappLeadController::readExisting,id);
        return rows.isEmpty()?null:rows.get(0);
    }
    private static Existing readExisting(java.sql.ResultSet rs,int n) throws java.sql.SQLException {
        String raw=rs.getString("phone");
        String number=raw==null?"":"+"+raw.replaceAll("[^0-9]","");
        return new Existing(rs.getObject("id",UUID.class),number,rs.getString("status"));
    }
    private static Attempt readAttempt(java.sql.ResultSet rs,int n) throws java.sql.SQLException {
        return new Attempt(rs.getObject("id",UUID.class),rs.getString("session_id"),rs.getString("evidence"),
                rs.getString("decision"),rs.getObject("lead_id",UUID.class),rs.getTimestamp("created_at").toInstant(),
                rs.getString("grade"),rs.getString("school_type"),rs.getString("subject"),rs.getString("goal"),
                rs.getString("priority"),rs.getString("source"));
    }
    static String normalizePhone(String raw) {
        String value=raw==null?"":raw.strip();
        if(!value.matches("\\+[0-9 ()-]{7,30}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Use international phone format starting with +");
        String digits=value.replaceAll("[^0-9]","");
        if(!digits.matches("[1-9][0-9]{6,14}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid international phone");
        return "+"+digits;
    }
    private static String bounded(String raw,int max) {
        if(raw==null || raw.isBlank()) return null;
        String value=raw.strip();
        if(value.length()>max) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Field is too long");
        return value;
    }
    private static String first(String... values) {
        for(String v:values) if(v!=null && !v.isBlank()) return v;
        return null;
    }
    private static Map<String,Object> result(UUID id,boolean created,String status) {
        return Map.of("id",id,"created",created,"status",status);
    }
    private record Visit(String grade,String schoolType,String subject,String goal,String priority,String source) {}
    private record Existing(UUID id,String phone,String status) {}
    public record Attempt(UUID id,String sessionId,String evidence,String decision,UUID leadId,Instant createdAt,
                          String grade,String schoolType,String subject,String goal,String priority,String source) {}
    public record ConfirmRequest(UUID attemptId,@Size(max=80) String sessionId,@NotBlank @Size(max=40) String phone,
                                 @Size(max=80) String grade,@Size(max=120) String schoolType,@Size(max=120) String subject,
                                 @Size(max=500) String goal,@Size(max=500) String priority,@Size(max=500) String source,
                                 Instant createdAt) {}
}
