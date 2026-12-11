package com.mcschool.flashcard.liveclasses;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OnlineClassMessageAttachmentRepository extends JpaRepository<OnlineClassMessageAttachment, UUID> {

    /** What a message list needs to know about a file, without reading its bytes. */
    interface Summary {
        UUID getMessageId();
        String getFileName();
        String getContentType();
        long getSizeBytes();
    }

    @Query("""
            SELECT a.messageId AS messageId, a.fileName AS fileName,
                   a.contentType AS contentType, a.sizeBytes AS sizeBytes
            FROM OnlineClassMessageAttachment a
            WHERE a.messageId IN :messageIds
            """)
    List<Summary> summaries(@Param("messageIds") Collection<UUID> messageIds);

    Optional<OnlineClassMessageAttachment> findByMessageId(UUID messageId);

    boolean existsByMessageId(UUID messageId);

    void deleteByMessageId(UUID messageId);
}
