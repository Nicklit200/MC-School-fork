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
        new WhatsappLeadController(jdbc).capture(id,null,"7",null,"Math","Improve",null);
        verify(jdbc).update(contains("INSERT INTO whatsapp_lead_attempts"),isNull(),eq(id),isNull(),
                isNull(),isNull(),isNull(),isNull(),isNull());
        verifyNoMoreInteractions(jdbc);
    }
    @Test void administratorOnlyMethodsAreProtected() throws Exception {
        var type=WhatsappLeadController.class;
        assertEquals("hasRole('ADMIN')",type.getMethod("listAttempts").getAnnotation(PreAuthorize.class).value());
        assertEquals("hasRole('ADMIN')",type.getMethod("reject",UUID.class).getAnnotation(PreAuthorize.class).value());
        assertEquals("hasRole('ADMIN')",type.getMethod("confirm",WhatsappLeadController.ConfirmRequest.class).getAnnotation(PreAuthorize.class).value());
    }
}
