package com.mcschool.flashcard.sever.saves;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** The code of a saved game: twelve digits made by chance. On the server it only exists as its SHA-256. */
final class SeverSaveCode {

    private static final SecureRandom CHANCE = new SecureRandom();
    private static final byte[] KEY = new byte[32];
    static { CHANCE.nextBytes(KEY); }

    private SeverSaveCode() {}

    /** Never with a zero in front: whoever copies it as a number would lose that one. */
    static String make() {
        return Long.toString(CHANCE.nextLong(100_000_000_000L, 1_000_000_000_000L));
    }

    static String hash(String code) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("SHA-256 is missing", ex);
        }
    }

    /**
     * What stands in the cookie: the code, and behind it a seal that only this server can have made. Whoever brings both has had the
     * code from here and is not guessing. The key is made anew at every start: then an old seal is none, and the code counts as typed.
     */
    static String sealed(String code) { return code + "." + seal(code); }

    /** The code in a cookie. What is none stays what it is and opens nothing. */
    static String inCookie(String value) {
        int end = value.indexOf('.');
        return end < 0 ? value : value.substring(0, end);
    }

    /** Is this the seal of this code? */
    static boolean isSealed(String code, String value) {
        return value != null && MessageDigest.isEqual(sealed(code).getBytes(StandardCharsets.UTF_8), value.getBytes(StandardCharsets.UTF_8));
    }

    private static String seal(String code) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(KEY, "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(code.getBytes(StandardCharsets.UTF_8)), 0, 16);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("HMAC-SHA-256 is missing", ex);
        }
    }
}
