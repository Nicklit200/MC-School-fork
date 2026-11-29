package com.mcschool.flashcard.notifications;

import com.mcschool.flashcard.cards.CardRepository;
import com.mcschool.flashcard.homeworks.HomeworkRepository;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserStatus;
import java.time.LocalDate;
import java.time.ZoneId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Evening diagnostics for parents with outstanding tasks but no native phone.
 * Parent homework reminders are sent exclusively by ParentHomeworkMobileReminderService.
 */
@Component
@ConditionalOnProperty(name = "app.parent-homework-reminders.enabled", havingValue = "true")
public class ParentHomeworkNotificationScheduler {

    private static final Logger log = LoggerFactory.getLogger(ParentHomeworkNotificationScheduler.class);

    private final UserRepository userRepository;
    private final HomeworkRepository homeworkRepository;
    private final CardRepository cardRepository;
    private final NativePushDevices nativeDevices;
    private final boolean nativeRemindersEnabled;
    private final ZoneId zone;

    public ParentHomeworkNotificationScheduler(
            UserRepository userRepository,
            HomeworkRepository homeworkRepository,
            CardRepository cardRepository,
            NativePushDevices nativeDevices,
            @Value("${app.native-parent-reminders.enabled:true}") boolean nativeRemindersEnabled,
            @Value("${app.parent-homework-reminders.zone:Europe/Berlin}") String zone) {
        this.userRepository = userRepository;
        this.homeworkRepository = homeworkRepository;
        this.cardRepository = cardRepository;
        this.nativeDevices = nativeDevices;
        this.nativeRemindersEnabled = nativeRemindersEnabled;
        this.zone = ZoneId.of(zone);
    }

    @Scheduled(
            cron = "${app.parent-homework-reminders.cron:0 0 19 * * *}",
            zone = "${app.parent-homework-reminders.zone:Europe/Berlin}")
    @Transactional
    public void notifyParents() {
        LocalDate today = LocalDate.now(zone);

        for (User student : userRepository.findAllByRoleAndStatusAndArchivedFalseOrderByFullNameAsc(
                Role.STUDENT, UserStatus.ACTIVE)) {
            User parent = student.getParent();
            if (parent == null || parent.getRole() != Role.PARENT || parent.isArchived()
                    || parent.getStatus() != UserStatus.ACTIVE) {
                continue;
            }

            long openHomeworks = homeworkRepository.countOpenWorksheetsForDay(student.getId(), today);
            long dueCards = cardRepository.countDueCards(student.getId(), today);
            if (openHomeworks == 0 && dueCards == 0) {
                continue;
            }

            if (!nativeRemindersEnabled || nativeDevices.count(parent.getId()) == 0) {
                log.warn("Parent homework reminders unavailable: parentId={} studentId={} nativeEnabled={}",
                        parent.getId(), student.getId(), nativeRemindersEnabled);
            }
        }
    }

    static String buildPushBody(String studentName, long dueCards, long openHomeworks) {
        if (dueCards > 0 && openHomeworks > 0) {
            return studentName + ": не выполнены " + dueCards + " карточек и " + openHomeworks + " домашняя работа.";
        }
        if (dueCards > 0) {
            return studentName + ": не выполнены карточки на сегодня — " + dueCards + ".";
        }
        return studentName + ": домашняя работа на сегодня ещё не выполнена.";
    }
}
