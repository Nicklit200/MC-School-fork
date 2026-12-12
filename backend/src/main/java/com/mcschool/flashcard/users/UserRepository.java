package com.mcschool.flashcard.users;

import jakarta.persistence.LockModeType;
import java.util.List;
import org.springframework.data.jpa.repository.Lock;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> findForGroupMembershipUpdate(@Param("id") UUID id);

    Optional<User> findByEmail(String email);

    Optional<User> findByUsernameIgnoreCase(String username);

    Optional<User> findByInvitationToken(String invitationToken);

    Optional<User> findByGoogleCalendarOauthState(String googleCalendarOauthState);

    boolean existsByEmail(String email);

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByRole(Role role);

    boolean existsByIdAndRoleAndStatusAndArchivedFalse(UUID id, Role role, UserStatus status);

    /** Scalar predicate stays current even when the User is already managed by a waiting transaction. */
    boolean existsByIdAndTeacherIdAndRoleAndStatusAndArchivedFalse(
            UUID id, UUID teacherId, Role role, UserStatus status);

    // Check both accounts in the database without dereferencing a detached teacher proxy.
    @Query("""
            select count(s) > 0 from User s join s.teacher t
            where s.id = :studentId
              and s.role = com.mcschool.flashcard.users.Role.STUDENT
              and s.status = com.mcschool.flashcard.users.UserStatus.ACTIVE
              and s.archived = false
              and t.role = com.mcschool.flashcard.users.Role.TEACHER
              and t.status = com.mcschool.flashcard.users.UserStatus.ACTIVE
              and t.archived = false
            """)
    boolean existsActiveStudentWithActiveTeacher(@Param("studentId") UUID studentId);

    // Trial guests are short-lived visitors stored as STUDENT rows. They are never school pupils,
    // so every account listing below leaves them out. Trial flows load a guest by id instead.
    @Query("""
            select u from User u
            where u.role = :role and u.trialGuest = false
            order by u.fullName asc
            """)
    List<User> findAllByRoleOrderByFullNameAsc(@Param("role") Role role);

    // Admin rows are mapped after this repository's session closes (open-in-view is off).
    // Fetch the optional teacher with the account so reading its name stays safe.
    @Query("""
            select u from User u left join fetch u.teacher
            where u.role = :role and u.archived = false and u.trialGuest = false
            order by u.fullName asc
            """)
    List<User> findAdminAccountsByRole(@Param("role") Role role);

    @Query("""
            select u from User u
            where u.role = :role and u.status = :status and u.archived = false and u.trialGuest = false
            order by u.fullName asc
            """)
    List<User> findAllByRoleAndStatusAndArchivedFalseOrderByFullNameAsc(
            @Param("role") Role role, @Param("status") UserStatus status);

    @Query("""
            select u from User u
            where u.teacher.id = :teacherId and u.archived = false and u.trialGuest = false
            order by u.fullName asc
            """)
    List<User> findAllByTeacherIdAndArchivedFalseOrderByFullNameAsc(@Param("teacherId") UUID teacherId);

    @Query("""
            select u from User u
            where u.teacher.id = :teacherId and u.role = :role and u.archived = false and u.trialGuest = false
            order by u.fullName asc
            """)
    List<User> findAllByTeacherIdAndRoleAndArchivedFalseOrderByFullNameAsc(
            @Param("teacherId") UUID teacherId, @Param("role") Role role);

    List<User> findAllByParentIdAndArchivedFalseOrderByFullNameAsc(UUID parentId);
}
