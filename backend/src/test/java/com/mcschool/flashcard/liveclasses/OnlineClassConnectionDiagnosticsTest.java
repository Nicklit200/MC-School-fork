package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class OnlineClassConnectionDiagnosticsTest {
    final OnlineClassAccessService access = mock(OnlineClassAccessService.class);
    final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    final Instant now = Instant.parse("2026-12-04T17:00:00Z");
    final ConnectionDiagnosticsService service = new ConnectionDiagnosticsService(access, jdbc,
            Clock.fixed(now, ZoneOffset.UTC));
    final UUID classId = UUID.randomUUID();
    final AuthenticatedUser pupil = new AuthenticatedUser(UUID.randomUUID(), "pupil@test.local", Role.STUDENT);

    @Test void classifiesProtocolReasonsWithoutGuessing() {
        assertThat(ConnectionDiagnosticsService.disconnectCategory(0)).isEqualTo("DISCONNECT_UNKNOWN");
        assertThat(ConnectionDiagnosticsService.disconnectCategory(2)).isEqualTo("DISCONNECT_DUPLICATE");
        assertThat(ConnectionDiagnosticsService.disconnectCategory(9)).isEqualTo("DISCONNECT_SIGNAL");
        assertThat(ConnectionDiagnosticsService.disconnectCategory(14)).isEqualTo("DISCONNECT_TIMEOUT");
        assertThat(ConnectionDiagnosticsService.disconnectCategory(15)).isEqualTo("DISCONNECT_MEDIA");
    }

    @Test void browserCannotForgeProviderEvidenceOrSubmitRawErrors() {
        assertThatThrownBy(() -> service.report(pupil,classId,UUID.randomUUID(),"CONN_P_CONNECTED",now))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.report(pupil,classId,UUID.randomUUID(),"token=private",now))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(jdbc);
    }

    @Test void unauthorizedRoomCannotBeReadOrWritten() {
        var denied = new com.mcschool.flashcard.common.ResourceNotFoundException("Unknown class");
        when(access.requireAdmitted(pupil,classId)).thenThrow(denied);
        when(access.requireHost(pupil,classId)).thenThrow(denied);
        assertThatThrownBy(() -> service.report(pupil,classId,UUID.randomUUID(),"QUALITY_LOST",now)).isSameAs(denied);
        assertThatThrownBy(() -> service.timeline(pupil,classId)).isSameAs(denied);
        verifyNoInteractions(jdbc);
    }
}
