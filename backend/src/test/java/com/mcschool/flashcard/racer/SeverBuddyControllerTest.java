package com.mcschool.flashcard.racer;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.lessons.PostLessonHomeworkContentService;
import com.mcschool.flashcard.racer.SeverBuddyService.*;
import com.mcschool.flashcard.users.Role;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

class SeverBuddyControllerTest {
    private final SeverBuddyService mind = mock(SeverBuddyService.class);
    private final PostLessonHomeworkContentService speech = mock(PostLessonHomeworkContentService.class);
    private final SeverBuddyController api = new SeverBuddyController(mind, speech, "key");
    private final AuthenticatedUser owner = user(FullVersionTeachers.OWNER, Role.TEACHER);
    private final Ask ask = new Ask("привет", "Кай", "calm", 5, 3, "{}", List.of(new Line("me", "эй")));

    private static AuthenticatedUser user(UUID id, Role role) {
        AuthenticatedUser u = mock(AuthenticatedUser.class);
        when(u.id()).thenReturn(id);
        when(u.role()).thenReturn(role);
        return u;
    }
    private static int status(org.junit.jupiter.api.function.Executable call) {
        return assertThrows(ResponseStatusException.class, call).getStatusCode().value();
    }

    @Test void onlyOwnerMayUseIt() {
        for (AuthenticatedUser u : Arrays.asList(null, user(UUID.randomUUID(), Role.TEACHER), user(FullVersionTeachers.OWNER, Role.STUDENT))) {
            assertEquals(404, status(() -> api.has(u)));
            assertEquals(404, status(() -> api.think(u, ask)));
            assertEquals(404, status(() -> api.hear(u, new MockMultipartFile("audio", new byte[9]))));
        }
        verifyNoInteractions(speech);
        verify(mind, never()).think(any());
    }

    @Test void answersAndSaysWhatIsConnected() throws Exception {
        assertEquals(503, status(() -> api.think(owner, ask)));
        when(mind.ready()).thenReturn(true);
        when(speech.transcribe(any())).thenReturn("за мной");
        when(mind.think(ask)).thenReturn(Optional.of(new Answer("Иду.", "follow", "", false)), Optional.empty());
        assertEquals(Map.of("mind", true, "ears", true), api.has(owner));
        assertEquals("follow", api.think(owner, ask).getBody().action());
        assertEquals(204, api.think(owner, ask).getStatusCode().value());
        assertEquals("за мной", api.hear(owner, new MockMultipartFile("audio", new byte[9])).getBody().get("text"));
        assertEquals(400, status(() -> api.hear(owner, new MockMultipartFile("audio", new byte[1_000_001]))));
    }

    @Test void refusesOversizedAndTooManyRequests() {
        when(mind.ready()).thenReturn(true);
        when(mind.think(any())).thenReturn(Optional.empty());
        assertEquals(400, status(() -> api.think(owner, new Ask("a".repeat(301), "Кай", "calm", 5, 3, "{}", null))));
        assertEquals(400, status(() -> api.think(owner, new Ask("a", "Кай", "calm", 11, 3, "{}", null))));
        for (int i = 0; i < SeverBuddyController.PER_MINUTE; i++) api.think(owner, ask);
        assertEquals(429, status(() -> api.think(owner, ask)));
    }

    @Test void promptCarriesEverythingAndRulesLoad() {
        assertFalse(new SeverBuddyService("").ready());
        assertTrue(new SeverBuddyService("test").ready());
        String p = SeverBuddyService.prompt(ask);
        for (String part : List.of("Кай", "calm", "Игрок: эй", "сейчас: привет")) assertTrue(p.contains(part));
    }
}
