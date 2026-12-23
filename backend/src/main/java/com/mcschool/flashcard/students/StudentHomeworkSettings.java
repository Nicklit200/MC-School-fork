package com.mcschool.flashcard.students;

import com.mcschool.flashcard.users.User;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Objects;

public record StudentHomeworkSettings(@NotNull @Size(max = 4000) String prompt) {
    static StudentHomeworkSettings from(User student) {
        return new StudentHomeworkSettings(Objects.toString(student.getStudentHomeworkPrompt(), ""));
    }
}
