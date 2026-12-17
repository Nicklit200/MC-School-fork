package com.mcschool.flashcard.homeworks;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * A homework row for lists, read without the worksheet and submission PDFs. Loading the full entity
 * reads every PDF of every homework from the database, which made pupil and parent pages slow.
 */
public record HomeworkSummary(UUID id, UUID student, LocalDate startDate, Instant createdAt,
                              String worksheetFilename, Integer worksheetPageCount, boolean worksheet,
                              Instant submittedAt, boolean submittedFile) implements HomeworkView {
    @Override public UUID getId() { return id; }
    @Override public UUID studentId() { return student; }
    @Override public LocalDate getStartDate() { return startDate; }
    @Override public Instant getCreatedAt() { return createdAt; }
    @Override public boolean hasWorksheet() { return worksheet; }
    @Override public String getWorksheetFilename() { return worksheetFilename; }
    @Override public Integer getWorksheetPageCount() { return worksheetPageCount; }
    @Override public boolean isSubmitted() { return submittedFile && submittedAt != null; }
    @Override public Instant getSubmittedAt() { return submittedAt; }
}
