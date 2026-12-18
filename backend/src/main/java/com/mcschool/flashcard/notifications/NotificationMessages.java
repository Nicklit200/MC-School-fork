package com.mcschool.flashcard.notifications;

import com.mcschool.flashcard.users.Language;

/** Subject/body text for transactional notification emails. */
final class NotificationMessages {

    record Email(String subject, String body) {
    }

    private NotificationMessages() {
    }

    static Email invitation(Language language, String fullName, String activationLink) {
        if (language == Language.DE) {
            return new Email(
                    "Willkommen bei Mindcraft School",
                    "Hallo " + fullName + ",\n\n"
                            + "es wurde ein Konto für dich erstellt. Öffne den folgenden Link, "
                            + "um dein Passwort festzulegen und dich anzumelden:\n\n"
                            + activationLink + "\n\n"
                            + "Der Link ist 7 Tage gültig.\n\n"
                            + "Mindcraft School");
        }
        if (language == Language.UK) {
            return new Email(
                    "Ласкаво просимо до Mindcraft School",
                    "Вітаємо, " + fullName + "!\n\n"
                            + "Для вас створено акаунт. Перейдіть за посиланням нижче, щоб задати "
                            + "пароль і увійти:\n\n"
                            + activationLink + "\n\n"
                            + "Посилання дійсне 7 днів.\n\n"
                            + "Mindcraft School");
        }
        return new Email(
                "Добро пожаловать в Mindcraft School",
                "Здравствуйте, " + fullName + "!\n\n"
                        + "Для вас создан аккаунт. Перейдите по ссылке ниже, чтобы задать "
                        + "пароль и войти:\n\n"
                        + activationLink + "\n\n"
                        + "Ссылка действительна 7 дней.\n\n"
                        + "Mindcraft School");
    }

    static Email dailyTaskReminder(Language language, String fullName, long cards, long homeworks, String todayLink) {
        if (language == Language.DE) {
            return new Email(
                    "Deine Aufgaben für heute",
                    "Hallo " + fullName + ",\n\n"
                            + dailyLineDe(cards, homeworks) + "\n\n"
                            + "Öffne Mindcrafti, um die Aufgaben zu erledigen:\n\n"
                            + todayLink + "\n\n"
                            + "Mindcraft School");
        }
        if (language == Language.UK) {
            return new Email(
                    "Твої завдання на сьогодні",
                    "Вітаємо, " + fullName + "!\n\n"
                            + dailyLineUk(cards, homeworks) + "\n\n"
                            + "Відкрийте Mindcrafti, щоб виконати завдання:\n\n"
                            + todayLink + "\n\n"
                            + "Mindcraft School");
        }
        return new Email(
                "Твои задания на сегодня",
                "Здравствуйте, " + fullName + "!\n\n"
                        + dailyLineRu(cards, homeworks) + "\n\n"
                        + "Откройте Mindcrafti, чтобы выполнить задания:\n\n"
                        + todayLink + "\n\n"
                        + "Mindcraft School");
    }

    static Email parentMissedHomework(Language language, String parentName, String studentName,
                                      long count, String parentLink) {
        if (language == Language.DE) {
            return new Email(
                    "Hausaufgabe noch nicht erledigt",
                    "Hallo " + parentName + ",\n\n"
                            + studentName + " hat heute noch " + count + " offene Hausaufgabe(n).\n\n"
                            + "Status ansehen:\n" + parentLink + "\n\nMindcraft School");
        }
        if (language == Language.UK) {
            return new Email(
                    "Домашнє завдання ще не виконано",
                    "Вітаємо, " + parentName + "!\n\n"
                            + studentName + " ще не виконав(ла) сьогодні домашнє завдання: " + count + ".\n\n"
                            + "Переглянути статус:\n" + parentLink + "\n\nMindcraft School");
        }
        return new Email(
                "Домашняя работа ещё не выполнена",
                "Здравствуйте, " + parentName + "!\n\n"
                        + studentName + " ещё не выполнил(а) сегодня домашнюю работу: " + count + ".\n\n"
                        + "Посмотреть статус:\n" + parentLink + "\n\nMindcraft School");
    }

    static Email ownerWorkbookFailure(Language language, String eventId,
            int attempt, String errorCode, String lessonUrl) {
        boolean finalFailure = attempt >= 4;
        if (language == Language.DE) {
            return new Email(finalFailure ? "Mindcrafti: Arbeitsheft-Generierung fehlgeschlagen"
                    : "Mindcrafti: Fehler bei der Arbeitsheft-Generierung",
                    "Fehler bei der morgendlichen Arbeitsheft-Generierung.\n"
                    + "Unterricht: " + eventId + "\n"
                    + "Fehler: " + errorCode + "\n"
                    + (finalFailure ? "Automatische Versuche ausgeschöpft."
                        : "Der Server versucht eine automatische Korrektur.") + "\n"
                    + "Unterricht öffnen: " + lessonUrl);
        }
        return new Email(finalFailure ? "Mindcrafti: тетрадь не удалось создать"
                : "Mindcrafti: ошибка генератора тетради",
                "Утренний генератор обнаружил ошибку при создании тетради.\n"
                + "Урок: " + eventId + "\n"
                + "Код ошибки: " + errorCode + "\n"
                + (finalFailure ? "Автоматические попытки исчерпаны."
                    : "Сервер попробует исправить документ автоматически.") + "\n"
                + "Открыть урок: " + lessonUrl);
    }

    private static String dailyLineRu(long cards, long homeworks) {
        if (cards > 0 && homeworks > 0) return "На сегодня: " + cards + " карточек и " + homeworks + " домашка.";
        if (cards > 0) return "На сегодня нужно повторить " + cards + " карточек.";
        return "На сегодня есть домашка: " + homeworks + ".";
    }

    private static String dailyLineUk(long cards, long homeworks) {
        if (cards > 0 && homeworks > 0) return "На сьогодні: " + cards + " карток і " + homeworks + " домашнє завдання.";
        if (cards > 0) return "На сьогодні потрібно повторити " + cards + " карток.";
        return "На сьогодні є домашнє завдання: " + homeworks + ".";
    }

    private static String dailyLineDe(long cards, long homeworks) {
        if (cards > 0 && homeworks > 0) return "Für heute: " + cards + " Karte(n) und " + homeworks + " Hausaufgabe(n).";
        if (cards > 0) return "Für heute sind " + cards + " Karte(n) zur Wiederholung fällig.";
        return "Für heute gibt es " + homeworks + " Hausaufgabe(n).";
    }
}
