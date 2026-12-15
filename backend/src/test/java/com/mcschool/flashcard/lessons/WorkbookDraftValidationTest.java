package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class WorkbookDraftValidationTest {
    private Map<String,Object> document(Object duration) {
        var doc=new LinkedHashMap<String,Object>();
        doc.put("meta",Map.of("durationMinutes",duration,"school","MINDCRAFTI SCHOOL"));
        doc.put("workbookPages",List.of(Map.of("title","Exercise")));
        doc.put("teacherPages",List.of(Map.of("title","Solutions")));
        doc.put("qa",Map.of("algebra",List.of(Map.of("kind","equivalence","expression","1+1","answer","2"))));
        return doc;
    }

    @Test
    void tandemPersonalWorkbookUsesTheFullLessonDurationWithoutChangingContent() {
        var doc=document(30);
        Object pages=doc.get("workbookPages"), answers=doc.get("teacherPages"), qa=doc.get("qa");
        var adjustment=WorkbookDraftValidation.normalizeGroupDuration(doc,60,true,false);
        assertThat(adjustment).isEqualTo(new WorkbookDraftValidation.DurationAdjustment(30,60));
        assertThat(((Map<?,?>)doc.get("meta")).get("durationMinutes")).isEqualTo(60);
        assertThat(doc.get("workbookPages")).isSameAs(pages);
        assertThat(doc.get("teacherPages")).isSameAs(answers);
        assertThat(doc.get("qa")).isSameAs(qa);
        WorkbookDraftValidation.requireCalendarDuration(doc,60,false);
        WorkbookDraftValidation.requireAlgebraAssertions(doc);
        assertThat(WorkbookDraftValidation.normalizeGroupDuration(doc,60,true,false)).isNull();
    }

    @Test
    void individualAndHomeworkDurationsAreNotSilentlyChanged() {
        var homework=document(30);
        assertThat(WorkbookDraftValidation.normalizeGroupDuration(homework,60,true,true)).isNull();
        var individual=document(30);
        assertThat(WorkbookDraftValidation.normalizeGroupDuration(individual,60,false,false)).isNull();
        assertThatThrownBy(()->WorkbookDraftValidation.requireCalendarDuration(individual,60,false))
                .isInstanceOfSatisfying(WorkbookDraftValidation.Failure.class, failure -> {
                    assertThat(failure.code()).isEqualTo("DURATION_MISMATCH");
                    assertThat(failure.safeDiagnostic()).isEqualTo("calendarMinutes=60 submittedMinutes=30");
                    assertThat(WorkbookGenerationJobService.failureCode(failure)).isEqualTo("DURATION_MISMATCH");
                });
        WorkbookDraftValidation.requireCalendarDuration(individual,60,true);
        assertThat(WorkbookDraftValidation.normalizeGroupDuration(document(90),60,true,false)).isNull();
    }

    @Test
    void rejectsMalformedDurationAndMissingQaBeforeRendering() {
        assertThatThrownBy(()->WorkbookDraftValidation.normalizeGroupDuration(document("30"),60,true,false))
                .isInstanceOfSatisfying(WorkbookDraftValidation.Failure.class,
                        failure -> assertThat(failure.code()).isEqualTo("WORKBOOK_DURATION_INVALID"));
        assertThatThrownBy(()->WorkbookDraftValidation.normalizeGroupDuration(document(30.5),60,true,false))
                .isInstanceOf(WorkbookDraftValidation.Failure.class);
        var doc=document(60);
        doc.put("qa",Map.of("algebra",List.of()));
        assertThatThrownBy(()->WorkbookDraftValidation.requireAlgebraAssertions(doc))
                .isInstanceOfSatisfying(WorkbookDraftValidation.Failure.class,
                        failure -> assertThat(WorkbookGenerationJobService.failureCode(failure)).isEqualTo("QA_ASSERTIONS_MISSING"));
    }
}
