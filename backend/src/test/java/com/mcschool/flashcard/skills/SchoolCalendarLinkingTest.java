package com.mcschool.flashcard.skills;

import static com.mcschool.flashcard.skills.SkillBoardService.*;
import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

/** Board saves must not store a calendar topic that is not linked to skills. */
class SchoolCalendarLinkingTest {
    private final JsonMapper mapper = JsonMapper.builder().build();

    private static String calendar(String topics, String monthSkills) {
        return """
            {"version":1,"schoolType":"REALSCHULE","grade":8,"profile":"allgemein",
             "status":"DRAFT","disclaimer":"Example","months":[{"month":11,"topics":%s,"skillIds":%s}]}
            """.formatted(topics, monthSkills);
    }

    private static Board board(String calendarText) {
        return new Board(1, "Math 8", 8, "", List.of(
                new Node("root", "root", "Math 8", "", "", "", "", "orange", 0, 0, false),
                new Node("fractions", "topic", "Дроби", "", "", "", "", "orange", 0, 0, false),
                new Node("add", "skill", "Сложение дробей", "", "", "", "", "orange", 0, 0, false),
                new Node("gym-only", "skill", "Только гимназия", "", "", "", "", "orange", 0, 0, false,
                        false, List.of("GYMNASIUM")),
                new Node("old", "skill", "Архивный", "", "", "", "", "orange", 0, 0, true),
                new Node("geometry", "topic", "Геометрия", "", "", "", "", "blue", 0, 0, false),
                new Node("triangles", "skill", "Треугольники", "", "", "", "", "blue", 0, 0, false),
                new Node("school_calendar_realschule_8_allgemein", "note", "Календарь", "",
                        calendarText, "", "", "blue", 0, 0, false)),
                List.of(new Edge("e1", "root", "fractions", "contains"),
                        new Edge("e2", "fractions", "add", "contains"),
                        new Edge("e3", "fractions", "gym-only", "contains"),
                        new Edge("e4", "fractions", "old", "contains"),
                        new Edge("e5", "root", "geometry", "contains"),
                        new Edge("e6", "geometry", "triangles", "contains")));
    }

    private void save(Board before, Board after) {
        SchoolCalendarService.requireLinkedChangedCalendars(before, after, mapper);
    }

    @Test
    void aLinkedCalendarIsAccepted() {
        save(null, board(calendar("""
            [{"name":"Brüche","boardTopicId":"fractions","skillIds":["add"]},
             {"name":"Dreiecke","boardTopicId":"geometry","skillIds":["triangles"]}]""",
                "[\"add\",\"triangles\"]")));
    }

    @Test
    void everyTopicNeedsASectionAndItsOwnActiveSkills() {
        for (String topic : List.of(
                "{\"name\":\"Brüche\",\"boardTopicId\":null,\"skillIds\":[\"add\"]}",
                "{\"name\":\"Brüche\",\"boardTopicId\":\"fractions\"}",
                "{\"name\":\"Brüche\",\"boardTopicId\":\"fractions\",\"skillIds\":[]}",
                "{\"name\":\"Brüche\",\"boardTopicId\":\"fractions\",\"skillIds\":[\"triangles\"]}",
                "{\"name\":\"Brüche\",\"boardTopicId\":\"fractions\",\"skillIds\":[\"old\"]}",
                "{\"name\":\"Brüche\",\"boardTopicId\":\"fractions\",\"skillIds\":[\"gym-only\"]}")) {
            Board next = board(calendar("[" + topic + "]", "[\"add\"]"));
            assertThrows(ResponseStatusException.class, () -> save(null, next), topic);
        }
    }

    @Test
    void theMonthListsExactlyTheSkillsOfItsTopics() {
        String topics = "[{\"name\":\"Brüche\",\"boardTopicId\":\"fractions\",\"skillIds\":[\"add\"]}]";
        assertThrows(ResponseStatusException.class, () -> save(null, board(calendar(topics, "[\"triangles\"]"))));
        assertThrows(ResponseStatusException.class, () -> save(null, board(calendar(topics, "[]"))));
    }

    @Test
    void anUnchangedOldCalendarDoesNotBlockOtherEdits() {
        Board legacy = board(calendar("[{\"name\":\"Bruchrechnung\",\"boardTopicId\":null}]", "[]"));
        save(legacy, legacy);
        Board edited = board(calendar("[{\"name\":\"Bruchrechnung neu\",\"boardTopicId\":null}]", "[]"));
        assertThrows(ResponseStatusException.class, () -> save(legacy, edited));
    }

    @Test
    void longLinkedCalendarsFitTheBoardLimit() {
        String topics = "[{\"name\":\"" + "x".repeat(150) + "\",\"boardTopicId\":\"fractions\",\"skillIds\":[\"add\"]}]";
        String text = calendar(topics, "[\"add\"]") + " ".repeat(6000);
        SkillBoardService.validate(board(text));
    }
}
