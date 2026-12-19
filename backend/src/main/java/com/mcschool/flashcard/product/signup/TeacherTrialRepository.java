package com.mcschool.flashcard.product.signup;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TeacherTrialRepository extends JpaRepository<TeacherTrial, UUID> {
}
