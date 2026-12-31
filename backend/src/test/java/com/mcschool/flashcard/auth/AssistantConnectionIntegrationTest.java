package com.mcschool.flashcard.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.mcschool.flashcard.AbstractIntegrationTest;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.parents.ParentService;
import com.mcschool.flashcard.parents.TeacherParentService;
import com.mcschool.flashcard.students.StudentService;
import com.mcschool.flashcard.students.dto.LinkParentRequest;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/** Ways a stranger or another teacher could have reached accounts that are not theirs. */
class AssistantConnectionIntegrationTest extends AbstractIntegrationTest {
    @Autowired private McpOAuthService assistants;
    @Autowired private StudentService students;
    @Autowired private TeacherParentService teacherParents;
    @Autowired private ParentService parents;
    @Autowired private UserRepository users;
    @Autowired private JdbcTemplate db;

    @Test
    void anAccountIsNeverHandedToAnUnknownSite() {
        for (String bad : List.of("https://evil.example/cb", "https://chatgpt.com.evil.example/cb", "https://chatgpt.com@evil.example/cb", "http://chatgpt.com/cb"))
            assertThatThrownBy(() -> assistants.registerClient("ChatGPT", List.of(bad), "none")).as(bad).isInstanceOf(IllegalArgumentException.class);
        String ok = "https://claude.ai/api/mcp/auth_callback";
        assertThat(assistants.isRedirectUriAllowed(assistants.registerClient("Claude", List.of(ok), "none").clientId(), ok)).isTrue();
        // Registered before the hosts were limited.
        db.update("INSERT INTO mcp_oauth_clients(client_id, client_name, redirect_uris) VALUES ('old-client', 'x', 'https://evil.example/cb')");
        assertThat(assistants.isRedirectUriAllowed("old-client", "https://evil.example/cb")).isFalse();
    }

    @Test
    void aTeacherCannotTakeOverAnotherTeachersParent() {
        User owner = users.save(User.activeTeacher("Owner", null, "owner-t", "x"));
        User other = users.save(User.activeTeacher("Other", null, "other-t", "x"));
        AuthenticatedUser ownerCaller = new AuthenticatedUser(owner.getId(), null, owner.getRole());
        AuthenticatedUser otherCaller = new AuthenticatedUser(other.getId(), null, other.getRole());
        User child = users.save(User.managedStudent("Child", owner));
        User sibling = users.save(User.managedStudent("Sibling", other));
        LinkParentRequest request = new LinkParentRequest("Mother", "mother@test.local");
        var invited = students.linkParent(ownerCaller, child.getId(), request);
        assertThatThrownBy(() -> students.linkParent(otherCaller, sibling.getId(), request)).isInstanceOf(ConflictException.class);

        User parent = users.findByEmail("mother@test.local").orElseThrow();
        assertThatThrownBy(() -> teacherParents.resetPassword(otherCaller, parent.getId())).isInstanceOf(RuntimeException.class);
        assertThat(teacherParents.resetPassword(ownerCaller, parent.getId()).temporaryPassword()).isNotBlank();
        // Siblings with two teachers, linked by an administrator: neither teacher sets the shared password.
        db.update("UPDATE users SET parent_id = ? WHERE id = ?", parent.getId(), sibling.getId());
        assertThatThrownBy(() -> teacherParents.resetPassword(otherCaller, parent.getId())).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> parents.resetParentPassword(ownerCaller, parent.getId(), "new-password")).isInstanceOf(ConflictException.class);
    }
}
