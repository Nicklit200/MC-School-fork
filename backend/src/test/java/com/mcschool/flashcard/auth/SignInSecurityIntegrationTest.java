package com.mcschool.flashcard.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.mcschool.flashcard.AbstractIntegrationTest;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import jakarta.servlet.FilterChain;
import java.sql.Timestamp;
import java.time.Instant;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

/** A new password ends every earlier sign-in, also the ones of connected assistants. */
class SignInSecurityIntegrationTest extends AbstractIntegrationTest {
    @Autowired private UserRepository users;
    @Autowired private PasswordEncoder passwords;
    @Autowired private JwtService tokens;
    @Autowired private JwtAuthenticationFilter filter;
    @Autowired private McpOAuthService assistants;
    @Autowired private JdbcTemplate db;

    @AfterEach
    void signOut() { SecurityContextHolder.clearContext(); }

    private boolean accepted(String token) throws Exception {
        SecurityContextHolder.clearContext();
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/auth/me");
        request.addHeader("Authorization", "Bearer " + token);
        FilterChain chain = (in, out) -> { };
        filter.doFilter(request, new MockHttpServletResponse(), chain);
        return SecurityContextHolder.getContext().getAuthentication() != null;
    }

    @Test
    void aNewPasswordEndsEarlierSignIns() throws Exception {
        User teacher = users.save(User.activeTeacher("Teacher", "signin@test.local", "signin", passwords.encode("old-password")));
        String before = tokens.generateToken(teacher);
        assertThat(accepted(before)).isTrue();
        String client = assistants.registerClient("Assistant", java.util.List.of("https://chatgpt.com/connector_platform_oauth_redirect"), "none").clientId();
        db.update("INSERT INTO mcp_oauth_tokens(token_hash, token_kind, client_id, scope, resource, expires_at, user_id, created_at) "
                + "VALUES (encode(sha256('secret'::bytea), 'hex'), 'access', ?, 'mcp:tools', '', now() + interval '1 hour', ?, now() - interval '1 minute')",
                client, teacher.getId());
        assertThat(assistants.resolveAccessToken("secret")).isPresent();

        User changed = users.findById(teacher.getId()).orElseThrow();
        changed.changePasswordHash(passwords.encode("new-password"));
        users.saveAndFlush(changed);
        // The sign-in from before happened a little earlier than the change.
        db.update("UPDATE users SET credentials_changed_at = ? WHERE id = ?", Timestamp.from(Instant.now().plusSeconds(2)), teacher.getId());
        assertThat(accepted(before)).isFalse();
        assertThat(assistants.resolveAccessToken("secret")).isEmpty();

        db.update("UPDATE users SET credentials_changed_at = ? WHERE id = ?", Timestamp.from(Instant.now().minusSeconds(2)), teacher.getId());
        assertThat(accepted(tokens.generateToken(teacher))).as("a sign-in after the change").isTrue();
    }
}
