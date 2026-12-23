package com.mcschool.flashcard.lessons;

import java.nio.charset.StandardCharsets;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import static org.junit.jupiter.api.Assertions.*;

/** Isolated PostgreSQL schema using the original and new production migration SQL. */
class PostLessonHomeworkDraftStorageIntegrationTest {
    private static String migration(String name) throws Exception {
        try(var stream=PostLessonHomeworkDraftStorageIntegrationTest.class.getResourceAsStream("/db/migration/"+name)){
            assertNotNull(stream);
            return new String(stream.readAllBytes(),StandardCharsets.UTF_8);
        }
    }

    @Test void migratesOnlyExplicitGermanPreferenceAndKeepsUnrelatedNotes() throws Exception {
        try(var pg=new PostgreSQLContainer<>("postgres:17-alpine")){
            pg.start();
            try(var conn=DriverManager.getConnection(pg.getJdbcUrl(),pg.getUsername(),pg.getPassword());
                    var sql=conn.createStatement()){
                sql.execute("CREATE TABLE users(id int, role text, learning_notes text)");
                sql.execute("INSERT INTO users VALUES (1,'STUDENT',E'[HOMEWORK_DE_ALL]\\nOther notes'),"
                        +"(2,'STUDENT','ordinary'),(3,'STUDENT',null),"
                        +"(4,'STUDENT',E'[HOMEWORK_DE_ALL]\\nДомашняя работа ученика, в том числе автоматически созданная после урока, все 7 дней полностью на немецком языке. Заголовки, условия, инструкции, объяснения, примеры и подсказки для ученика — только по-немецки, без русского перевода. Сохранить обычную структуру и объём каждого дня.')");
                sql.execute(migration("V157__student_homework_preferences.sql"));
                try(var rows=sql.executeQuery("SELECT * FROM users ORDER BY id")){
                    assertTrue(rows.next()); assertEquals("Все 7 дней полностью на немецком языке.",rows.getString("student_homework_prompt"));
                    assertEquals("Other notes",rows.getString("learning_notes"));
                    assertTrue(rows.next()); assertNull(rows.getString("student_homework_prompt"));
                    assertEquals("ordinary",rows.getString("learning_notes"));
                    assertTrue(rows.next()); assertNull(rows.getString("student_homework_prompt"));
                    assertTrue(rows.next()); assertTrue(rows.getString("student_homework_prompt").contains("без русского перевода"));
                    assertNull(rows.getString("learning_notes"));
                    assertNotNull(rows.getString("student_homework_prompt"));
                }
            }
        }
    }

    @Test void newMigrationAcceptsEmptyTeacherPdfButPreservesStudentPdfRequirement() throws Exception {
        try(var postgres=new PostgreSQLContainer<>("postgres:17-alpine")){
            postgres.start();
            try(var connection=DriverManager.getConnection(postgres.getJdbcUrl(),postgres.getUsername(),postgres.getPassword());
                var statement=connection.createStatement()){
                statement.execute("CREATE TABLE users(id uuid PRIMARY KEY); CREATE TABLE online_classes(id uuid PRIMARY KEY)");
                statement.execute(migration("V108__post_lesson_automatic_homework.sql"));
                statement.execute(migration("V115__post_lesson_homework_review.sql"));
                UUID teacher=UUID.randomUUID(),student=UUID.randomUUID(),classId=UUID.randomUUID(),job=UUID.randomUUID();
                statement.execute("INSERT INTO users VALUES ('"+teacher+"'),('"+student+"')");
                statement.execute("INSERT INTO online_classes VALUES ('"+classId+"')");
                statement.execute("INSERT INTO post_lesson_homework_jobs(id,class_id,teacher_id,event_id,lesson_title,days,start_date,roster_json) VALUES ('"+job+"','"+classId+"','"+teacher+"','event','test',7,CURRENT_DATE,'[]')");
                String insert="INSERT INTO post_lesson_homework_drafts(id,job_id,student_id,day_number,assignment_date,student_pdf,teacher_pdf) VALUES (?,?,?, ?,CURRENT_DATE,?,?)";
                try(var draft=connection.prepareStatement(insert)){
                    draft.setObject(1,UUID.randomUUID());draft.setObject(2,job);draft.setObject(3,student);
                    draft.setInt(4,1);draft.setBytes(5,new byte[]{1,2});draft.setBytes(6,new byte[]{3,4});
                    assertEquals(1,draft.executeUpdate());
                    draft.setObject(1,UUID.randomUUID());draft.setInt(4,2);draft.setBytes(6,new byte[0]);
                    assertThrows(SQLException.class,draft::executeUpdate);
                    statement.execute(migration("V134__homework_student_only_drafts.sql"));
                    assertEquals(1,draft.executeUpdate());
                    draft.setObject(1,UUID.randomUUID());draft.setInt(4,3);draft.setBytes(5,new byte[0]);
                    assertThrows(SQLException.class,draft::executeUpdate);
                }
                try(var rows=statement.executeQuery("SELECT day_number,octet_length(student_pdf),octet_length(teacher_pdf) FROM post_lesson_homework_drafts ORDER BY day_number")){
                    assertTrue(rows.next());assertEquals(1,rows.getInt(1));assertEquals(2,rows.getInt(2));assertEquals(2,rows.getInt(3));
                    assertTrue(rows.next());assertEquals(2,rows.getInt(1));assertEquals(2,rows.getInt(2));assertEquals(0,rows.getInt(3));
                    assertFalse(rows.next());
                }
            }
        }
    }
}
