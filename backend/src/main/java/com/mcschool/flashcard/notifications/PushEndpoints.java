package com.mcschool.flashcard.notifications;

import java.net.URI;
import java.util.List;
import java.util.Locale;

/** Browsers name the address their push service listens on. Only the known services are ever called from this server. */
final class PushEndpoints {
    private static final List<String> HOSTS = List.of("fcm.googleapis.com", "android.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com");
    private static final List<String> DOMAINS = List.of(".push.services.mozilla.com", ".push.apple.com", ".notify.windows.com");

    private PushEndpoints() {}

    static boolean known(String endpoint) {
        try {
            URI uri = URI.create(endpoint);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || uri.getPort() != -1 && uri.getPort() != 443) return false;
            String host = uri.getHost().toLowerCase(Locale.ROOT);
            return HOSTS.contains(host) || DOMAINS.stream().anyMatch(host::endsWith);
        } catch (RuntimeException malformed) {
            return false;
        }
    }
}
