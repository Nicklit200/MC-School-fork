package com.mcschool.flashcard.product.signup;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** The free period of a teacher who signed up for Stundo by themselves. */
@Entity
@Table(name = "teacher_trials")
public class TeacherTrial {

    @Id
    @Column(name = "teacher_id")
    private UUID teacherId;

    @Column(name = "trial_ends_at", nullable = false)
    private Instant trialEndsAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected TeacherTrial() {
    }

    public TeacherTrial(UUID teacherId, Instant now, Instant trialEndsAt) {
        this.teacherId = teacherId;
        this.createdAt = now;
        this.trialEndsAt = trialEndsAt;
    }

    public UUID getTeacherId() {
        return teacherId;
    }

    public Instant getTrialEndsAt() {
        return trialEndsAt;
    }
}
