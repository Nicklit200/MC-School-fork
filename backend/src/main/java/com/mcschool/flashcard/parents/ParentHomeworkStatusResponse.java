package com.mcschool.flashcard.parents;

import com.mcschool.flashcard.homeworks.HomeworkCheckResult;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ParentHomeworkStatusResponse(
        UUID homeworkId,
        LocalDate startDate,
        boolean hasWorksheet,
        String filename,
        boolean submitted,
        Instant submittedAt,
        Instant deadlineAt,
        boolean overdue,
        boolean submittedLate,
        long totalCards,
        long learnedCards,
        HomeworkCheckResult check
) {}
