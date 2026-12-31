package com.mcschool.flashcard.drive;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.drive.dto.DriveItemResponse;
import com.mcschool.flashcard.users.Role;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

/**
 * The school's Drive account sees the folders of every teacher. A teacher may only reach what lies
 * in their own folder; administrators and the school owner may reach everything.
 */
@Component
public class DriveAccessGuard {

    private static final int MAX_DEPTH = 15;
    /** Set while an administrator works for a teacher, for example through a connected assistant. */
    private static final ThreadLocal<Boolean> SCHOOL_WIDE = new ThreadLocal<>();

    private final GoogleDriveService drive;
    private final GoogleDriveStructureService structure;

    public DriveAccessGuard(GoogleDriveService drive, GoogleDriveStructureService structure) {
        this.drive = drive;
        this.structure = structure;
    }

    /** Runs {@code work} with or without the rights of the whole school. */
    public static <T> T as(boolean schoolWide, Supplier<T> work) {
        Boolean before = SCHOOL_WIDE.get();
        SCHOOL_WIDE.set(schoolWide);
        try {
            return work.get();
        } finally {
            if (before == null) SCHOOL_WIDE.remove();
            else SCHOOL_WIDE.set(before);
        }
    }

    public boolean unrestricted(UUID teacherId) {
        return Boolean.TRUE.equals(SCHOOL_WIDE.get()) || FullVersionTeachers.OWNER.equals(teacherId);
    }

    public boolean unrestricted(AuthenticatedUser caller) {
        return caller.role() == Role.ADMIN || unrestricted(caller.id());
    }

    /** The teacher's own folder as the only entry of the drive that holds it; elsewhere nothing. */
    public List<DriveItemResponse> topFolders(UUID teacherId, String driveId) {
        return structure.existingTeacherRoot(teacherId).filter(root -> root.driveId().equals(driveId))
                .map(root -> drive.listFolders(driveId, null).stream().filter(item -> item.id().equals(root.folderId())).toList())
                .orElse(List.of());
    }

    public boolean mayUse(UUID teacherId, String itemId) {
        if (unrestricted(teacherId)) return true;
        if (itemId == null || itemId.isBlank()) return false;
        String root = structure.existingTeacherRoot(teacherId).map(GoogleDriveStructureService.TeacherRoot::folderId).orElse(null);
        if (root == null) return false;
        String current = itemId.trim();
        Set<String> visited = new HashSet<>();
        for (int depth = 0; depth < MAX_DEPTH && visited.add(current); depth++) {
            if (current.equals(root)) return true;
            List<String> parents;
            try {
                parents = drive.getParentIds(current);
            } catch (RuntimeException unreadable) {
                return false;
            }
            if (parents.isEmpty()) return false;
            current = parents.get(0);
        }
        return false;
    }

    /** Answers like for a file that does not exist, so that ids cannot be tried out. */
    public void require(AuthenticatedUser caller, String itemId) {
        if (!unrestricted(caller) && !mayUse(caller.id(), itemId)) {
            throw new ResourceNotFoundException("This Google Drive item is not in your folder");
        }
    }
}
