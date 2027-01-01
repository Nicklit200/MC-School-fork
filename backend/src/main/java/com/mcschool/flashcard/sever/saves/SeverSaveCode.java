package com.mcschool.flashcard.sever.saves;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.HexFormat;

/** The code of a saved game: twelve digits made by chance. On the server it only exists as its SHA-256. */
final class SeverSaveCode {

    private static final SecureRandom CHANCE = new SecureRandom();

    private SeverSaveCode() {}

    /** Never with a zero in front: whoever copies it as a number would lose that one. */
    static String make() {
        return Long.toString(CHANCE.nextLong(100_000_000_000L, 1_000_000_000_000L));
    }

    static String hash(String code) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is missing", ex);
        }
    }
}
