package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class PostLessonHomeworkPilotAccessTest {
    static final UUID NICK=UUID.fromString("14e3c7c1-1fc8-41bd-858a-6c20efdd957a");
    static final UUID OTHER=UUID.fromString("11111111-1111-4111-8111-111111111111");

    @Test void privatePilotIsClosedForOtherAccounts() {
        var access=new PostLessonHomeworkPilotAccess(NICK.toString());
        assertTrue(access.allowed(NICK));
        assertFalse(access.allowed(OTHER));
        assertDoesNotThrow(()->access.require(new AuthenticatedUser(NICK,null,Role.TEACHER)));
        assertThrows(ResponseStatusException.class,
                ()->access.require(new AuthenticatedUser(OTHER,null,Role.TEACHER)));
        assertThrows(ResponseStatusException.class,()->access.require(OTHER));
    }

    @Test void ownersPilotCoversTheTeachersWithTheFullVersion() {
        UUID matvei=com.mcschool.flashcard.common.FullVersionTeachers.MATVEI;
        assertTrue(new PostLessonHomeworkPilotAccess(NICK.toString()).allowed(matvei));
        assertEquals(NICK+","+matvei+","+com.mcschool.flashcard.common.FullVersionTeachers.EMILI+","+com.mcschool.flashcard.common.FullVersionTeachers.JEYLA,
                new PostLessonHomeworkPilotAccess(NICK.toString()).teacherIds());
        assertFalse(new PostLessonHomeworkPilotAccess(OTHER.toString()).allowed(matvei));
        assertEquals(OTHER.toString(),new PostLessonHomeworkPilotAccess(OTHER.toString()).teacherIds());
        assertFalse(new PostLessonHomeworkPilotAccess("").allowed(matvei));
    }

    @Test void allTeachersRolloutAllowsOnlyTeacherRoles() {
        var access = new PostLessonHomeworkPilotAccess("ALL");
        assertTrue(access.allTeachersEnabled());
        assertTrue(access.enabled());
        assertNull(access.teacherId());
        assertTrue(access.allowed(NICK));
        assertTrue(access.allowed(OTHER));
        assertDoesNotThrow(() -> access.require(new AuthenticatedUser(OTHER, null, Role.TEACHER)));
        assertThrows(ResponseStatusException.class,
                () -> access.require(new AuthenticatedUser(OTHER, null, Role.STUDENT)));
        assertThrows(ResponseStatusException.class,
                () -> access.require(new AuthenticatedUser(OTHER, null, Role.PARENT)));
    }

    @Test void missingOrMalformedConfigFailsClosed() {
        var empty=new PostLessonHomeworkPilotAccess("");
        var malformed=new PostLessonHomeworkPilotAccess("not-a-uuid");
        assertNull(empty.teacherId());
        assertFalse(empty.allowed(NICK));
        assertFalse(malformed.allowed(NICK));
        assertThrows(ResponseStatusException.class,()->empty.require(NICK));
        assertThrows(ResponseStatusException.class,()->malformed.require(NICK));
    }
}
