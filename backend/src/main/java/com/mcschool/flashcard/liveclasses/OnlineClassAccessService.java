package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.groups.StudentGroupMemberRepository;
import com.mcschool.flashcard.lessons.LessonParticipantsService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.util.UUID;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The single authorization choke point for online classes.
 *
 * <p>Membership is always derived from database ownership/binding — never from a
 * client-supplied role, room name or class id. Callers that need "can this user
 * touch this class" must come through here rather than re-implementing checks.
 *
 * <p>Unauthorized access is reported as {@link ResourceNotFoundException} so an
 * outsider cannot distinguish "exists but forbidden" from "does not exist".
 */
@Service
public class OnlineClassAccessService {
    @PersistenceContext
    private EntityManager entityManager;

    private final OnlineClassRepository classRepository;
    private final StudentGroupMemberRepository groupMemberRepository;
    private final UserRepository userRepository;
    private final OnlineClassParticipantRepository participantRepository;

    @org.springframework.beans.factory.annotation.Autowired
    private LessonParticipantsService lessonParticipants;

    public OnlineClassAccessService(OnlineClassRepository classRepository,
                                    StudentGroupMemberRepository groupMemberRepository,
                                    UserRepository userRepository,
                                    OnlineClassParticipantRepository participantRepository) {
        this.classRepository = classRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.userRepository = userRepository;
        this.participantRepository = participantRepository;
    }

    /** The class if the caller is its owning teacher, otherwise not-found. */
    @Transactional(readOnly = true)
    public OnlineClass requireHost(AuthenticatedUser caller, UUID classId) {
        OnlineClass onlineClass = require(classId);
        if (!isHost(caller, onlineClass) && !(onlineClass.getStatus()==OnlineClassStatus.ENDED
                && caller.role()==Role.TEACHER && !isArchived(caller.id())
                && caller.id().equals(onlineClass.getTeacher().getId()))) {
            throw new ResourceNotFoundException("Online class not found");
        }
        return onlineClass;
    }

    /**
     * The class if the caller may participate: the owning teacher, the directly
     * bound student, or an active member of the bound group.
     */
    @Transactional(readOnly = true)
    public OnlineClass requireParticipant(AuthenticatedUser caller, UUID classId) {
        OnlineClass onlineClass = require(classId);
        if (!canParticipate(caller, onlineClass)) {
            throw new ResourceNotFoundException("Online class not found");
        }
        return onlineClass;
    }

    /**
     * The class if the caller is its teacher, or a student the teacher has let in.
     *
     * <p>Being bound to a class is not the same as being in it: a student who is
     * still in the waiting room, was declined, or was removed must not read the
     * chat or the board, or post to them, just because they hold a valid login.
     * Reported as not-found, like every other refusal here.
     */
    @Transactional(readOnly = true)
    public OnlineClass requireAdmitted(AuthenticatedUser caller, UUID classId) {
        OnlineClass onlineClass = requireParticipant(caller, classId);
        if (isHost(caller, onlineClass)) {
            return onlineClass;
        }
        boolean admitted = participantRepository
                .findByOnlineClassIdAndUserId(classId, caller.id())
                .map(OnlineClassParticipant::isAdmitted)
                .orElse(false);
        if (!admitted) {
            throw new ResourceNotFoundException("Online class not found");
        }
        return onlineClass;
    }

    /** Serialize admission/token issuance with End and idle-room cleanup. */
    @Transactional
    public OnlineClass requireParticipantForUpdate(AuthenticatedUser caller, UUID classId) {
        OnlineClass onlineClass = classRepository.findForUpdate(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Online class not found"));
        if (!canParticipate(caller, onlineClass)) throw new ResourceNotFoundException("Online class not found");
        return onlineClass;
    }

    @Transactional
    public OnlineClass requireHostForUpdate(AuthenticatedUser caller, UUID classId) {
        OnlineClass onlineClass = requireParticipantForUpdate(caller, classId);
        if (!isHost(caller, onlineClass)) throw new ResourceNotFoundException("Online class not found");
        return onlineClass;
    }

    /** Concurrent strokes may share this lock; a PDF/scope change takes the exclusive class lock. */
    @Transactional
    public void lockForAnnotationWrite(OnlineClass onlineClass) {
        // Refresh also observes a concurrent End that committed while this request waited.
        entityManager.refresh(onlineClass, LockModeType.PESSIMISTIC_READ);
    }

    /** Host or participant; used for read-only class detail. */
    @Transactional(readOnly = true)
    public OnlineClass requireViewer(AuthenticatedUser caller, UUID classId) {
        return requireParticipant(caller, classId);
    }

    public boolean isHost(AuthenticatedUser caller, OnlineClass onlineClass) {
        return caller.role() == Role.TEACHER
                && onlineClass.getEffectiveInstructor().getId().equals(caller.id())
                && !isArchived(caller.id());
    }

    /**
     * Parents do not join classes in this release, and admins do not silently
     * join, view recordings or read transcripts — they get metadata only, via a
     * separate audited path.
     */
    public boolean canParticipate(AuthenticatedUser caller, OnlineClass onlineClass) {
        if (isArchived(caller.id())) {
            return false;
        }
        if (isHost(caller, onlineClass)) {
            return true;
        }
        if (caller.role() != Role.STUDENT) {
            return false;
        }
        // Every scheduled occurrence has its own authoritative roster.
        // This also permits a guest on an individual lesson, without joining a group.
        if (lessonParticipants != null && lessonParticipants.hasLesson(
                onlineClass.getTeacher().getId(), onlineClass.getEventId())) {
            return lessonParticipants.includes(onlineClass.getTeacher().getId(),
                    onlineClass.getEventId(), caller.id());
        }
        if (onlineClass.isGroupClass()) {
            return groupMemberRepository.existsByGroupIdAndStudentId(
                    onlineClass.getGroup().getId(), caller.id());
        }
        return onlineClass.getStudent() != null
                && onlineClass.getStudent().getId().equals(caller.id());
    }

    /** Resolves the caller to a persisted, non-archived user. */
    @Transactional(readOnly = true)
    public User requireActiveUser(UUID userId) {
        return userRepository.findById(userId)
                .filter(user -> !user.isArchived())
                .orElseThrow(() -> new ResourceNotFoundException("Account no longer exists"));
    }

    private OnlineClass require(UUID classId) {
        return classRepository.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Online class not found"));
    }

    private boolean isArchived(UUID userId) {
        return userRepository.findById(userId).map(User::isArchived).orElse(true);
    }
}
