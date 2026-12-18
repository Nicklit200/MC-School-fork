import type { PostLessonHomeworkJob } from '../../api/onlineClasses';

/** Fixed messages only: provider responses and internal exception text are not user-facing. */
export function postLessonHomeworkFailureMessage(code: string | null | undefined, de: boolean, uk = false): string {
  switch (code) {
    case 'LESSON_MATERIAL_MISSING':
      return de
        ? 'Es fehlen verwertbare Unterrichtsmaterialien. Bitte ein Arbeitsblatt oder Unterrichtsnotizen speichern und erneut versuchen.'
        : uk ? 'Недостатньо матеріалів уроку. Збережіть робочий зошит або нотатки про пройдене та повторіть запуск.' : 'Недостаточно материалов урока. Сохраните рабочую тетрадь или заметки о пройденном и повторите запуск.';
    case 'AI_UNAVAILABLE':
    case 'AI_TIMEOUT':
    case 'AI_RATE_LIMITED':
      return de
        ? 'Der Dienst zur Aufgabenerstellung ist gerade nicht verfügbar. Bitte später erneut versuchen.'
        : uk ? 'Сервіс створення завдань зараз недоступний. Повторіть запуск пізніше.' : 'Сервис создания заданий сейчас недоступен. Повторите запуск позже.';
    case 'AI_AUTH_FAILED':
      return de
        ? 'Die Verbindung zum Dienst zur Aufgabenerstellung muss von der Schulverwaltung geprüft werden.'
        : uk ? 'Адміністратору школи потрібно перевірити підключення сервісу створення завдань.' : 'Администратору школы нужно проверить подключение сервиса создания заданий.';
    case 'AI_EMPTY_RESPONSE':
    case 'AI_RESPONSE_INVALID':
      return de
        ? 'Der Dienst zur Aufgabenerstellung hat keine verwertbare Antwort geliefert. Bitte erneut versuchen.'
        : uk ? 'Сервіс створення завдань не повернув придатної відповіді. Повторіть запуск.' : 'Сервис создания заданий не вернул пригодный ответ. Повторите запуск.';
    case 'AI_REFUSED':
      return de
        ? 'Der Dienst zur Aufgabenerstellung konnte die Anfrage nicht bearbeiten. Bitte die Schulverwaltung informieren.'
        : uk ? 'Сервіс створення завдань відмовився обробляти запит. Зверніться до адміністратора школи.' : 'Сервис создания заданий отказался обрабатывать запрос. Обратитесь к администратору школы.';
    case 'RENDERER_UNAVAILABLE':
    case 'SCHOOL_SETTINGS_MISSING':
      return de
        ? 'Die automatische PDF-Erstellung ist nicht betriebsbereit. Bitte die Schulverwaltung informieren.'
        : uk ? 'Створення PDF на сервері не готове до роботи. Зверніться до адміністратора школи.' : 'Создание PDF на сервере не готово к работе. Обратитесь к администратору школы.';
    case 'RENDERER_TIMEOUT':
      return de
        ? 'Die PDF-Erstellung hat zu lange gedauert. Bitte erneut versuchen.'
        : uk ? 'Створення PDF тривало занадто довго. Повторіть запуск.' : 'Создание PDF заняло слишком много времени. Повторите запуск.';
    case 'RENDERER_BUSY':
      return de
        ? 'Der Dienst zur PDF-Erstellung ist gerade ausgelastet. Bitte kurz warten und erneut versuchen.'
        : uk ? 'Сервіс створення PDF зараз зайнятий. Зачекайте трохи й повторіть запуск.' : 'Сервис создания PDF сейчас занят. Подождите немного и повторите запуск.';
    case 'NO_RECIPIENTS':
      return de
        ? 'Nach den gespeicherten Anweisungen gibt es keine Empfänger. Bitte die Anweisungen mit der Schulverwaltung prüfen.'
        : uk ? 'За збереженими вказівками не залишилося отримувачів домашнього завдання. Перевірте вказівки з адміністратором школи.' : 'По сохранённым указаниям не осталось получателей домашки. Проверьте указания с администратором школы.';
    case 'RECIPIENT_SELECTION_INVALID':
      return de
        ? 'Die Empfänger der Hausaufgaben konnten nicht zuverlässig bestimmt werden. Bitte erneut versuchen.'
        : uk ? 'Не вдалося надійно визначити отримувачів домашнього завдання. Повторіть запуск.' : 'Не удалось надёжно определить получателей домашки. Повторите запуск.';
    case 'DRAFT_COUNT_MISMATCH':
      return de
        ? 'Nicht alle erforderlichen PDFs wurden gespeichert. Die Hausaufgaben wurden nicht verteilt. Bitte erneut versuchen.'
        : uk ? 'Збережено не всі потрібні PDF. Домашнє завдання не призначено. Повторіть запуск.' : 'Сохранены не все нужные PDF. Домашка не назначена. Повторите запуск.';
    case 'HOMEWORK_TOPIC_UNCONFIRMED':
      return de
        ? 'Im Unterricht des Schülers wurde keine ausreichend belegte Fähigkeit gefunden. Es wurden keine Hausaufgaben verteilt.'
        : uk ? 'Не вдалося підтвердити вивчені учнем навички за матеріалами уроку. Домашнє завдання не призначено.' : 'Не удалось подтвердить изученные учеником навыки по материалам урока. Домашка не назначена.';
    case 'HOMEWORK_TOPIC_NOT_MATCHED':
    case 'HOMEWORK_PEDAGOGICAL_APPROVAL_MISSING':
    case 'HOMEWORK_PEDAGOGICAL_APPROVAL_INVALID':
      return de
        ? 'Mindestens eine Aufgabe passt nicht sicher zum belegten Unterrichtsstoff. Die pädagogische Prüfung hat die Verteilung verhindert.'
        : uk ? 'Одне або кілька завдань не підтверджено матеріалом уроку. Педагогічна перевірка зупинила призначення.' : 'Одно или несколько заданий не подтверждены материалом урока. Педагогическая проверка остановила назначение.';
    case 'REPEATED_EXERCISES':
      return de
        ? 'Die Aufgaben wiederholen sich innerhalb der Woche. Der Server hat die Veröffentlichung verhindert. Bitte erneut versuchen oder der Schulverwaltung melden.'
        : uk ? 'Завдання занадто схожі на вже створені дні. Сервер зупинив видачу, щоб не призначити повтори. Повторіть створення або повідомте адміністратора.' : 'Задания слишком похожи на уже созданные дни. Сервер остановил выдачу, чтобы не назначить повторы. Повторите создание или сообщите администратору.';
    case 'WORKBOOK_RENDER_VISUAL_RANGE':
      return de ? 'Ungültiger Koordinatenbereich. Gespeicherte PDFs bleiben erhalten.' : uk ? 'Неправильний діапазон координат графіка. Готові PDF збережено.' : 'Неверный диапазон координат графика. Готовые PDF сохранены.';
    case 'WORKBOOK_RENDER_VISUAL_ROOTS':
      return de ? 'Nullstellen oder Schnittpunkte sind nicht sichtbar. Gespeicherte PDFs bleiben erhalten.' : uk ? 'Не видно коренів або точок перетину графіка. Готові PDF збережено.' : 'Не видны корни или точки пересечения графика. Готовые PDF сохранены.';
    case 'WORKBOOK_RENDER_VISUAL_VALUE':
      return de ? 'Der Funktionswert oder Vergleichspunkt ist nicht darstellbar. Gespeicherte PDFs bleiben erhalten.' : uk ? 'Точка функції або значення порівняння не відображається. Готові PDF збережено.' : 'Точка функции или значение сравнения не отображается. Готовые PDF сохранены.';
    case 'WORKBOOK_RENDER_VISUAL_PARAMETERS':
      return de ? 'Ungültige Funktionsparameter. Gespeicherte PDFs bleiben erhalten.' : uk ? 'Некоректні параметри функції. Готові PDF збережено.' : 'Некорректные параметры функции. Готовые PDF сохранены.';
    case 'WORKBOOK_RENDER_VISUAL_GEOMETRY':
      return de ? 'Ungültige geometrische Figur. Gespeicherte PDFs bleiben erhalten.' : uk ? 'Некоректна геометрична фігура. Готові PDF збережено.' : 'Некорректная геометрическая фигура. Готовые PDF сохранены.';
    case 'WORKBOOK_RENDER_VISUAL_FRACTION':
      return de ? 'Ungültiges Bruchdiagramm. Gespeicherte PDFs bleiben erhalten.' : uk ? 'Некоректне зображення дробу. Готові PDF збережено.' : 'Некорректное изображение дроби. Готовые PDF сохранены.';
    case 'WORKBOOK_RENDER_VISUAL_DUPLICATE':
      return de ? 'Das grafische Aufgabenmuster wiederholt sich. Gespeicherte PDFs bleiben erhalten.' : uk ? 'Графічна вправа повторюється. Готові PDF збережено.' : 'Графическое упражнение повторяется. Готовые PDF сохранены.';
    case 'WORKBOOK_RENDER_VISUAL_OBJECTIVE':
    case 'WORKBOOK_RENDER_VISUAL_SPEC':
      return de ? 'Die grafische Aufgabe ist nicht darstellbar. Gespeicherte PDFs bleiben erhalten.' : uk ? 'Графічне завдання не пройшло перевірку. Готові PDF збережено.' : 'Графическое задание не прошло проверку. Готовые PDF сохранены.';
    case 'HOMEWORK_JSON_INVALID':
    case 'HOMEWORK_JSON_RENDER_INVALID':
    case 'HOMEWORK_MATH_QA_FAILED':
    case 'PDF_INVALID':
      return de
        ? 'Die erstellten Aufgaben haben die Prüfung nicht bestanden. Es wurden keine neuen Hausaufgaben verteilt. Bitte erneut versuchen.'
        : uk ? 'Створені завдання не пройшли перевірку. Нове домашнє завдання не призначено. Повторіть створення.' : 'Созданные задания не прошли проверку. Новая домашка не назначена. Повторите создание.';
    case 'INTERRUPTED':
      return de
        ? 'Die Erstellung wurde unterbrochen. Mit einem erneuten Versuch werden bereits gespeicherte PDFs weiterverwendet.'
        : uk ? 'Створення перервалося. Під час повторного запуску вже збережені PDF буде використано далі.' : 'Создание прервалось. При повторном запуске уже сохранённые PDF будут использованы дальше.';
    case 'CONFLICT_409':
    case 'STUDENT_CHANGED':
    case 'TEACHER_REVOKED':
    case 'CLASS_CHANGED':
    case 'MEMBERSHIP_CHANGED':
      return de
        ? 'Die Unterrichtsdaten haben sich geändert. Bitte den Unterricht prüfen und die Schulverwaltung informieren, falls der Fehler bleibt.'
        : uk ? 'Дані уроку змінилися. Перевірте картку уроку та зверніться до адміністратора, якщо помилка повторюється.' : 'Данные урока изменились. Проверьте карточку урока и обратитесь к администратору, если ошибка повторяется.';
    default:
      return de
        ? 'Der Server konnte die Hausaufgaben nicht fertigstellen. Bitte erneut versuchen. Wenn der Fehler bleibt, die Schulverwaltung informieren.'
        : uk ? 'Сервер не зміг завершити створення домашнього завдання. Повторіть запуск. Якщо помилка повторюється, зверніться до адміністратора школи.' : 'Сервер не смог завершить создание домашки. Повторите запуск. Если ошибка повторяется, обратитесь к администратору школы.';
  }
}

export function postLessonHomeworkStageMessage(job: PostLessonHomeworkJob, de: boolean, uk = false): string | null {
  const labels = {
    RECIPIENT_SELECTION: de ? 'Empfänger bestimmen' : uk ? 'вибір отримувачів' : 'выбор получателей',
    LESSON_EVIDENCE: de ? 'Unterrichtsmaterialien lesen' : uk ? 'підготовка матеріалів уроку' : 'подготовка материалов урока',
    AI_CONTENT: de ? 'Aufgaben erstellen' : uk ? 'створення завдань' : 'создание заданий',
    CONTENT_VALIDATION: de ? 'Aufgaben prüfen' : uk ? 'перевірка завдань' : 'проверка заданий',
    PDF_RENDER: de ? 'PDF erstellen und prüfen' : uk ? 'створення та перевірка PDF' : 'создание и проверка PDF',
    PDF_STORAGE: de ? 'PDF speichern' : uk ? 'збереження PDF' : 'сохранение PDF',
    PUBLICATION: de ? 'Hausaufgaben zuweisen' : uk ? 'призначення домашнього завдання' : 'назначение домашки',
  };
  const stage = job.stage ? labels[job.stage] : null;
  if (!stage) return null;
  const day = typeof job.dayNumber === 'number' && job.dayNumber > 0
    ? (de ? `, Tag ${job.dayNumber}` : uk ? `, день ${job.dayNumber}` : `, день ${job.dayNumber}`) +
      (job.days ? (de ? ` von ${job.days}` : uk ? ` з ${job.days}` : ` из ${job.days}`) : '')
    : '';
  return `${de ? 'Schritt' : uk ? 'Етап' : 'Этап'}: ${stage}${day}.`;
}
