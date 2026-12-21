package com.mcschool.flashcard.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.Test;

/** Regression checks for safe teacher/admin workbook failure guidance. */
class WorkbookGenerationFailureCodeTest {

    @Test
    void rejectsWrongMathAsMathQaInsteadOfGenericValidation() {
        assertEquals("MATH_QA_FAILED", WorkbookGenerationJobService.failureCode(
                new IllegalArgumentException("Workbook generation/QA failed: Incorrect math in 3a")));
        assertEquals("MATH_QA_FAILED", WorkbookGenerationJobService.failureCode(
                new IllegalArgumentException("Algebra QA did not pass")));
    }

    @Test
    void preservesLayoutAndConfigurationDiagnoses() {
        assertEquals("LAYOUT_QA_FAILED", WorkbookGenerationJobService.failureCode(
                new IllegalArgumentException("Generated PDF failed the mandatory layout check")));
        assertEquals("AI_NOT_CONFIGURED", WorkbookGenerationJobService.failureCode(
                new IllegalStateException("Server content generation is not configured.")));
    }

    @Test
    void stillTreatsBadJsonAndInterruptedGenerationSafely() {
        assertEquals("VALIDATION_FAILED", WorkbookGenerationJobService.failureCode(
                new IllegalArgumentException("Prepared lessonJson must include explicit qa.algebra assertions")));
        assertEquals("GENERATION_FAILED", WorkbookGenerationJobService.failureCode(
                new IllegalStateException("Unclassified renderer error")));
    }

    @Test
    void namesTheFailedMathChecksWithoutTaskText() {
        String log="Workbook generation/QA failed: Error: Algebra QA failed: MATH_QA_FAILURES="
                +"[{\"where\": \"qa.algebra[3]\", \"kind\": \"equivalence\", \"error\": \"Expressions are not equivalent\"},"
                +" {\"where\": \"teacher solutions item 5\", \"kind\": null, \"error\": \"Incorrect numeric teacher solution\"}]\n    at ChildProcess";
        assertEquals("qa.algebra[3] (equivalence): Expressions are not equivalent; teacher solutions item 5: Incorrect numeric teacher solution",
                WorkbookGenerationJobService.mathDiagnostic(new IllegalArgumentException(log)));
        assertEquals("teacher answer chain is arithmetically wrong: 1/2 + 1/3 = 4/6",
                WorkbookGenerationJobService.mathDiagnostic(new IllegalArgumentException(
                        "Workbook generation/QA failed: Error: Incorrect math in 3a: 1/2 + 1/3 = 4/6\n at x")));
        assertEquals(null, WorkbookGenerationJobService.mathDiagnostic(new IllegalArgumentException("Algebra QA did not pass")));
    }
}
