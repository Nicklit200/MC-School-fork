package com.mcschool.flashcard.notifications;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class PushEndpointsTest {
    @Test
    void onlyKnownPushServicesAreEverCalled() {
        for (String real : List.of("https://fcm.googleapis.com/fcm/send/abc", "https://web.push.apple.com/QK", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://db5p.notify.windows.com/w/?token=x"))
            assertThat(PushEndpoints.known(real)).as(real).isTrue();
        for (String bad : List.of("http://fcm.googleapis.com/x", "https://localhost:8080/x", "http://169.254.169.254/latest", "https://fcm.googleapis.com.evil.test/x",
                "https://fcm.googleapis.com@evil.test/x", "https://user@fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "https://evilpush.apple.com/", "file:///etc/passwd", "nonsense"))
            assertThat(PushEndpoints.known(bad)).as(bad).isFalse();
    }
}
