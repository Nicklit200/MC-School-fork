package com.mcschool.flashcard.racer;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.product.ProductMode;
import com.mcschool.flashcard.product.ProductProperties;
import com.mcschool.flashcard.users.Role;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.zip.GZIPOutputStream;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class PrivateGameControllerTest {
    private final AuthenticatedUser owner = new AuthenticatedUser(FullVersionTeachers.OWNER, "", Role.TEACHER);
    private final ProductProperties school = new ProductProperties(ProductMode.SCHOOL);

    @Test void onlyTheSchoolOwnerCanLoadTheBundle() throws IOException {
        byte[] source = "{\"title\":\"Тест\"}".getBytes(StandardCharsets.UTF_8);
        var out = new ByteArrayOutputStream();
        try (var gzip = new GZIPOutputStream(out)) { gzip.write(source); }
        var encoded = Base64.getEncoder().encodeToString(out.toByteArray());
        var controller = new PrivateGameController(school, encoded);
        var response = controller.game(owner);
        assertArrayEquals(source, response.getBody());
        assertEquals("no-store", response.getHeaders().getCacheControl());
        assertHidden(controller, null);
        assertHidden(controller, new AuthenticatedUser(FullVersionTeachers.MATVEI, "", Role.TEACHER));
        for (Role role : Role.values()) {
            if (role != Role.TEACHER) assertHidden(controller, new AuthenticatedUser(owner.id(), "", role));
        }
        assertHidden(new PrivateGameController(new ProductProperties(ProductMode.STUNDO), encoded), owner);
        assertHidden(new PrivateGameController(school, ""), owner);
    }

    private void assertHidden(PrivateGameController controller, AuthenticatedUser user) {
        assertEquals(404, assertThrows(ResponseStatusException.class, () -> controller.game(user)).getStatusCode().value());
    }
}
