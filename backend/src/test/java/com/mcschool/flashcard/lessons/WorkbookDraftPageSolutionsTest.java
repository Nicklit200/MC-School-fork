package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.*;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class WorkbookDraftPageSolutionsTest {
    private static Map<String,Object> page(Object... blocks) { return Map.of("blocks",List.of(blocks)); }
    private static Map<String,Object> task(String n) {
        return Map.of("type","exercise","number",n,"title","Aufgabe");
    }
    private static Map<String,Object> answer(String n,String latex) {
        return Map.of("label",n,"math",Map.of("latex",latex),"note","Rechenweg");
    }
    private static Map<String,Object> solutions(Object... items) {
        return Map.of("type","solutions","items",List.of(items));
    }
    private static Map<String,Object> document(List<?> tasks,List<?> answers) {
        return Map.of("workbookPages",tasks,"teacherPages",answers);
    }
    private static WorkbookPageSolutionService.PageSolution note(int n,String text) {
        return new WorkbookPageSolutionService.PageSolution(n,text);
    }

    @Test void finalStudentPageOrderNotTeacherPdfOrderDeterminesNotes() {
        var checked=document(List.of(page(task("01"),task("02")),page(task("03"))),
                List.of(page(solutions(answer("3","3+4=7"))),page(solutions(answer("2","2+3=5"),answer("1","1+1=2")))));
        var notes=WorkbookDraftPageSolutions.compile(checked,2);
        assertThat(notes).extracting(WorkbookPageSolutionService.PageSolution::pageNumber).containsExactly(1,2);
        assertThat(notes.get(0).text()).contains("## Задание 1","$1+1=2$","$2+3=5$","✅ Ответ:").doesNotContain("$3+4=7$");
        assertThat(notes.get(1).text()).contains("$3+4=7$").doesNotContain("$2+3=5$");
    }

    @Test void aSolutionContinuedOverSeveralAnswerPagesStaysOneAnswerOfItsTask() {
        var first=Map.of("label","1","math",Map.of("latex","1+1=2"),"note","Rechenweg","explanation","Teil eins.");
        var second=Map.of("label","1","continued",true,"text","Teil zwei.");
        var third=Map.of("label","1","continued",true,"text","Teil drei.","explanation","Schluss.");
        var checked=document(List.of(page(task("01"))),
                List.of(page(solutions(first)),page(solutions(second)),page(solutions(third))));
        var notes=WorkbookDraftPageSolutions.compile(checked,1);
        assertThat(notes).hasSize(1);
        String text=notes.get(0).text();
        assertThat(text).contains("## Задание 1","$1+1=2$","Teil eins.","Teil zwei.","Teil drei.","Schluss.");
        assertThat(text.indexOf("Teil eins.")).isLessThan(text.indexOf("Teil zwei."));
        assertThat(text.indexOf("Teil zwei.")).isLessThan(text.indexOf("Teil drei."));
        // Two separate answers with one label stay ambiguous, as before.
        var ambiguous=document(List.of(page(task("01"))),
                List.of(page(solutions(first,Map.of("label","1","text","anderes")))));
        assertThat(WorkbookDraftPageSolutions.compile(ambiguous,1)).isEmpty();
    }

    @Test void noGuessingIfFinalPageCountDiffersFromRenderedPdf() {
        assertThat(WorkbookDraftPageSolutions.compile(document(List.of(page(task("1"))),
                List.of(page(solutions(answer("1","1+1=2"))))),2)).isEmpty();
    }

    @Test void partialPageIsNotReportedAsSolved() {
        var checked=document(List.of(page(task("1"),task("2")),page(task("3"))),
                List.of(page(solutions(answer("1","2+2=4"),answer("3","3+3=6")))));
        assertThat(WorkbookDraftPageSolutions.compile(checked,2))
                .extracting(WorkbookPageSolutionService.PageSolution::pageNumber).containsExactly(2);
    }

    @Test void repeatedTaskIdsOrRepeatedAnswersAreAmbiguous() {
        var checked=document(List.of(page(task("1")),page(task("01")),page(task("2"))),
                List.of(page(solutions(answer("1","2+2=4"),answer("2","4+4=8"),answer("02","5+5=10")))));
        assertThat(WorkbookDraftPageSolutions.compile(checked,3)).isEmpty();
    }

    @Test void coversEverySubpartAndConvertsFractions() {
        var exercise=Map.of("type","exercise","number","03","rows",List.of(Map.of("label","a."),Map.of("label","b.")));
        var checked=document(List.of(page(exercise)),List.of(page(solutions(
                Map.of("label","3a","math",List.of("6/8","=","3/4")),answer("3b","2^3=8")))));
        var notes=WorkbookDraftPageSolutions.compile(checked,1);
        assertThat(notes).hasSize(1);
        assertThat(notes.get(0).text()).contains("\\frac{6}{8}","\\frac{3}{4}","$2^3=8$");
    }

    @Test void graphWithoutAnUnambiguousSolutionIsNotHiddenByOtherExercise() {
        var checked=document(List.of(page(Map.of("type","text","text","1. Zeichne die Gerade"),
                        Map.of("type","graph"),task("2"))),
                List.of(page(solutions(answer("2","4+4=8")))));
        assertThat(WorkbookDraftPageSolutions.compile(checked,1)).isEmpty();
    }

    @Test void explicitNotesOverrideGeneratedAndAreShiftedAfterExistingFivePages() {
        var generated=List.of(note(1,"auto1"),note(2,"auto2"));
        var reviewed=List.of(note(2,"reviewed2"),note(3,"reviewed3"));
        var merged=WorkbookPageSolutionService.overlayDraftNotes(3,generated,reviewed);
        assertThat(merged).containsExactly(note(1,"auto1"),note(2,"reviewed2"),note(3,"reviewed3"));
        var published=WorkbookPageSolutionService.afterAppend(List.of(note(1,"old1"),note(5,"old5")),5,3,merged);
        assertThat(published).containsExactly(note(1,"old1"),note(5,"old5"),note(6,"auto1"),note(7,"reviewed2"),note(8,"reviewed3"));
        assertThat(LessonPdfDraftService.missingPages(8,published)).containsExactly(2,3,4);
        assertThatThrownBy(() -> WorkbookPageSolutionService.overlayDraftNotes(3,generated,List.of(note(4,"bad"))))
                .hasMessageContaining("1..3");
    }
}
