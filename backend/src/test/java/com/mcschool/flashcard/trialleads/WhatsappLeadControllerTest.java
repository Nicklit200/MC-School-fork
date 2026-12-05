package com.mcschool.flashcard.trialleads;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.server.ResponseStatusException;

class WhatsappLeadControllerTest {
    @Test void phoneIsNormalizedAndNotInvented() {
        assertEquals("+491234567890", WhatsappLeadController.normalizePhone("+49 123 4567890"));
        assertThrows(ResponseStatusException.class, () -> WhatsappLeadController.normalizePhone("anonymous"));
        assertThrows(ResponseStatusException.class, () -> WhatsappLeadController.normalizePhone("+0000000000"));
    }
    @Test void anonymousClickDoesNotRetainQuestionnaireOrCreateLead() {
        JdbcTemplate jdbc=mock(JdbcTemplate.class);
        UUID id=UUID.randomUUID();
        var meta=mock(MetaFunnelService.class);
        new WhatsappLeadController(jdbc,meta).capture(id,null,"7",null,"Math","Improve",null,
                true,"fb.1.1700000000000.123","fb.1.1700000000000.click","https://mindcrafti.de/ru/trial",false);
        verify(jdbc).update(contains("INSERT INTO whatsapp_lead_attempts"),isNull(),eq(id),isNull(),
                isNull(),isNull(),isNull(),isNull(),isNull(),eq(false),isNull(),isNull(),isNull(),eq(false));
        verifyNoInteractions(meta);
        verifyNoMoreInteractions(jdbc);
    }
    @Test void consentedClickKeepsOnlyValidatedAttributionAndNeverQueuesLead() {
        JdbcTemplate jdbc=mock(JdbcTemplate.class);
        var meta=mock(MetaFunnelService.class);
        UUID id=UUID.randomUUID();
        String session=UUID.randomUUID().toString();
        new WhatsappLeadController(jdbc,meta).capture(id,session,null,null,null,null,null,
                true,"fb.1.1700000000000.123","fb.1.1700000000000.click",
                "https://mindcrafti.de/ru/trial?phone=secret",false);
        verify(jdbc).update(contains("INSERT INTO whatsapp_lead_attempts"),eq(session),eq(id),eq(session),
                isNull(),isNull(),isNull(),isNull(),isNull(),eq(true),
                eq("fb.1.1700000000000.123"),eq("fb.1.1700000000000.click"),eq("https://mindcrafti.de/ru/trial"),eq(true));
        verifyNoInteractions(meta);
    }
    @Test void rejectsExternalAttributionAndStripsQuery() {
        assertNull(WhatsappLeadController.whatsappSourceUrl("https://example.com/trial"));
        assertEquals("https://mindcrafti.de/ru/trial", WhatsappLeadController.whatsappSourceUrl("https://mindcrafti.de/ru/trial?phone=secret"));
    }
    @Test void administratorOnlyMethodsAreProtected() throws Exception {
        var type=WhatsappLeadController.class;
        assertEquals("hasRole('ADMIN')",type.getMethod("listAttempts").getAnnotation(PreAuthorize.class).value());
        assertEquals("hasRole('ADMIN')",type.getMethod("reject",UUID.class).getAnnotation(PreAuthorize.class).value());
        assertEquals("hasRole('ADMIN')",type.getMethod("confirm",WhatsappLeadController.ConfirmRequest.class).getAnnotation(PreAuthorize.class).value());
    }
}
