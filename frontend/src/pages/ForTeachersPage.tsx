import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../auth/AuthContext';
import { homePathForRole } from '../auth/roleRoutes';
import { useProductMode } from '../product/productMode';
import './for-teachers.css';

type Lang = 'ru' | 'de' | 'uk';
type Text = { ru: string; de: string; uk: string };
const T = (ru: string, de: string, uk: string): Text => ({ ru, de, uk });

/** Name of the teacher platform (separate from the Mindcrafti School brand). */
export const PLATFORM_NAME = 'Stundo';

const FEATURES: { icon: string; title: Text; text: Text }[] = [
  { icon: '✎', title: T('Интерактивная доска', 'Interaktives Whiteboard', 'Інтерактивна дошка'),
    text: T('Пишите стилусом на iPad или работайте с компьютера. Ученик видит доску вживую и решает прямо на ней.',
      'Mit dem Stift auf dem iPad oder am Computer. Die Schüler sehen das Board live und rechnen direkt mit.',
      'Пишіть стилусом на iPad або працюйте з комп\'ютера. Учень бачить дошку наживо й розв\'язує прямо на ній.') },
  { icon: '▦', title: T('Домашка по дням', 'Hausaufgaben nach Tagen', 'Домашка за днями'),
    text: T('Назначайте задания на любой день и сколько угодно. Календарь показывает, кто сдал вовремя, кто опоздал, а кто не сдал.',
      'Aufgaben für jeden Tag, so viele Sie möchten. Der Kalender zeigt, wer pünktlich, zu spät oder gar nicht abgegeben hat.',
      'Призначайте завдання на будь-який день і скільки завгодно. Календар показує, хто здав вчасно, хто запізнився, а хто не здав.') },
  { icon: '✓', title: T('ИИ проверяет домашку', 'KI korrigiert Hausaufgaben', 'ШІ перевіряє домашку'),
    text: T('Ученик сдаёт фото решения, а вы видите процент правильных ответов и конкретные ошибки по каждой задаче.',
      'Die Schüler laden ihre Lösung hoch. Sie sehen den Anteil richtiger Antworten und die konkreten Fehler je Aufgabe.',
      'Учень надсилає фото розв\'язку, а ви бачите відсоток правильних відповідей і конкретні помилки в кожній задачі.') },
  { icon: '❏', title: T('Рабочие тетради', 'Arbeitshefte', 'Робочі зошити'),
    text: T('Личная тетрадь под каждого ученика к каждому уроку: на его уровне, по его ошибкам, с решениями для вас.',
      'Ein persönliches Heft für jeden Schüler zu jeder Stunde: auf seinem Niveau, zu seinen Fehlern, mit Lösungen für Sie.',
      'Особистий зошит для кожного учня до кожного уроку: на його рівні, за його помилками, з розв\'язками для вас.') },
  { icon: '◎', title: T('Карта навыков', 'Kompetenzkarte', 'Карта навичок'),
    text: T('Темы месяца по школьной программе и процент освоения по каждой. Видно, что ребёнок уже знает и что осталось.',
      'Die Themen des Monats nach Lehrplan mit Fortschritt je Thema. Sie sehen, was sitzt und was noch fehlt.',
      'Теми місяця за шкільною програмою та відсоток засвоєння кожної. Видно, що дитина вже знає і що залишилося.') },
  { icon: '♪', title: T('Транскрипция и анализ урока', 'Transkript und Stundenanalyse', 'Транскрипція та аналіз уроку'),
    text: T('Урок записывается в текст, а ИИ выделяет, что прошли, что получилось и где были трудности.',
      'Die Stunde wird verschriftlicht. Die KI fasst zusammen, was behandelt wurde, was klappte und wo es hakte.',
      'Урок записується в текст, а ШІ виділяє, що пройшли, що вдалося і де були труднощі.') },
  { icon: '✉', title: T('Отчёты родителям', 'Berichte an Eltern', 'Звіти батькам'),
    text: T('Готовый отчёт после урока. Вы читаете, правите при желании и отправляете одним нажатием.',
      'Nach der Stunde liegt der Bericht bereit. Sie lesen, passen an und senden mit einem Klick.',
      'Готовий звіт після уроку. Ви читаєте, за бажанням виправляєте й надсилаєте одним натисканням.') },
  { icon: '⌂', title: T('Кабинет родителя', 'Elternbereich', 'Кабінет батьків'),
    text: T('Родитель видит расписание, домашку и прогресс ребёнка, не спрашивая вас в мессенджере каждый вечер.',
      'Eltern sehen Termine, Hausaufgaben und Fortschritt, ohne Sie jeden Abend per Messenger zu fragen.',
      'Батьки бачать розклад, домашку та прогрес дитини, не питаючи вас у месенджері щовечора.') },
];

type Cell = boolean;
const ROWS: { name: Text; plans: [Cell, Cell, Cell] }[] = [
  { name: T('Интерактивная доска', 'Interaktives Whiteboard', 'Інтерактивна дошка'), plans: [true, true, true] },
  { name: T('Индивидуальные и групповые уроки', 'Einzel- und Gruppenunterricht', 'Індивідуальні та групові уроки'), plans: [true, true, true] },
  { name: T('Назначение домашних заданий', 'Hausaufgaben vergeben', 'Призначення домашніх завдань'), plans: [true, true, true] },
  { name: T('Личный кабинет родителя', 'Elternbereich', 'Особистий кабінет батьків'), plans: [true, true, true] },
  { name: T('Ручные отчёты родителям', 'Elternberichte von Hand', 'Ручні звіти батькам'), plans: [true, true, true] },
  { name: T('Транскрипция уроков', 'Transkript der Stunden', 'Транскрипція уроків'), plans: [false, true, true] },
  { name: T('Анализ уроков', 'Stundenanalyse', 'Аналіз уроків'), plans: [false, true, true] },
  { name: T('Генерация и проверка домашки', 'Hausaufgaben erstellen und korrigieren', 'Генерація та перевірка домашки'), plans: [false, true, true] },
  { name: T('Автоматические отчёты родителям', 'Automatische Elternberichte', 'Автоматичні звіти батькам'), plans: [false, true, true] },
  { name: T('Автоматическая карта навыков', 'Automatische Kompetenzkarte', 'Автоматична карта навичок'), plans: [false, true, true] },
  { name: T('Генерация рабочих тетрадей', 'Arbeitshefte erstellen', 'Генерація робочих зошитів'), plans: [false, false, true] },
  { name: T('Персональная подготовка уроков', 'Persönliche Stundenvorbereitung', 'Персональна підготовка уроків'), plans: [false, false, true] },
  { name: T('Подготовка к экзаменам', 'Prüfungsvorbereitung', 'Підготовка до іспитів'), plans: [false, false, true] },
  { name: T('Kolyn AI', 'Kolyn AI', 'Kolyn AI'), plans: [false, false, true] },
];

const PLANS: { name: string; price: string; lead: Text; points: Text[]; featured?: boolean }[] = [
  { name: 'Basic', price: '9,90', lead: T('Удобное рабочее пространство', 'Ein aufgeräumter Arbeitsplatz', 'Зручний робочий простір'),
    points: [T('Доска, уроки и группы', 'Board, Stunden und Gruppen', 'Дошка, уроки та групи'), T('Домашка и календарь сдачи', 'Hausaufgaben mit Abgabekalender', 'Домашка й календар здачі'),
      T('Кабинет родителя и ручные отчёты', 'Elternbereich und Berichte von Hand', 'Кабінет батьків і ручні звіти')] },
  { name: 'Smart', price: '29', featured: true, lead: T('Вся работа после урока делается сама', 'Alles nach der Stunde läuft automatisch', 'Уся робота після уроку робиться сама'),
    points: [T('Всё из Basic', 'Alles aus Basic', 'Усе з Basic'), T('Транскрипция и анализ уроков', 'Transkript und Stundenanalyse', 'Транскрипція та аналіз уроків'),
      T('ИИ создаёт и проверяет домашку', 'KI erstellt und korrigiert Hausaufgaben', 'ШІ створює й перевіряє домашку'), T('Автоматические отчёты и карта навыков', 'Automatische Berichte und Kompetenzkarte', 'Автоматичні звіти й карта навичок')] },
  { name: 'Pro', price: '49', lead: T('Автоматизация до и после урока', 'Automatisiert vor und nach der Stunde', 'Автоматизація до і після уроку'),
    points: [T('Всё из Smart', 'Alles aus Smart', 'Усе зі Smart'), T('Рабочие тетради под каждого ученика', 'Arbeitshefte für jeden Schüler', 'Робочі зошити для кожного учня'),
      T('Персональная подготовка уроков', 'Persönliche Stundenvorbereitung', 'Персональна підготовка уроків'), T('Подготовка к экзаменам и Kolyn AI', 'Prüfungsvorbereitung und Kolyn AI', 'Підготовка до іспитів і Kolyn AI')] },
];

const PROS: Text[] = [
  T('Всё в одном месте: урок, домашка, проверка, тетради и родители. Не нужно пять разных сервисов.', 'Alles an einem Ort: Stunde, Hausaufgaben, Korrektur, Hefte und Eltern. Keine fünf verschiedenen Dienste.', 'Усе в одному місці: урок, домашка, перевірка, зошити та батьки. Не потрібно п\'ять різних сервісів.'),
  T('Экономия времени каждый день: проверка домашки и отчёты больше не отнимают вечера.', 'Jeden Tag Zeit gespart: Korrektur und Berichte kosten keine Abende mehr.', 'Економія часу щодня: перевірка домашки та звіти більше не забирають вечорів.'),
  T('Вы видите каждого ученика: процент правильных ответов, повторяющиеся ошибки, что сдано и что нет.', 'Sie sehen jeden Schüler: Trefferquote, wiederkehrende Fehler, was abgegeben ist und was nicht.', 'Ви бачите кожного учня: відсоток правильних відповідей, повторювані помилки, що здано, а що ні.'),
  T('Родители видят результат, и ваши занятия выглядят профессиональнее и ценнее.', 'Eltern sehen Ergebnisse, und Ihr Unterricht wirkt professioneller und wertvoller.', 'Батьки бачать результат, і ваші заняття виглядають професійніше та цінніше.'),
  T('ИИ работает на вас, а последнее слово всегда за вами: любую проверку и отчёт можно поправить.', 'Die KI arbeitet für Sie, das letzte Wort haben Sie: jede Korrektur und jeder Bericht lässt sich anpassen.', 'ШІ працює на вас, а останнє слово завжди за вами: будь-яку перевірку та звіт можна виправити.'),
];
const CONS: Text[] = [
  T('Уроки ведутся с iPad или компьютера. С телефона вести урок неудобно, и мы это не поддерживаем.', 'Unterrichtet wird am iPad oder Computer. Am Handy ist das unpraktisch und wird nicht unterstützt.', 'Уроки проводяться з iPad або комп\'ютера. З телефона вести урок незручно, і ми це не підтримуємо.'),
  T('ИИ иногда ошибается, особенно с неразборчивым почерком. Поэтому результаты проверки можно исправить вручную.', 'Die KI irrt sich manchmal, vor allem bei unleserlicher Schrift. Deshalb lassen sich Ergebnisse von Hand korrigieren.', 'ШІ іноді помиляється, особливо з нерозбірливим почерком. Тому результати перевірки можна виправити вручну.'),
  T('Нужен стабильный интернет у вас и у ученика.', 'Sie und Ihre Schüler brauchen eine stabile Internetverbindung.', 'Потрібен стабільний інтернет у вас і в учня.'),
  T('Платформа молодая: часть функций ещё в пилоте и быстро меняется по отзывам преподавателей.', 'Die Plattform ist jung: einige Funktionen sind noch im Pilotbetrieb und ändern sich schnell nach Lehrer-Feedback.', 'Платформа молода: частина функцій ще в пілоті й швидко змінюється за відгуками вчителів.'),
];

const PARENT_GETS: Text[] = [
  T('Что ребёнок изучал на уроке', 'Was in der Stunde behandelt wurde', 'Що дитина вивчала на уроці'),
  T('Что понял и с чем были трудности', 'Was verstanden wurde und wo es schwierig war', 'Що зрозуміла і з чим були труднощі'),
  T('Какие домашние задания выполнил', 'Welche Hausaufgaben erledigt wurden', 'Які домашні завдання виконала'),
  T('Какие навыки улучшились', 'Welche Kompetenzen besser geworden sind', 'Які навички покращилися'),
  T('Насколько готов к контрольной', 'Wie gut die Vorbereitung auf die Klassenarbeit steht', 'Наскільки готова до контрольної'),
  T('Над чем работать дальше', 'Woran als Nächstes gearbeitet wird', 'Над чим працювати далі'),
];

const FAQ: { q: Text; a: Text }[] = [
  { q: T('Нужно ли что-то устанавливать?', 'Muss ich etwas installieren?', 'Чи потрібно щось встановлювати?'),
    a: T(`Нет. ${PLATFORM_NAME} открывается в браузере на iPad и компьютере. Ученик заходит по ссылке.`, `Nein. ${PLATFORM_NAME} läuft im Browser auf iPad und Computer. Schüler kommen per Link dazu.`, `Ні. ${PLATFORM_NAME} відкривається в браузері на iPad і комп'ютері. Учень заходить за посиланням.`) },
  { q: T('Кто проверяет домашку: ИИ или я?', 'Wer korrigiert: die KI oder ich?', 'Хто перевіряє домашку: ШІ чи я?'),
    a: T('ИИ проверяет сразу после сдачи и считает процент правильных ответов. Вы видите все ошибки и можете исправить результат вручную.', 'Die KI korrigiert direkt nach der Abgabe und berechnet die Trefferquote. Sie sehen alle Fehler und können das Ergebnis von Hand ändern.', 'ШІ перевіряє одразу після здачі й рахує відсоток правильних відповідей. Ви бачите всі помилки й можете виправити результат вручну.') },
  { q: T('Можно ли отредактировать отчёт перед отправкой родителям?', 'Kann ich den Bericht vor dem Versand bearbeiten?', 'Чи можна відредагувати звіт перед надсиланням батькам?'),
    a: T('Да. Отчёт сначала приходит вам, вы читаете, правите и только потом отправляете.', 'Ja. Der Bericht kommt zuerst zu Ihnen. Sie lesen, ändern und senden erst dann.', 'Так. Звіт спочатку приходить вам, ви читаєте, виправляєте і лише потім надсилаєте.') },
  { q: T('Подходит для групповых занятий?', 'Geht das auch mit Gruppen?', 'Чи підходить для групових занять?'),
    a: T('Да. В группе у каждого ученика своя статистика, своя домашка и своя рабочая тетрадь.', 'Ja. In der Gruppe hat jeder Schüler eigene Statistik, eigene Hausaufgaben und ein eigenes Arbeitsheft.', 'Так. У групі в кожного учня своя статистика, своя домашка і свій робочий зошит.') },
  { q: T('Можно ли сменить тариф?', 'Kann ich den Tarif wechseln?', 'Чи можна змінити тариф?'),
    a: T('Да, в любой момент. Начните с Basic и переходите на Smart или Pro, когда понадобится автоматизация.', 'Ja, jederzeit. Starten Sie mit Basic und wechseln Sie zu Smart oder Pro, wenn Sie Automatisierung brauchen.', 'Так, у будь-який момент. Почніть з Basic і переходьте на Smart або Pro, коли знадобиться автоматизація.') },
];

/** Public sales page for independent teachers: what Stundo does, honest pros and cons, plans. */
export default function ForTeachersPage() {
  const { language } = useI18n();
  const [lang, setLang] = useState<Lang>(language === 'DE' ? 'de' : language === 'UK' ? 'uk' : 'ru');
  const t = (text: Text) => text[lang];
  const tr = (ru: string, de: string, uk: string) => (lang === 'de' ? de : lang === 'uk' ? uk : ru);
  // A signed-in visitor gets one button straight into the cabinet instead of the sign-in link.
  const { user } = useAuth();
  const cabinet = user ? homePathForRole(user.role) : null;
  // Self sign-up exists only on Stundo; on the school site the page keeps its demo buttons.
  const signup = useProductMode() === 'STUNDO';
  const tryFree = tr('Попробовать бесплатно', 'Kostenlos testen', 'Спробувати безкоштовно');
  const cabinetLabel = user?.role === 'TEACHER'
    ? tr('К ученикам', 'Zu den Schülern', 'До учнів')
    : tr('Открыть платформу', 'Plattform öffnen', 'Відкрити платформу');

  useEffect(() => {
    const title = document.title;
    document.title = tr(`${PLATFORM_NAME} для преподавателей`, `${PLATFORM_NAME} für Lehrkräfte`, `${PLATFORM_NAME} для вчителів`);
    // Prices are still being tested: keep the page out of search engines for now.
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);
    return () => { document.title = title; robots.remove(); };
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="ft">
    <header className="ft-nav">
      <a className="ft-brand" href="#top"><span className="ft-logo" aria-hidden="true">S</span><span>{PLATFORM_NAME}</span></a>
      <nav aria-label={tr('Разделы', 'Bereiche', 'Розділи')}>
        <a href="#features">{tr('Возможности', 'Funktionen', 'Можливості')}</a>
        <a href="#how">{tr('Как это работает', 'So funktioniert es', 'Як це працює')}</a>
        <a href="#pricing">{tr('Тарифы', 'Preise', 'Тарифи')}</a>
        <a href="#faq">{tr('Вопросы', 'Fragen', 'Запитання')}</a>
      </nav>
      <div className="ft-nav__end">
        <div className="ft-lang" role="group" aria-label={tr('Язык', 'Sprache', 'Мова')}>
          <button type="button" aria-pressed={lang === 'ru'} onClick={() => setLang('ru')}>RU</button>
          <button type="button" aria-pressed={lang === 'uk'} onClick={() => setLang('uk')}>UK</button>
          <button type="button" aria-pressed={lang === 'de'} onClick={() => setLang('de')}>DE</button>
        </div>
        {cabinet
          ? <Link className="ft-btn ft-btn--primary ft-btn--nav" to={cabinet}>{cabinetLabel}</Link>
          : <>
            <Link className="ft-link" to="/login">{tr('Войти', 'Anmelden', 'Увійти')}</Link>
            {signup && <Link className="ft-btn ft-btn--primary ft-btn--nav" to="/register">{tryFree}</Link>}
          </>}
      </div>
    </header>

    <main id="top">
      <section className="ft-hero">
        <div className="ft-hero__text">
          <p className="ft-kicker">{tr('Для репетиторов и преподавателей', 'Für Nachhilfe- und Lehrkräfte', 'Для репетиторів і вчителів')}</p>
          <h1>{tr('Урок, домашка и отчёт родителям. В одном месте.', 'Stunde, Hausaufgaben und Elternbericht. An einem Ort.', 'Урок, домашка та звіт батькам. В одному місці.')}</h1>
          <p className="ft-lead">{tr(`${PLATFORM_NAME} берёт на себя всё, что вокруг урока: доску, домашние задания, проверку, рабочие тетради и отчёты. А вы просто учите.`,
            `${PLATFORM_NAME} übernimmt alles rund um die Stunde: Board, Hausaufgaben, Korrektur, Arbeitshefte und Berichte. Sie unterrichten einfach.`,
            `${PLATFORM_NAME} бере на себе все, що навколо уроку: дошку, домашні завдання, перевірку, робочі зошити та звіти. А ви просто навчаєте.`)}</p>
          <div className="ft-actions">
            {cabinet
              ? <Link className="ft-btn ft-btn--primary" to={cabinet}>{cabinetLabel}</Link>
              : signup
                ? <Link className="ft-btn ft-btn--primary" to="/register">{tryFree}</Link>
                : <a className="ft-btn ft-btn--primary" href="#pricing">{tr('Выбрать тариф', 'Tarif wählen', 'Вибрати тариф')}</a>}
            <a className="ft-btn" href="#how">{tr('Как это работает', 'So funktioniert es', 'Як це працює')}</a>
          </div>
          <p className="ft-note">{tr('Работает в браузере на iPad и компьютере', 'Läuft im Browser auf iPad und Computer', 'Працює в браузері на iPad і комп\'ютері')}</p>
        </div>
        <HeroMockup tr={tr} />
      </section>

      <section className="ft-section" id="features">
        <h2>{tr('Всё, что нужно для занятий', 'Alles, was Ihr Unterricht braucht', 'Усе, що потрібно для занять')}</h2>
        <p className="ft-sub">{tr('Одна платформа вместо доски, мессенджера, папок с PDF и таблиц с оценками.', 'Eine Plattform statt Whiteboard, Messenger, PDF-Ordnern und Notentabellen.', 'Одна платформа замість дошки, месенджера, папок із PDF і таблиць з оцінками.')}</p>
        <div className="ft-grid">
          {FEATURES.map(feature => <article key={feature.title.ru} className="ft-card">
            <span className="ft-card__icon" aria-hidden="true">{feature.icon}</span>
            <h3>{t(feature.title)}</h3>
            <p>{t(feature.text)}</p>
          </article>)}
        </div>
      </section>

      <section className="ft-section ft-section--soft" id="how">
        <h2>{tr('До, во время и после урока', 'Vor, während und nach der Stunde', 'До, під час і після уроку')}</h2>
        <div className="ft-steps">
          <Step n="1" title={tr('До урока', 'Vor der Stunde', 'До уроку')}>
            {tr(`${PLATFORM_NAME} собирает ошибки ученика из домашки и готовит личную рабочую тетрадь к уроку. Вы открываете урок, и всё уже на месте.`,
              `${PLATFORM_NAME} sammelt die Fehler aus den Hausaufgaben und bereitet ein persönliches Arbeitsheft vor. Sie öffnen die Stunde, alles ist da.`,
              `${PLATFORM_NAME} збирає помилки учня з домашки й готує особистий робочий зошит до уроку. Ви відкриваєте урок, і все вже на місці.`)}
          </Step>
          <Step n="2" title={tr('На уроке', 'In der Stunde', 'На уроці')}>
            {tr('Общая доска, тетрадь каждого ученика и статистика группы на одном экране. Урок записывается в текст.',
              'Gemeinsames Board, das Heft jedes Schülers und die Gruppenstatistik auf einem Bildschirm. Die Stunde wird mitgeschrieben.',
              'Спільна дошка, зошит кожного учня та статистика групи на одному екрані. Урок записується в текст.')}
          </Step>
          <Step n="3" title={tr('После урока', 'Nach der Stunde', 'Після уроку')}>
            {tr('Домашка назначается на нужные дни, ИИ проверяет сданные работы, а родитель получает понятный отчёт.',
              'Hausaufgaben gehen auf die gewünschten Tage, die KI korrigiert die Abgaben und die Eltern bekommen einen klaren Bericht.',
              'Домашка призначається на потрібні дні, ШІ перевіряє здані роботи, а батьки отримують зрозумілий звіт.')}
          </Step>
        </div>
      </section>

      <section className="ft-section ft-parents">
        <div>
          <h2>{tr('Родители получают отчёт автоматически', 'Eltern bekommen den Bericht automatisch', 'Батьки отримують звіт автоматично')}</h2>
          <p className="ft-sub">{tr('Для вас это экономия времени, для родителей прозрачность. Отчёт сначала приходит вам: вы проверяете и правите перед отправкой.',
            'Für Sie gesparte Zeit, für Eltern Transparenz. Der Bericht kommt zuerst zu Ihnen: Sie prüfen und ändern vor dem Versand.',
            'Для вас це економія часу, для батьків прозорість. Звіт спочатку приходить вам: ви перевіряєте й виправляєте перед надсиланням.')}</p>
          <ul className="ft-checks">{PARENT_GETS.map(item => <li key={item.ru}>{t(item)}</li>)}</ul>
        </div>
        <div className="ft-report" aria-hidden="true">
          <p className="ft-report__head"><strong>{tr('Отчёт за урок', 'Bericht zur Stunde', 'Звіт за урок')}</strong><span>{tr('черновик', 'Entwurf', 'чернетка')}</span></p>
          <p className="ft-report__topic">{tr('Тема: умножение дробей', 'Thema: Brüche multiplizieren', 'Тема: множення дробів')}</p>
          <div className="ft-report__row"><span>{tr('Понял', 'Verstanden', 'Зрозумів')}</span><b className="ok">{tr('правило умножения', 'Multiplikationsregel', 'правило множення')}</b></div>
          <div className="ft-report__row"><span>{tr('Трудности', 'Schwierig', 'Труднощі')}</span><b className="warn">{tr('сокращение', 'Kürzen', 'скорочення')}</b></div>
          <div className="ft-report__row"><span>{tr('Домашка', 'Hausaufgaben', 'Домашка')}</span><b>{tr('5 из 6 сдано', '5 von 6 abgegeben', '5 з 6 здано')}</b></div>
          <div className="ft-report__row"><span>{tr('Правильные ответы', 'Richtige Antworten', 'Правильні відповіді')}</span><b className="ok">84%</b></div>
          <div className="ft-report__actions"><span>{tr('Изменить', 'Ändern', 'Змінити')}</span><span className="send">{tr('Отправить', 'Senden', 'Надіслати')}</span></div>
        </div>
      </section>

      <section className="ft-section" id="honest">
        <h2>{tr('Честно о плюсах и минусах', 'Ehrlich: Vorteile und Grenzen', 'Чесно про плюси й мінуси')}</h2>
        <div className="ft-honest">
          <div className="ft-honest__col ft-honest__col--pro">
            <h3>{tr('Плюсы', 'Vorteile', 'Плюси')}</h3>
            <ul>{PROS.map(item => <li key={item.ru}>{t(item)}</li>)}</ul>
          </div>
          <div className="ft-honest__col ft-honest__col--con">
            <h3>{tr('Минусы и ограничения', 'Grenzen', 'Мінуси та обмеження')}</h3>
            <ul>{CONS.map(item => <li key={item.ru}>{t(item)}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="ft-section ft-section--soft" id="pricing">
        <h2>{tr('Тарифы', 'Preise', 'Тарифи')}</h2>
        <p className="ft-sub">{tr('Цена в месяц за одного преподавателя. Тариф можно сменить в любой момент.', 'Preis pro Monat und Lehrkraft. Der Tarif lässt sich jederzeit wechseln.', 'Ціна на місяць за одного вчителя. Тариф можна змінити будь-коли.')}</p>
        <div className="ft-plans">
          {PLANS.map(plan => <article key={plan.name} className={plan.featured ? 'ft-plan ft-plan--featured' : 'ft-plan'}>
            {plan.featured && <span className="ft-plan__badge">{tr('Популярный', 'Beliebt', 'Популярний')}</span>}
            <h3>{plan.name}</h3>
            <p className="ft-plan__lead">{t(plan.lead)}</p>
            <p className="ft-plan__price"><strong>{plan.price} €</strong><span>/ {tr('месяц', 'Monat', 'місяць')}</span></p>
            <ul>{plan.points.map(point => <li key={point.ru}>{t(point)}</li>)}</ul>
            {signup && !user
              ? <Link className={plan.featured ? 'ft-btn ft-btn--primary' : 'ft-btn'} to="/register">{tryFree}</Link>
              : <a className={plan.featured ? 'ft-btn ft-btn--primary' : 'ft-btn'} href="#contact">{tr('Выбрать', 'Auswählen', 'Вибрати')} {plan.name}</a>}
          </article>)}
        </div>
        <div className="ft-table-wrap">
          <table className="ft-table">
            <caption>{tr('Сравнение тарифов', 'Tarife im Vergleich', 'Порівняння тарифів')}</caption>
            <thead><tr><th scope="col">{tr('Функция', 'Funktion', 'Функція')}</th><th scope="col">Basic</th><th scope="col">Smart</th><th scope="col">Pro</th></tr></thead>
            <tbody>{ROWS.map(row => <tr key={row.name.ru}><th scope="row">{t(row.name)}</th>
              {row.plans.map((on, index) => <td key={index}>{on
                ? <span className="ft-yes" aria-label={tr('есть', 'enthalten', 'є')}>✓</span>
                : <span className="ft-no" aria-label={tr('нет', 'nicht enthalten', 'немає')}>·</span>}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="ft-section" id="faq">
        <h2>{tr('Частые вопросы', 'Häufige Fragen', 'Часті запитання')}</h2>
        <div className="ft-faq">{FAQ.map(item => <details key={item.q.ru}><summary>{t(item.q)}</summary><p>{t(item.a)}</p></details>)}</div>
      </section>

      <section className="ft-cta" id="contact">
        <h2>{tr(`Попробуйте ${PLATFORM_NAME} на своих учениках`, `Testen Sie ${PLATFORM_NAME} mit Ihren Schülern`, `Спробуйте ${PLATFORM_NAME} на своїх учнях`)}</h2>
        <p>{tr('Покажем платформу на живом примере и поможем перенести ваших учеников.', 'Wir zeigen die Plattform an einem echten Beispiel und helfen beim Umzug Ihrer Schüler.', 'Покажемо платформу на живому прикладі й допоможемо перенести ваших учнів.')}</p>
        <a className="ft-btn ft-btn--light" href={CONTACT_URL}>{tr('Записаться на демо', 'Demo vereinbaren', 'Записатися на демо')}</a>
      </section>
    </main>

    <footer className="ft-footer">
      <span>© {new Date().getFullYear()} {PLATFORM_NAME}</span>
      <Link to="/login">{tr('Вход для преподавателей', 'Login für Lehrkräfte', 'Вхід для вчителів')}</Link>
    </footer>
  </div>;
}

/** Where the demo button leads. Set to the school's real contact before the page is announced. */
const CONTACT_URL = '#contact';

function Step({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return <article className="ft-step"><span className="ft-step__n">{n}</span><h3>{title}</h3><p>{children}</p></article>;
}

/** A drawn sketch of the lesson screen (no real pupil data). */
function HeroMockup({ tr }: { tr: (ru: string, de: string, uk: string) => string }) {
  const days = [1, 1, 1, 0, 1, 2, 1, 1, 1, 1, 0, 1, 1, 1];
  return <div className="ft-mock" aria-hidden="true">
    <div className="ft-mock__bar"><span /><span /><span /><b>{tr('Урок · Группа 2', 'Stunde · Gruppe 2', 'Урок · Група 2')}</b></div>
    <div className="ft-mock__body">
      <div className="ft-mock__board">
        <p className="ft-mock__task">3/4 · 2/9 = ?</p>
        <p className="ft-mock__ink">= (3·2) / (4·9)<br />= 6/36</p>
        <p className="ft-mock__answer">= 1/6</p>
      </div>
      <div className="ft-mock__side">
        <div className="ft-mock__card">
          <span>{tr('Правильные ответы', 'Richtige Antworten', 'Правильні відповіді')}</span>
          <strong>84%</strong>
          <div className="ft-mock__meter"><i style={{ width: '84%' }} /></div>
        </div>
        <div className="ft-mock__card">
          <span>{tr('Домашка за месяц', 'Hausaufgaben im Monat', 'Домашка за місяць')}</span>
          <div className="ft-mock__days">{days.map((d, i) => <i key={i} data-s={d} />)}</div>
        </div>
        <div className="ft-mock__card">
          <span>{tr('Ошибки из домашки', 'Fehler aus Hausaufgaben', 'Помилки з домашки')}</span>
          <p>{tr('Минус перед скобкой', 'Minus vor der Klammer', 'Мінус перед дужкою')}</p>
          <p>{tr('Сокращение дробей', 'Brüche kürzen', 'Скорочення дробів')}</p>
        </div>
      </div>
    </div>
  </div>;
}
