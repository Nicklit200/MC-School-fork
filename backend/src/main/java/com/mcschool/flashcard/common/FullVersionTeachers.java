package com.mcschool.flashcard.common;

import java.util.List;
import java.util.UUID;

/**
 * Teachers who get the school owner's complete version of the site.
 *
 * <p>This only says which features exist for an account. Whose lessons, pupils and
 * workbooks a teacher may open is still decided by the ownership checks. The
 * frontend keeps the same list in {@code boardPreview.ts}.
 */
public final class FullVersionTeachers {
    public static final UUID OWNER = UUID.fromString("14e3c7c1-1fc8-41bd-858a-6c20efdd957a");
    public static final UUID MATVEI = UUID.fromString("9c263c24-fbfe-44bf-bb22-950609070b5e");
    /** The owner first: background work serves that account before the others. */
    public static final List<UUID> ALL = List.of(OWNER, MATVEI);

    private FullVersionTeachers() {}

    public static boolean includes(UUID teacherId) { return teacherId != null && ALL.contains(teacherId); }

    /** A rollout list that names the owner covers everyone with the full version; switching it off still does. */
    public static boolean coveredBy(boolean ownerListed, UUID teacherId) { return ownerListed && includes(teacherId); }
}
