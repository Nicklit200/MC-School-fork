package com.mcschool.flashcard.notifications;

import com.mcschool.flashcard.users.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(name = "app.mail.enabled", havingValue = "false", matchIfMissing = true)
public class LoggingNotificationService implements NotificationService {

    private static final Logger log = LoggerFactory.getLogger(LoggingNotificationService.class);
    private final AppLinks appLinks;

    public LoggingNotificationService(AppLinks appLinks) {
        this.appLinks = appLinks;
    }

    @Override
    public void sendInvitation(User invitee, String invitationToken) {
        // The link is a key to the account and stays out of the log; the teacher sees it on the page.
        log.info("[notification] Invitation not emailed: userId={} role={} reason=MAIL_DISABLED", invitee.getId(), invitee.getRole());
    }

    @Override
    public void sendDailyTaskReminder(User student, long dueCardCount, long dueHomeworkCount) {
        log.info("[notification] Daily reminder not emailed: userId={} cards={} homeworks={} reason=MAIL_DISABLED",
                student.getId(), dueCardCount, dueHomeworkCount);
    }

    @Override
    public void sendOwnerWorkbookFailure(User recipient, String eventId, int attempt, String errorCode) {
        log.warn("[notification] Workbook failure alert NOT EMAILED: role={} event={} attempt={} code={} reason=MAIL_DISABLED",
                recipient.getRole(), eventId, attempt, errorCode);
    }

    @Override
    public void sendParentMissedHomework(User parent, User student, long unfinishedHomeworkCount) {
        log.info("[notification] Parent reminder not emailed: parentId={} studentId={} unfinishedHomework={} reason=MAIL_DISABLED",
                parent.getId(), student.getId(), unfinishedHomeworkCount);
    }
}
