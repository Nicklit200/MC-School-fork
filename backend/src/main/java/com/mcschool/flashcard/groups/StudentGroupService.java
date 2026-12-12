package com.mcschool.flashcard.groups;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.cards.Card;
import com.mcschool.flashcard.cards.CardRepository;
import com.mcschool.flashcard.cards.dto.ParsedCard;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.drive.GoogleDriveStructureService;
import com.mcschool.flashcard.groups.dto.AddGroupMembersRequest;
import com.mcschool.flashcard.groups.dto.GroupMemberTransferRequest;
import com.mcschool.flashcard.groups.dto.GroupMemberCandidate;
import com.mcschool.flashcard.groups.dto.CreateGroupCardRequest;
import com.mcschool.flashcard.groups.dto.CreateStudentGroupRequest;
import com.mcschool.flashcard.groups.dto.ImportGroupCardsRequest;
import com.mcschool.flashcard.groups.dto.StudentGroupResponse;
import com.mcschool.flashcard.groups.dto.UpdateGroupTranscriptFolderRequest;
import com.mcschool.flashcard.lessons.GoogleCalendarLessonBindingRepository;
import com.mcschool.flashcard.lessons.LessonHistoryRepository;
import com.mcschool.flashcard.homeworks.Homework;
import com.mcschool.flashcard.homeworks.HomeworkPdfService;
import com.mcschool.flashcard.homeworks.HomeworkRepository;
import com.mcschool.flashcard.notifications.CardPushNotificationService;
import com.mcschool.flashcard.notifications.NotificationService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserResponse;
import com.mcschool.flashcard.users.UserStatus;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class StudentGroupService {

    private final StudentGroupRepository groupRepository;
    private final StudentGroupMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final HomeworkRepository homeworkRepository;
    private final CardRepository cardRepository;
    private final NotificationService notificationService;
    private final CardPushNotificationService cardPushNotificationService;
    private final HomeworkPdfService homeworkPdfService;
    private final GoogleDriveStructureService googleDriveStructureService;
    private final GoogleCalendarLessonBindingRepository calendarBindingRepository;
    private final LessonHistoryRepository lessonHistoryRepository;

    // Kept for unit tests and older construction sites. Spring uses the annotated constructor below.
    public StudentGroupService(StudentGroupRepository groupRepository,
                               StudentGroupMemberRepository memberRepository,
                               UserRepository userRepository,
                               HomeworkRepository homeworkRepository,
                               CardRepository cardRepository,
                               NotificationService notificationService,
                               CardPushNotificationService cardPushNotificationService,
                               HomeworkPdfService homeworkPdfService) {
        this(groupRepository, memberRepository, userRepository, homeworkRepository, cardRepository,
                notificationService, cardPushNotificationService, homeworkPdfService, null, null, null);
    }

    public StudentGroupService(StudentGroupRepository groupRepository,
                               StudentGroupMemberRepository memberRepository,
                               UserRepository userRepository,
                               HomeworkRepository homeworkRepository,
                               CardRepository cardRepository,
                               NotificationService notificationService,
                               CardPushNotificationService cardPushNotificationService,
                               HomeworkPdfService homeworkPdfService,
                               GoogleDriveStructureService googleDriveStructureService) {
        this(groupRepository, memberRepository, userRepository, homeworkRepository, cardRepository,
                notificationService, cardPushNotificationService, homeworkPdfService, googleDriveStructureService,
                null, null);
    }

    @Autowired
    public StudentGroupService(StudentGroupRepository groupRepository,
                               StudentGroupMemberRepository memberRepository,
                               UserRepository userRepository,
                               HomeworkRepository homeworkRepository,
                               CardRepository cardRepository,
                               NotificationService notificationService,
                               CardPushNotificationService cardPushNotificationService,
                               HomeworkPdfService homeworkPdfService,
                               GoogleDriveStructureService googleDriveStructureService,
                               GoogleCalendarLessonBindingRepository calendarBindingRepository,
                               LessonHistoryRepository lessonHistoryRepository) {
        this.groupRepository = groupRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.homeworkRepository = homeworkRepository;
        this.cardRepository = cardRepository;
        this.notificationService = notificationService;
        this.cardPushNotificationService = cardPushNotificationService;
        this.homeworkPdfService = homeworkPdfService;
        this.googleDriveStructureService = googleDriveStructureService;
        this.calendarBindingRepository = calendarBindingRepository;
        this.lessonHistoryRepository = lessonHistoryRepository;
    }

    @Transactional
    public StudentGroupResponse create(AuthenticatedUser teacher, CreateStudentGroupRequest request) {
        User teacherEntity = userRepository.findById(teacher.id())
                .orElseThrow(() -> new ResourceNotFoundException("Teacher account no longer exists"));
        StudentGroup group = groupRepository.save(StudentGroup.create(teacherEntity, request.name()));
        if (googleDriveStructureService != null) {
            googleDriveStructureService.provisionGroup(teacherEntity, group);
        }

        request.studentIds().stream()
                .distinct().sorted()
                .forEach(studentId -> addStudentById(group, teacherEntity, studentId));
        return response(group);
    }

    @Transactional
    public StudentGroupResponse addMembers(AuthenticatedUser teacher, UUID groupId, AddGroupMembersRequest request) {
        StudentGroup group = requireOwnedGroup(teacher.id(), groupId);
        User teacherEntity = group.getTeacher();
        request.studentIds().stream()
                .distinct().sorted()
                .forEach(studentId -> addStudentById(group, teacherEntity, studentId));
        return response(group);
    }

    @Transactional(readOnly = true)
    public List<GroupMemberCandidate> memberCandidates(AuthenticatedUser teacher, UUID groupId) {
        requireOwnedGroup(teacher.id(), groupId);
        Set<UUID> current = memberRepository.findAllByGroupIdOrderByCreatedAtAsc(groupId).stream()
                .map(member -> member.getStudent().getId()).collect(Collectors.toSet());
        Map<UUID, List<GroupMemberCandidate.GroupRef>> memberships = new LinkedHashMap<>();
        for (StudentGroup group : groupRepository.findAllByTeacherIdAndArchivedAtIsNullOrderByNameAsc(teacher.id())) {
            if (groupId.equals(group.getId())) continue;
            for (StudentGroupMember member : memberRepository.findAllByGroupIdOrderByCreatedAtAsc(group.getId())) {
                memberships.computeIfAbsent(member.getStudent().getId(), ignored -> new ArrayList<>())
                        .add(new GroupMemberCandidate.GroupRef(group.getId(), group.getName()));
            }
        }
        return userRepository.findAllByTeacherIdAndRoleAndArchivedFalseOrderByFullNameAsc(teacher.id(), Role.STUDENT)
                .stream().filter(student -> student.getStatus() == UserStatus.ACTIVE)
                .filter(student -> !current.contains(student.getId()))
                .map(student -> new GroupMemberCandidate(student.getId(), student.getFullName(), student.getUsername(),
                        List.copyOf(memberships.getOrDefault(student.getId(), List.of()))))
                .toList();
    }

    /**
     * All selected pupils move in one transaction. The exact source group ids
     * shown in the confirmation must still match; a stale selection never
     * removes an unexpected membership. No student, homework or lesson is deleted.
     */
    @Transactional
    public StudentGroupResponse moveMembers(AuthenticatedUser teacher, UUID groupId, GroupMemberTransferRequest request) {
        StudentGroup target = requireOwnedGroup(teacher.id(), groupId);
        Map<UUID, GroupMemberTransferRequest.Selection> selections = new LinkedHashMap<>();
        for (var selection : request.students()) {
            if (selections.putIfAbsent(selection.studentId(), selection) != null)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate student selection");
        }
        Map<UUID, User> pupils = new LinkedHashMap<>();
        Map<UUID, List<StudentGroupMember>> removals = new LinkedHashMap<>();
        // Acquire pupil locks in stable order, shared with the existing add path.
        for (UUID id : selections.keySet().stream().sorted().toList()) {
            User student = requireMembershipStudent(teacher.id(), id);
            if (student.getStatus() != UserStatus.ACTIVE)
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Student is not active");
            List<StudentGroupMember> memberships = memberRepository.findAllByStudentIdOrderByCreatedAtAsc(id).stream()
                    .filter(member -> member.getGroup().getArchivedAt() == null)
                    .filter(member -> teacher.id().equals(member.getGroup().getTeacher().getId()))
                    .toList();
            if (memberships.stream().anyMatch(member -> groupId.equals(member.getGroup().getId())))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Student is already in this group; refresh the list");
            Set<UUID> actual = memberships.stream().map(member -> member.getGroup().getId()).collect(Collectors.toSet());
            Set<UUID> expected = new HashSet<>(selections.get(id).sourceGroupIds());
            if (!actual.equals(expected))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Student group membership changed; refresh the list and confirm again");
            pupils.put(id, student);
            removals.put(id, memberships);
        }

        // Old imported lessons without a stored roster used the membership's
        // join date as a historical fallback. Materialize that same roster
        // before removing the old membership so prior history remains visible.
        Set<UUID> sourceGroups = removals.values().stream().flatMap(List::stream)
                .map(member -> member.getGroup().getId()).collect(Collectors.toSet());
        Instant now = Instant.now();
        for (UUID sourceId : sourceGroups.stream().sorted().toList()) {
            preserveStartedLessonHistory(sourceId, now);
        }
        for (var entry : pupils.entrySet()) {
            memberRepository.deleteAll(removals.get(entry.getKey()));
            memberRepository.save(StudentGroupMember.create(target, entry.getValue()));
            if (googleDriveStructureService != null) {
                googleDriveStructureService.provisionGroupMember(target.getTeacher(), target, entry.getValue());
            }
        }
        return response(target);
    }

    private void preserveStartedLessonHistory(UUID groupId, Instant now) {
        List<StudentGroupMember> priorMembers = memberRepository.findAllByGroupIdOrderByCreatedAtAsc(groupId);
        var candidates = lessonHistoryRepository.findAllByGroupIdAndDeletedAtIsNullOrderByStartsAtDesc(groupId);
        for (var candidate : candidates.stream()
                .filter(entry -> !entry.getStartsAt().isAfter(now))
                .filter(entry -> !entry.isParticipantsManuallyEdited())
                .filter(entry -> entry.getParticipantStudentIds() == null || entry.getParticipantStudentIds().isBlank())
                .sorted(Comparator.comparing(entry -> entry.getTeacher().getId().toString() + ":" + entry.getEventId()))
                .toList()) {
            var entry = lessonHistoryRepository.findLockedByTeacherIdAndEventId(
                    candidate.getTeacher().getId(), candidate.getEventId()).orElse(null);
            if (entry == null || entry.getDeletedAt() != null || !groupId.equals(entry.getGroupId())
                    || entry.getStartsAt().isAfter(now) || entry.isParticipantsManuallyEdited()
                    || (entry.getParticipantStudentIds() != null && !entry.getParticipantStudentIds().isBlank())) continue;
            var ids = priorMembers.stream()
                    .filter(member -> member.getCreatedAt() != null && !member.getCreatedAt().isAfter(entry.getStartsAt()))
                    .map(member -> member.getStudent().getId()).distinct().toList();
            entry.replaceParticipants(ids);
        }
    }

    @Transactional(readOnly = true)
    public List<StudentGroupResponse> list(AuthenticatedUser teacher) {
        return groupRepository.findAllByTeacherIdAndArchivedAtIsNullOrderByNameAsc(teacher.id()).stream()
                .map(this::response)
                .toList();
    }

    @Transactional(readOnly = true)
    public StudentGroupResponse get(AuthenticatedUser teacher, UUID groupId) {
        return response(requireOwnedGroup(teacher.id(), groupId));
    }

    /** Hide one teacher-owned group. Student profiles, homework, cards, and lesson history stay intact. */
    @Transactional
    public void remove(AuthenticatedUser teacher, UUID groupId) {
        StudentGroup group = requireOwnedGroup(teacher.id(), groupId);
        if (lessonHistoryRepository.existsByGroupIdAndDeletedAtIsNullAndEndsAtAfter(groupId, Instant.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Group has ongoing or future lessons. Reassign or cancel them before removing the group.");
        }
        // Recurring Calendar bindings should not reactivate the deleted group.
        calendarBindingRepository.deleteAll(calendarBindingRepository.findAllByGroupId(groupId));
        // Cards and PDF homework are per student and are not deleted with membership.
        memberRepository.deleteAllByGroupId(groupId);
        group.archive(Instant.now());
    }

    @Transactional
    public StudentGroupResponse updateTranscriptFolder(AuthenticatedUser teacher,
                                                       UUID groupId,
                                                       UpdateGroupTranscriptFolderRequest request) {
        StudentGroup group = requireOwnedGroup(teacher.id(), groupId);
        group.updateTranscriptFolder(request.folderId());
        return response(group);
    }

    @Transactional
    public int createCardForGroup(AuthenticatedUser teacher, UUID groupId, CreateGroupCardRequest request) {
        StudentGroup group = requireOwnedGroup(teacher.id(), groupId);
        List<StudentGroupMember> members = memberRepository.findAllByGroupIdOrderByStudentFullNameAsc(groupId);
        for (StudentGroupMember member : members) {
            Homework homework = homeworkForCards(member.getStudent(), request.startDate());
            cardRepository.save(Card.create(homework, group.getTeacher(), request.question(), request.correctAnswer()));
            cardPushNotificationService.notifyCardsAssigned(
                    member.getStudent().getId(), homework.getId(), request.startDate());
        }
        return members.size();
    }

    @Transactional
    public int importCardsForGroup(AuthenticatedUser teacher, UUID groupId, ImportGroupCardsRequest request) {
        StudentGroup group = requireOwnedGroup(teacher.id(), groupId);
        List<StudentGroupMember> members = memberRepository.findAllByGroupIdOrderByStudentFullNameAsc(groupId);
        for (StudentGroupMember member : members) {
            Homework homework = homeworkForCards(member.getStudent(), request.startDate());
            for (ParsedCard parsed : request.cards()) {
                cardRepository.save(Card.createImported(homework, group.getTeacher(), parsed.question(), parsed.correctAnswer(),
                        parsed.wrongAnswer1(), parsed.wrongAnswer2(), parsed.wrongAnswer3()));
            }
            if (!request.cards().isEmpty()) {
                cardPushNotificationService.notifyCardsAssigned(
                        member.getStudent().getId(), homework.getId(), request.startDate());
            }
        }
        return members.size() * request.cards().size();
    }

    @Transactional
    public int createPdfHomeworkForGroup(AuthenticatedUser teacher,
                                         UUID groupId,
                                         LocalDate startDate,
                                         MultipartFile file) {
        requireOwnedGroup(teacher.id(), groupId);
        List<StudentGroupMember> members = memberRepository.findAllByGroupIdOrderByStudentFullNameAsc(groupId);
        for (StudentGroupMember member : members) {
            homeworkPdfService.createWorksheetHomework(
                    teacher,
                    member.getStudent().getId(),
                    startDate,
                    file);
        }
        return members.size();
    }

    private User requireMembershipStudent(UUID teacherId, UUID studentId) {
        return userRepository.findForGroupMembershipUpdate(studentId)
                .filter(user -> user.getRole() == Role.STUDENT)
                .filter(user -> !user.isArchived() && !user.isTrialGuest())
                .filter(user -> user.getTeacher() != null && user.getTeacher().getId().equals(teacherId))
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
    }

    private void addStudentById(StudentGroup group, User teacher, UUID studentId) {
        User student = requireMembershipStudent(teacher.getId(), studentId);
        if (!memberRepository.existsByGroupIdAndStudentId(group.getId(), student.getId())) {
            memberRepository.save(StudentGroupMember.create(group, student));
        }
        if (googleDriveStructureService != null) {
            googleDriveStructureService.provisionGroupMember(teacher, group, student);
        }
    }

    private Homework homeworkForCards(User student, java.time.LocalDate startDate) {
        return homeworkRepository.findFirstByStudentIdAndStartDateAndWorksheetPdfIsNullOrderByCreatedAtAsc(
                        student.getId(), startDate)
                .orElseGet(() -> homeworkRepository.save(Homework.create(student, startDate)));
    }

    private StudentGroup requireOwnedGroup(UUID teacherId, UUID groupId) {
        return groupRepository.findByIdAndTeacherIdAndArchivedAtIsNull(groupId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found"));
    }

    private StudentGroupResponse response(StudentGroup group) {
        List<UserResponse> students = memberRepository.findAllByGroupIdOrderByStudentFullNameAsc(group.getId()).stream()
                .map(StudentGroupMember::getStudent)
                .map(UserResponse::from)
                .toList();
        return StudentGroupResponse.from(group, students);
    }
}
