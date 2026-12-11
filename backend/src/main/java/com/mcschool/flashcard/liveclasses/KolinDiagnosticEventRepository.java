package com.mcschool.flashcard.liveclasses;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface KolinDiagnosticEventRepository extends JpaRepository<KolinDiagnosticEvent, UUID> {
    List<KolinDiagnosticEvent> findTop30ByOnlineClassIdAndRecordedAtAfterOrderByRecordedAtDesc(
            UUID classId, Instant since);
    @Query("select e.userId, e.category, count(e) from KolinDiagnosticEvent e "
            + "where e.onlineClass.id = :classId and e.recordedAt > :since group by e.userId, e.category")
    List<Object[]> countByUserAndCategory(@Param("classId") UUID classId, @Param("since") Instant since);
    boolean existsByOnlineClassIdAndUserIdAndCategoryAndRecordedAtAfter(
            UUID classId, UUID userId, String category, Instant since);
    /**
     * One atomic SQL DELETE. A derived deleteBy... loads the rows and removes
     * them one by one, so concurrent requests deleting the same rows failed with
     * StaleStateException/ObjectOptimisticLockingFailureException and rolled back
     * the diagnostic that was just saved.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from KolinDiagnosticEvent e where e.recordedAt < :before")
    int purgeRecordedBefore(@Param("before") Instant before);
}
