package com.mcschool.flashcard.homeworks;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** What lists, deadlines and statuses need of a homework, without its PDF bytes. */
public interface HomeworkView {
    UUID getId();
    UUID studentId();
    LocalDate getStartDate();
    Instant getCreatedAt();
    boolean hasWorksheet();
    String getWorksheetFilename();
    Integer getWorksheetPageCount();
    boolean isSubmitted();
    Instant getSubmittedAt();
}
