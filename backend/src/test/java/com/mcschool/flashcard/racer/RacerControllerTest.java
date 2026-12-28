package com.mcschool.flashcard.racer;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import static com.mcschool.flashcard.racer.RacerController.*;
import static org.junit.jupiter.api.Assertions.*;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

class RacerControllerTest {
    @Test void schoolOwnerOnly() {
        var nick = UUID.fromString("14e3c7c1-1fc8-41bd-858a-6c20efdd957a");
        authorize(new AuthenticatedUser(nick,"",Role.TEACHER));
        assertThrows(ResponseStatusException.class, () -> authorize(new AuthenticatedUser(com.mcschool.flashcard.common.FullVersionTeachers.MATVEI,"",Role.TEACHER)));
        assertThrows(ResponseStatusException.class, () -> authorize(null));
        for (Role r : Role.values()) {
            assertThrows(ResponseStatusException.class, () -> authorize(new AuthenticatedUser(UUID.randomUUID(),"",r)));
            if (r != Role.TEACHER) assertThrows(ResponseStatusException.class, () -> authorize(new AuthenticatedUser(nick,"",r)));
        }
    }

    @Test void raceCanOnlyPayOnce() {
        var p = new Progress();
        p.day = "2026-12-16";
        var start = new Action("start",0,0,"race","",0,0,0,false);
        apply(p,start);
        var finish = new Action("finish",0,0,"",p.race,3000,10,180,true);
        assertThrows(ResponseStatusException.class, () -> apply(p,finish));
        p.now += 75000;
        apply(p,finish);
        assertEquals(180,p.xp);
        assertThrows(ResponseStatusException.class, () -> apply(p,finish));
        apply(p,start);
        apply(p,start);
        assertThrows(ResponseStatusException.class, () -> apply(p,start));
        var bonus = new Action("practiceBonus",0,0,"","",0,0,0,false);
        apply(p,bonus);
        assertThrows(ResponseStatusException.class, () -> apply(p,bonus));
        apply(p,start);
        var mapper = new ObjectMapper();
        assertEquals(4,mapper.readValue(mapper.writeValueAsString(p),Progress.class).used);
    }
}
