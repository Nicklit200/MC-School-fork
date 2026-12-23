package com.mcschool.flashcard.students;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.users.*;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class StudentHomeworkSettingsTest {
    @Test void ownerCanSaveReadAndClearOnlyTheirStudentsSettings() {
        var users=mock(UserRepository.class);
        var service=new StudentService(users,null,null,null,null,"Europe/Berlin");
        var teacher=User.activeTeacher("Teacher","test@example.org","teacher","hash");
        var owner=new AuthenticatedUser(teacher.getId(),null,Role.TEACHER);
        var other=new AuthenticatedUser(UUID.randomUUID(),null,Role.TEACHER);
        var student=User.managedStudent("Student",teacher);
        var id=student.getId();
        when(users.findById(id)).thenReturn(Optional.of(student));
        var empty=new StudentHomeworkSettings("");
        var custom=new StudentHomeworkSettings("Все 7 дней полностью на немецком языке.\nOne exercise");
        assertEquals(empty,service.homeworkSettings(owner,id));
        assertEquals(custom,service.updateHomeworkSettings(owner,id,custom));
        assertTrue(student.isHomeworkGermanOnly());
        assertThrows(ResourceNotFoundException.class,()->service.updateHomeworkSettings(other,id,empty));
        assertThrows(ResourceNotFoundException.class,()->service.homeworkSettings(other,id));
        assertEquals(custom,service.homeworkSettings(owner,id));
        assertEquals(empty,service.updateHomeworkSettings(owner,id,empty));
        assertFalse(student.isHomeworkGermanOnly());
        assertEquals(empty,service.homeworkSettings(owner,id));
    }
}
