import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../auth/AuthContext';
import { homePathForRole } from '../auth/roleRoutes';
import './for-teachers.css';

type Lang = 'ru' | 'de' | 'uk';
type Text = { ru: string; de: string; uk: string };
const T = (ru: string, de: string, uk: string): Text => ({ ru, de, uk });

/** Price of the one plan, in euro a month. */
const PRICE = '19,90';

const FEATURES: { icon: string; title: Text; text: Text }[] = [
  { icon: '✎', title: T('Интерактивная доска', 'Interaktives Whiteboard', 'Інтерактивна дошка'),
    text: T('Пишите стилусом на iPad или работайте с компьютера. Ученик видит доску вживую и решает прямо на ней.',
      'Mit dem Stift auf dem iPad oder am Computer. Die Schüler sehen das Board live und rechnen direkt mit.',
      'Пишіть стилусом на iPad або працюйте з комп\'ютера. Учень бачить дошку наживо й розв\'язує прямо на ній.') },
  { icon: '▶', title: T('Онлайн-урок в браузере', 'Online-Stunde im Browser', 'Онлайн-урок у браузері'),
    text: T('Видео, звук и доска на одном экране. Ученик заходит по ссылке, устанавливать ничего не нужно.',
      'Video, Ton und Board auf einem Bildschirm. Die Schüler kommen per Link dazu, ohne Installation.',
      'Відео, звук і дошка на одному екрані. Учень заходить за посиланням, встановлювати нічого не потрібно.') },
  { icon: '❏', title: T('Рабочая тетрадь на доске', 'Arbeitsheft auf dem Board', 'Робочий зошит на дошці'),
    text: T('Загрузите свой PDF, и он откроется на доске. Вы и ученик пишете прямо по страницам, решения хранятся отдельно и видны только вам.',
      'Laden Sie Ihr PDF hoch, es öffnet sich auf dem Board. Sie und Ihre Schüler schreiben direkt auf den Seiten, die Lösungen liegen getrennt und nur für Sie sichtbar.',
      'Завантажте свій PDF, і він відкриється на дошці. Ви й учень пишете прямо на сторінках, розв\'язки зберігаються окремо й видимі лише вам.') },
  { icon: '▦', title: T('Домашка по дням', 'Hausaufgaben nach Tagen', 'Домашка за днями'),
    text: T('Назначайте задания на нужные дни. Ученик сдаёт решение, а вы видите, что сдано вовремя, что с опозданием и что не сдано.',
      'Vergeben Sie Aufgaben für die gewünschten Tage. Die Schüler geben ab, und Sie sehen, was pünktlich, zu spät oder gar nicht kam.',
      'Призначайте завдання на потрібні дні. Учень здає розв\'язок, а ви бачите, що здано вчасно, що із запізненням і що не здано.') },
  { icon: '☰', title: T('Ученики и группы', 'Schüler und Gruppen', 'Учні та групи'),
    text: T('Индивидуальные и групповые занятия. У каждого ученика свой вход, своя домашка и своя история уроков.',
      'Einzel- und Gruppenunterricht. Jeder Schüler hat einen eigenen Zugang, eigene Hausaufgaben und eine eigene Stundenhistorie.',
      'Індивідуальні та групові заняття. У кожного учня свій вхід, своя домашка і своя історія уроків.') },
  { icon: '◷', title: T('Расписание и история', 'Stundenplan und Historie', 'Розклад та історія'),
    text: T('Календарь уроков на неделю и месяц. Прошедшие уроки остаются с доской и тетрадью, к ним можно вернуться.',
      'Kalender für Woche und Monat. Vergangene Stunden bleiben mit Board und Heft erhalten, Sie können jederzeit zurück.',
      'Календар уроків на тиждень і місяць. Проведені уроки залишаються з дошкою та зошитом, до них можна повернутися.') },
];

const PROS: Text[] = [
  T('Всё для урока в одном месте: доска, видео, тетрадь, домашка и расписание.', 'Alles für die Stunde an einem Ort: Board, Video, Heft, Hausaufgaben und Stundenplan.', 'Усе для уроку в одному місці: дошка, відео, зошит, домашка й розклад.'),
  T('Ничего не нужно устанавливать ни вам, ни ученику.', 'Weder Sie noch Ihre Schüler müssen etwas installieren.', 'Нічого не потрібно встановлювати ні вам, ні учневі.'),
  T('Одна понятная цена без доплат за учеников и уроки.', 'Ein klarer Preis ohne Aufschläge für Schüler oder Stunden.', 'Одна зрозуміла ціна без доплат за учнів та уроки.'),
  T('Первый месяц бесплатно и без карты: можно спокойно попробовать на своих учениках.', 'Der erste Monat ist kostenlos und ohne Karte: in Ruhe mit den eigenen Schülern testen.', 'Перший місяць безкоштовно й без картки: можна спокійно спробувати на своїх учнях.'),
];
const CONS: Text[] = [
  T('Уроки ведутся с iPad или компьютера. С телефона вести урок неудобно, и мы это не поддерживаем.', 'Unterrichtet wird am iPad oder Computer. Am Handy ist das unpraktisch und wird nicht unterstützt.', 'Уроки проводяться з iPad або комп\'ютера. З телефона вести урок незручно, і ми це не підтримуємо.'),
  T('Это базовая версия: задания и тетради вы готовите сами, домашку проверяете сами.', 'Das ist die Basisversion: Aufgaben und Hefte bereiten Sie selbst vor, Hausaufgaben korrigieren Sie selbst.', 'Це базова версія: завдання й зошити ви готуєте самі, домашку перевіряєте самі.'),
  T('Кабинета для родителей пока нет.', 'Einen Elternbereich gibt es noch nicht.', 'Кабінету для батьків поки немає.'),
  T('Нужен стабильный интернет у вас и у ученика.', 'Sie und Ihre Schüler brauchen eine stabile Internetverbindung.', 'Потрібен стабільний інтернет у вас і в учня.'),
];

const PLAN_POINTS: Text[] = [
  T('Доска и онлайн-уроки', 'Board und Online-Stunden', 'Дошка та онлайн-уроки'),
  T('Ученики и группы без ограничений', 'Schüler und Gruppen ohne Limit', 'Учні та групи без обмежень'),
  T('Рабочие тетради из ваших PDF', 'Arbeitshefte aus Ihren PDFs', 'Робочі зошити з ваших PDF'),
  T('Домашка по дням и история уроков', 'Hausaufgaben nach Tagen und Stundenhistorie', 'Домашка за днями та історія уроків'),
];

const FAQ: { q: Text; a: Text }[] = [
  { q: T('Нужно ли что-то устанавливать?', 'Muss ich etwas installieren?', 'Чи потрібно щось встановлювати?'),
    a: T('Нет. Платформа открывается в браузере на iPad и компьютере. Ученик заходит по ссылке.', 'Nein. Die Plattform läuft im Browser auf iPad und Computer. Schüler kommen per Link dazu.', 'Ні. Платформа відкривається в браузері на iPad і комп\'ютері. Учень заходить за посиланням.') },
  { q: T('Что будет после бесплатного месяца?', 'Was passiert nach dem kostenlosen Monat?', 'Що буде після безкоштовного місяця?'),
    a: T(`Подписка стоит ${PRICE} € в месяц. Карту при регистрации мы не просим, так что сама по себе оплата не спишется.`, `Das Abo kostet ${PRICE} € im Monat. Bei der Registrierung fragen wir nicht nach einer Karte, es wird also nichts von selbst abgebucht.`, `Підписка коштує ${PRICE} € на місяць. Картку під час реєстрації ми не просимо, тож сама по собі оплата не спишеться.`) },
  { q: T('Подходит для групповых занятий?', 'Geht das auch mit Gruppen?', 'Чи підходить для групових занять?'),
    a: T('Да. В группе все работают на общей доске, а домашка у каждого ученика своя.', 'Ja. In der Gruppe arbeiten alle am gemeinsamen Board, und jeder Schüler hat eigene Hausaufgaben.', 'Так. У групі всі працюють на спільній дошці, а домашка в кожного учня своя.') },
  { q: T('Могу ли я использовать свои материалы?', 'Kann ich eigene Materialien nutzen?', 'Чи можу я використовувати свої матеріали?'),
    a: T('Да. Загрузите PDF с заданиями как рабочую тетрадь урока или как домашнее задание.', 'Ja. Laden Sie ein PDF mit Aufgaben als Arbeitsheft der Stunde oder als Hausaufgabe hoch.', 'Так. Завантажте PDF із завданнями як робочий зошит уроку або як домашнє завдання.') },
  { q: T('Нужен ли ученику email?', 'Brauchen Schüler eine E-Mail?', 'Чи потрібен учневі email?'),
    a: T('Нет. Вы создаёте ученика сами, он получает логин и ссылку для входа.', 'Nein. Sie legen den Schüler selbst an, er bekommt einen Login und einen Link.', 'Ні. Ви створюєте учня самі, він отримує логін і посилання для входу.') },
];

/** Public start page of the service for independent teachers: the base mode, one plan, sign-up. */
export default function BasePlatformPage() {
  const { language } = useI18n();
  const [lang, setLang] = useState<Lang>(language === 'DE' ? 'de' : language === 'UK' ? 'uk' : 'ru');
  const t = (text: Text) => text[lang];
  const tr = (ru: string, de: string, uk: string) => (lang === 'de' ? de : lang === 'uk' ? uk : ru);
  // A signed-in visitor gets one button straight into the cabinet instead of sign-up.
  const { user } = useAuth();
  const cabinet = user ? homePathForRole(user.role) : null;
  const cabinetLabel = user?.role === 'TEACHER'
    ? tr('К ученикам', 'Zu den Schülern', 'До учнів')
    : tr('Открыть платформу', 'Plattform öffnen', 'Відкрити платформу');
  const tryFree = tr('Попробовать бесплатно', 'Kostenlos testen', 'Спробувати безкоштовно');
  const action = (className: string) => cabinet
    ? <Link className={className} to={cabinet}>{cabinetLabel}</Link>
    : <Link className={className} to="/register">{tryFree}</Link>;

  useEffect(() => {
    const title = document.title;
    document.title = tr('Платформа для преподавателей', 'Plattform für Lehrkräfte', 'Платформа для вчителів');
    // The price is still being tested: keep the page out of search engines for now.
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);
    return () => { document.title = title; robots.remove(); };
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="ft">
    <header className="ft-nav">
      <a className="ft-brand" href="#top"><span>{tr('Для преподавателей', 'Für Lehrkräfte', 'Для вчителів')}</span></a>
      <nav aria-label={tr('Разделы', 'Bereiche', 'Розділи')}>
        <a href="#features">{tr('Возможности', 'Funktionen', 'Можливості')}</a>
        <a href="#how">{tr('Как это работает', 'So funktioniert es', 'Як це працює')}</a>
        <a href="#pricing">{tr('Цена', 'Preis', 'Ціна')}</a>
        <a href="#faq">{tr('Вопросы', 'Fragen', 'Запитання')}</a>
      </nav>
      <div className="ft-nav__end">
        <div className="ft-lang" role="group" aria-label={tr('Язык', 'Sprache', 'Мова')}>
          <button type="button" aria-pressed={lang === 'ru'} onClick={() => setLang('ru')}>RU</button>
          <button type="button" aria-pressed={lang === 'uk'} onClick={() => setLang('uk')}>UK</button>
          <button type="button" aria-pressed={lang === 'de'} onClick={() => setLang('de')}>DE</button>
        </div>
        {!cabinet && <Link className="ft-link" to="/login">{tr('Войти', 'Anmelden', 'Увійти')}</Link>}
        {action('ft-btn ft-btn--primary ft-btn--nav')}
      </div>
    </header>

    <main id="top">
      <section className="ft-hero">
        <div className="ft-hero__text">
          <p className="ft-kicker">{tr('Для репетиторов и преподавателей', 'Für Nachhilfe- und Lehrkräfte', 'Для репетиторів і вчителів')}</p>
          <h1>{tr('Доска, урок и домашка. В одном месте.', 'Board, Stunde und Hausaufgaben. An einem Ort.', 'Дошка, урок і домашка. В одному місці.')}</h1>
          <p className="ft-lead">{tr('Ведите онлайн-уроки на общей доске, открывайте на ней свои рабочие тетради и задавайте домашку по дням. Ученик заходит по ссылке.',
            'Unterrichten Sie online am gemeinsamen Board, öffnen Sie dort Ihre Arbeitshefte und vergeben Sie Hausaufgaben nach Tagen. Die Schüler kommen per Link dazu.',
            'Проводьте онлайн-уроки на спільній дошці, відкривайте на ній свої робочі зошити й задавайте домашку за днями. Учень заходить за посиланням.')}</p>
          <div className="ft-actions">
            {action('ft-btn ft-btn--primary')}
            <a className="ft-btn" href="#how">{tr('Как это работает', 'So funktioniert es', 'Як це працює')}</a>
          </div>
          <p className="ft-note">{tr('Первый месяц бесплатно, карта не нужна. Работает в браузере на iPad и компьютере.', 'Der erste Monat ist kostenlos, keine Karte nötig. Läuft im Browser auf iPad und Computer.', 'Перший місяць безкоштовно, картка не потрібна. Працює в браузері на iPad і комп\'ютері.')}</p>
        </div>
        <HeroMockup tr={tr} />
      </section>

      <section className="ft-section" id="features">
        <h2>{tr('Всё, что нужно для занятий', 'Alles, was Ihr Unterricht braucht', 'Усе, що потрібно для занять')}</h2>
        <p className="ft-sub">{tr('Одна платформа вместо доски, видеозвонка, папок с PDF и переписки про домашку.', 'Eine Plattform statt Whiteboard, Videoanruf, PDF-Ordnern und Nachrichten zu Hausaufgaben.', 'Одна платформа замість дошки, відеодзвінка, папок із PDF і листування про домашку.')}</p>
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
            {tr('Добавьте ученика или группу, поставьте урок в расписание и загрузите рабочую тетрадь в PDF.',
              'Legen Sie einen Schüler oder eine Gruppe an, tragen Sie die Stunde in den Plan ein und laden Sie das Arbeitsheft als PDF hoch.',
              'Додайте учня або групу, поставте урок у розклад і завантажте робочий зошит у PDF.')}
          </Step>
          <Step n="2" title={tr('На уроке', 'In der Stunde', 'На уроці')}>
            {tr('Откройте доску урока. Видео, общая доска и тетрадь на одном экране, ученик пишет вместе с вами.',
              'Öffnen Sie das Board der Stunde. Video, gemeinsames Board und Heft auf einem Bildschirm, die Schüler schreiben mit.',
              'Відкрийте дошку уроку. Відео, спільна дошка й зошит на одному екрані, учень пише разом із вами.')}
          </Step>
          <Step n="3" title={tr('После урока', 'Nach der Stunde', 'Після уроку')}>
            {tr('Задайте домашку на нужные дни. Ученик сдаёт решение, а урок с доской остаётся в истории.',
              'Vergeben Sie Hausaufgaben für die gewünschten Tage. Die Schüler geben ab, und die Stunde bleibt mit dem Board in der Historie.',
              'Задайте домашку на потрібні дні. Учень здає розв\'язок, а урок із дошкою залишається в історії.')}
          </Step>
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
        <h2>{tr('Одна цена', 'Ein Preis', 'Одна ціна')}</h2>
        <p className="ft-sub">{tr('Цена в месяц за одного преподавателя. Первый месяц бесплатно.', 'Preis pro Monat und Lehrkraft. Der erste Monat ist kostenlos.', 'Ціна на місяць за одного вчителя. Перший місяць безкоштовно.')}</p>
        <div className="ft-plans ft-plans--single">
          <article className="ft-plan ft-plan--featured">
            <h3>{tr('Базовый', 'Basis', 'Базовий')}</h3>
            <p className="ft-plan__lead">{tr('Всё для уроков онлайн', 'Alles für den Online-Unterricht', 'Усе для уроків онлайн')}</p>
            <p className="ft-plan__price"><strong>{PRICE} €</strong><span>/ {tr('месяц', 'Monat', 'місяць')}</span></p>
            <ul>{PLAN_POINTS.map(point => <li key={point.ru}>{t(point)}</li>)}</ul>
            {action('ft-btn ft-btn--primary')}
          </article>
        </div>
      </section>

      <section className="ft-section" id="faq">
        <h2>{tr('Частые вопросы', 'Häufige Fragen', 'Часті запитання')}</h2>
        <div className="ft-faq">{FAQ.map(item => <details key={item.q.ru}><summary>{t(item.q)}</summary><p>{t(item.a)}</p></details>)}</div>
      </section>

      <section className="ft-cta">
        <h2>{tr('Попробуйте платформу на своих учениках', 'Testen Sie die Plattform mit Ihren Schülern', 'Спробуйте платформу на своїх учнях')}</h2>
        <p>{tr('Регистрация занимает минуту. Первый месяц бесплатно, карта не нужна.', 'Die Registrierung dauert eine Minute. Der erste Monat ist kostenlos, keine Karte nötig.', 'Реєстрація займає хвилину. Перший місяць безкоштовно, картка не потрібна.')}</p>
        {action('ft-btn ft-btn--light')}
      </section>
    </main>

    <footer className="ft-footer">
      <span>© {new Date().getFullYear()}</span>
      <Link to="/login">{tr('Вход', 'Login', 'Вхід')}</Link>
    </footer>
  </div>;
}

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
          <span>{tr('Рабочая тетрадь', 'Arbeitsheft', 'Робочий зошит')}</span>
          <p>{tr('Дроби, страница 3 из 8', 'Brüche, Seite 3 von 8', 'Дроби, сторінка 3 з 8')}</p>
        </div>
        <div className="ft-mock__card">
          <span>{tr('Домашка за две недели', 'Hausaufgaben in zwei Wochen', 'Домашка за два тижні')}</span>
          <div className="ft-mock__days">{days.map((d, i) => <i key={i} data-s={d} />)}</div>
        </div>
        <div className="ft-mock__card">
          <span>{tr('На уроке', 'In der Stunde', 'На уроці')}</span>
          <p>{tr('Марк, Анна, Лев', 'Mark, Anna, Lev', 'Марк, Анна, Лев')}</p>
        </div>
      </div>
    </div>
  </div>;
}
