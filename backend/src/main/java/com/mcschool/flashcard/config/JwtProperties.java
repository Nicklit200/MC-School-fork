package com.mcschool.flashcard.config;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.Locale;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * {@code secret} signs sign-ins and file links. On the hosting platform a value that anybody can
 * read in the source code is never used: a random one takes its place until the next start. The
 * site keeps working and cannot be entered with a forged token, but every restart signs all out.
 */
@ConfigurationProperties(prefix = "app.security.jwt")
public record JwtProperties(String secret, long expirationMinutes) {

    /** The development value from application.properties. */
    public static final String KNOWN_INSECURE_SECRET = "local-dev-only-jwt-secret-change-me-1234567890";

    public JwtProperties {
        secret = effective(secret, System.getenv("RAILWAY_ENVIRONMENT_NAME"));
    }

    public static boolean isInsecure(String secret) {
        return secret != null && (secret.equals(KNOWN_INSECURE_SECRET) || secret.toLowerCase(Locale.ROOT).contains("change-me"));
    }

    static String effective(String secret, String hostedEnvironment) {
        if (hostedEnvironment == null || hostedEnvironment.isBlank() || !isInsecure(secret)) return secret;
        LoggerFactory.getLogger(JwtProperties.class).error("SECURITY: JWT_SECRET is not set. A random key is used until the next "
                + "restart, which signs everybody out. Set a long random JWT_SECRET.");
        byte[] key = new byte[48];
        new SecureRandom().nextBytes(key);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(key);
    }
}
