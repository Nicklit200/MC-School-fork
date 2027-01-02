package com.mcschool.flashcard.config;

import com.mcschool.flashcard.auth.JwtAuthenticationFilter;
import com.mcschool.flashcard.auth.OnlineClassPilotAuthorizationManager;
import com.mcschool.flashcard.common.ApiErrorResponse;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import tools.jackson.databind.ObjectMapper;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final ObjectMapper objectMapper;
    private final OnlineClassPilotAuthorizationManager onlineClassPilotAuthorizationManager;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter, ObjectMapper objectMapper,
                          OnlineClassPilotAuthorizationManager onlineClassPilotAuthorizationManager) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.objectMapper = objectMapper;
        this.onlineClassPilotAuthorizationManager = onlineClassPilotAuthorizationManager;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> {})
                .headers(headers -> headers
                        .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'none'; frame-ancestors 'none'"))
                        .referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.NO_REFERRER)))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/v1/auth/login", "/api/v1/auth/activate", "/api/v1/auth/register").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/public/trial-leads", "/api/v1/public/site-visits", "/api/v1/public/whatsapp-attempts").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/public/trial-invitations/*").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/public/trial-invitations/*/join").permitAll()
                        // Only these two phone routes bypass account login. Each
                        // validates a bounded hashed QR/session secret itself.
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/public/notebook-cameras/*/claim",
                                "/api/v1/public/notebook-cameras/*/connection").permitAll()
                        // Spoken notes of the owner about his own game. Exactly these routes, and each checks for itself:
                        // the cookie of a phone he has paired, a pairing code that works once, or the developer's key
                        // (only its hash is known here). Everybody else gets a 404.
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/public/sever-notes",
                                "/api/v1/public/sever-notes/pair",
                                "/api/v1/public/sever-notes/me",
                                "/api/v1/public/sever-notes/reader/list",
                                "/api/v1/public/sever-notes/reader/get",
                                "/api/v1/public/sever-notes/reader/done",
                                "/api/v1/public/sever-notes/reader/code",
                                "/api/v1/public/sever-notes/reader/drop",
                                "/api/v1/public/sever-notes/reader/phones/forget").permitAll()
                        .requestMatchers(HttpMethod.PATCH, "/api/v1/public/trial-leads/**", "/api/v1/public/site-visits/**").permitAll()
                        // These two read-only routes validate expiry, file kind, revision and HMAC themselves.
                        .requestMatchers(HttpMethod.GET,
                                "/api/v1/public/homework-files/*/submission.pdf",
                                "/api/v1/public/homework-files/*/worksheet.pdf").permitAll()
                        .requestMatchers(HttpMethod.HEAD,
                                "/api/v1/public/homework-files/*/submission.pdf",
                                "/api/v1/public/homework-files/*/worksheet.pdf").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/public/skill-progress").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/push/config").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/public/product").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/public/story-template/download").permitAll()
                        // Staff-issued capability only; handler verifies HMAC, expiry and current lesson ownership.
                        .requestMatchers(HttpMethod.GET, "/api/v1/public/workbook-drafts/download").permitAll()
                        // The saved games of the survival game (sever/saves). Nobody has an account there: the
                        // code of a save is the secret, in the body or in a cookie of these routes only. They
                        // limit size, number, guesses and writes themselves. Exactly these four, POST only.
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/public/sever-saves/new",
                                "/api/v1/public/sever-saves/put",
                                "/api/v1/public/sever-saves/look",
                                "/api/v1/public/sever-saves/get").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/google-calendar/oauth/callback").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/google-meet/events").permitAll()
                        // LiveKit webhook. Exempt from JWT because the provider
                        // holds no user token — NOT unverified: the handler
                        // validates the Authorization JWT against the API
                        // key/secret and compares a SHA-256 of the raw body
                        // before touching any state. Scoped to this exact path
                        // and POST only; never widened to a wildcard.
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/online-classes/webhooks/livekit").permitAll()
                        // Transcript ingestion by the transcription worker.
                        // Exempt from JWT because the worker acts for no user —
                        // NOT unauthenticated: the handler requires a matching
                        // internal shared secret (constant-time compared) and
                        // rejects everything else with 401.
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/internal/online-classes/*/transcript-segments").permitAll()
                        .requestMatchers(
                                "/.well-known/oauth-protected-resource",
                                "/.well-known/oauth-protected-resource/**",
                                "/.well-known/oauth-authorization-server",
                                "/.well-known/oauth-authorization-server/**",
                                "/.well-known/openid-configuration",
                                "/.well-known/openid-configuration/**",
                                "/api/v1/mcp/.well-known/oauth-authorization-server",
                                "/api/v1/mcp/.well-known/openid-configuration").permitAll()
                        .requestMatchers("/api/v1/integrations/**").permitAll()
                        .requestMatchers("/api/v1/mcp/**").permitAll()
                        // The online classroom API is governed by app.online-classes.enabled and
                        // per-class membership checks in the service. Boards and notebook
                        // cameras also require an active teacher or their active pupil.
                        .requestMatchers("/api/v1/lesson-board/**")
                                .access(onlineClassPilotAuthorizationManager)
                        .requestMatchers("/api/v1/notebook-cameras/**")
                                .access(onlineClassPilotAuthorizationManager)
                        .requestMatchers("/actuator/health/**").permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(handling -> handling
                        .authenticationEntryPoint((request, response, ex) -> writeError(response,
                                HttpServletResponse.SC_UNAUTHORIZED, "UNAUTHORIZED",
                                "Authentication required", request.getRequestURI()))
                        .accessDeniedHandler((request, response, ex) -> writeError(response,
                                HttpServletResponse.SC_FORBIDDEN, "ACCESS_DENIED",
                                "You are not allowed to perform this action", request.getRequestURI())))
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.cors.allowed-origins}") String allowedOrigins,
            @Value("${PUBLIC_BASE_URL:${MINDCRAFTI_PUBLIC_BASE_URL:https://mindcrafti-school-production.up.railway.app}}") String publicBaseUrl,
            @Value("${RAILWAY_PUBLIC_DOMAIN:}") String railwayPublicDomain) {
        CorsConfiguration configuration = new CorsConfiguration();
        String railwayOrigin = normalizeOrigin(railwayPublicDomain);
        List<String> origins = Stream.concat(
                        Arrays.stream(allowedOrigins.split(",")),
                        Stream.of(
                                publicBaseUrl,
                                railwayOrigin,
                                "https://mindcrafti-school-production.up.railway.app",
                                "https://mindcrafti.de",
                                "https://www.mindcrafti.de"))
                .map(String::trim)
                .map(SecurityConfig::stripTrailingSlash)
                .filter(origin -> !origin.isBlank())
                .distinct()
                .toList();
        configuration.setAllowedOrigins(origins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Mindcrafti-Api-Key", "MCP-Protocol-Version", "MCP-Session-Id"));

        // Trial leads are intentionally public. Embedded browsers (notably social-media
        // in-app browsers) may add their own request headers or expose a non-site Origin,
        // which used to make Spring reject the CORS preflight before the POST reached us.
        // Keep this permissive rule scoped to the public lead endpoint only; authenticated
        // API routes continue to use the restricted origin/header configuration above.
        CorsConfiguration publicTrialLeadConfiguration = new CorsConfiguration();
        publicTrialLeadConfiguration.setAllowedOriginPatterns(List.of("*"));
        publicTrialLeadConfiguration.setAllowedMethods(List.of("POST", "PATCH", "OPTIONS"));
        publicTrialLeadConfiguration.setAllowedHeaders(List.of("*"));
        publicTrialLeadConfiguration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/v1/public/trial-leads", publicTrialLeadConfiguration);
        source.registerCorsConfiguration("/api/v1/public/trial-leads/**", publicTrialLeadConfiguration);
        source.registerCorsConfiguration("/api/v1/public/site-visits", publicTrialLeadConfiguration);
        source.registerCorsConfiguration("/api/v1/public/whatsapp-attempts", publicTrialLeadConfiguration);
        source.registerCorsConfiguration("/api/v1/public/site-visits/**", publicTrialLeadConfiguration);
        source.registerCorsConfiguration("/api/**", configuration);
        source.registerCorsConfiguration("/.well-known/**", configuration);

        return request -> {
            if ("/api/v1/mcp/oauth/authorize".equals(request.getRequestURI())
                    && "POST".equalsIgnoreCase(request.getMethod())) {
                return null;
            }
            return source.getCorsConfiguration(request);
        };
    }

    private static String normalizeOrigin(String value) {
        if (value == null || value.isBlank()) return "";
        String result = value.trim();
        if (!result.startsWith("http://") && !result.startsWith("https://")) {
            result = "https://" + result;
        }
        return stripTrailingSlash(result);
    }

    private static String stripTrailingSlash(String value) {
        if (value == null) return "";
        String result = value.trim();
        while (result.endsWith("/")) result = result.substring(0, result.length() - 1);
        return result;
    }

    private void writeError(HttpServletResponse response, int status, String code, String message, String path) throws java.io.IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getWriter(), ApiErrorResponse.of(status, code, message, path));
    }
}
