import { useEffect, useState } from 'react';
import { trialLeadsApi, type FunnelAnalytics, type SiteVisit, type TrialLeadStatus } from '../../api/trialLeads';
import '../../trial-leads.css';
import { useI18n } from '../../i18n/I18nContext';

const STATUS_LABELS: Record<TrialLeadStatus, string> = {
  NEW: 'Оставил телефон',
  GRADE_SELECTED: 'Ответил: класс',
  SCHOOL_SELECTED: 'Ответил: школа',
  SUBJECT_SELECTED: 'Ответил: предмет',
  GOAL_SELECTED: 'Ответил: задача',
  PRIORITY_SELECTED: 'Ответил: что важно',
  FORM_COMPLETED: 'Анкета заполнена',
  TEACHER_SELECTED: 'Выбран преподаватель',
  CALENDAR_OPENED: 'Открыл календарь',
  BOOKED: 'Забронирован',
  CONTACTED: 'Связались',
  QUALIFIED_LEAD: 'Квалифицированный лид',
  CONTRACT: 'Контракт',
  NO_RESPONSE: 'Не ответили',
  DECLINED: 'Отказ',
};

const STATUS_LABELS_UK: Record<TrialLeadStatus, string> = {
  NEW: 'Залишив телефон',
  GRADE_SELECTED: 'Відповів: клас',
  SCHOOL_SELECTED: 'Відповів: школа',
  SUBJECT_SELECTED: 'Відповів: предмет',
  GOAL_SELECTED: 'Відповів: завдання',
  PRIORITY_SELECTED: 'Відповів: що важливо',
  FORM_COMPLETED: 'Анкету заповнено',
  TEACHER_SELECTED: 'Обрано вчителя',
  CALENDAR_OPENED: 'Відкрив календар',
  BOOKED: 'Заброньовано',
  CONTACTED: 'Зв’язалися',
  QUALIFIED_LEAD: 'Кваліфікований лід',
  CONTRACT: 'Контракт',
  NO_RESPONSE: 'Не відповіли',
  DECLINED: 'Відмова',
};

const AUTO_REFRESH_MS = 10_000;

export function SiteVisitsPage() {
  const { language } = useI18n();
  const uk = language === 'UK';
  const [visits, setVisits] = useState<SiteVisit[]>([]);
  const [analytics, setAnalytics] = useState<FunnelAnalytics | null>(null);
  const [rangeDays, setRangeDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingVisitId, setDeletingVisitId] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function load({ silent = false }: { silent?: boolean } = {}) {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const { fromDate, toDate } = analyticsRange(rangeDays);
      const [visitsResult, analyticsResult] = await Promise.all([
        trialLeadsApi.listVisits(),
        trialLeadsApi.funnelAnalytics(fromDate, toDate, 50),
      ]);
      setVisits(visitsResult);
      setAnalytics(analyticsResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : (uk ? 'Не вдалося завантажити спроби відвідувачів' : 'Не удалось загрузить попытки посетителей'));
    } finally {
      if (silent) setRefreshing(false);
      else setLoading(false);
    }
  }

  async function deleteVisit(id: string) {
    if (!window.confirm(uk ? 'Видалити це відвідування?' : 'Удалить это посещение?')) return;
    setDeletingVisitId(id);
    setError('');
    try {
      await trialLeadsApi.deleteVisit(id);
      await load({ silent: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : (uk ? 'Не вдалося видалити відвідування' : 'Не удалось удалить посещение'));
    } finally {
      setDeletingVisitId(null);
    }
  }

  useEffect(() => {
    void load();

    const refresh = () => {
      if (document.visibilityState === 'visible') void load({ silent: true });
    };

    const intervalId = window.setInterval(refresh, AUTO_REFRESH_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const onFocus = () => refresh();

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
    };
  }, [rangeDays]);

  return (
    <div className="trial-leads-page">
      <div className="trial-leads-heading">
        <div>
          <p className="trial-leads-eyebrow">{uk ? 'Продажі' : 'Продажи'}</p>
          <h1>{uk ? 'Спроби відвідувачів' : 'Попытки посетителей'}</h1>
          <p>{uk ? 'Кожен унікальний захід на сайт: пристрій, браузер, джерело та останній етап воронки. Якщо людина залишила номер, він прив’язується до спроби.' : 'Каждый уникальный заход на сайт: устройство, браузер, источник и последний этап воронки. Если человек оставил номер, он привязывается к попытке.'}</p>
        </div>
        <div className="trial-lead-actions">
          <button type="button" className="btn" onClick={() => void load({ silent: true })} disabled={loading || refreshing}>
            {refreshing ? (uk ? 'Оновлюємо…' : 'Обновляем…') : (uk ? 'Оновити' : 'Обновить')}
          </button>
        </div>
      </div>

      <div className="funnel-range" aria-label={uk ? 'Період аналітики' : 'Период аналитики'}>
        {[1, 7, 30].map((days) => (
          <button
            key={days}
            type="button"
            className={rangeDays === days ? 'funnel-range__button funnel-range__button--active' : 'funnel-range__button'}
            onClick={() => setRangeDays(days)}
          >
            {days === 1 ? (uk ? 'Сьогодні' : 'Сегодня') : days + (uk ? ' днів' : ' дней')}
          </button>
        ))}
      </div>

      {error && <div className="trial-leads-error">{error}</div>}
      {loading && <div className="trial-leads-empty">{uk ? 'Завантажуємо аналітику…' : 'Загружаем аналитику…'}</div>}

      {!loading && analytics && <FunnelOverview analytics={analytics} uk={uk} />}

      {!loading && <section className="site-visits-panel">
        <div className="site-visits-heading">
          <div>
            <h2>{uk ? 'Останні відвідування' : 'Последние посещения'}</h2>
            <p>{uk ? 'До 200 останніх унікальних сесій.' : 'До 200 последних уникальных сессий.'}</p>
          </div>
          <span>{visits.length}</span>
        </div>

        {visits.length === 0 && <div className="trial-leads-empty">{uk ? 'Поки немає відвідувань.' : 'Пока нет посещений.'}</div>}

        {visits.length > 0 && <div className="site-visits-list">
          {visits.map((visit) => {
            const device = [visit.deviceModel || visit.deviceType, joinVersion(visit.osName, visit.osVersion)].filter(Boolean).join(' · ');
            const browser = joinVersion(visit.browserName, visit.browserVersion);
            const converted = Boolean(visit.leadStatus);

            return <article className="site-visit-card" key={visit.id}>
              <div className="site-visit-card__top">
                <div>
                  <strong>{device || (uk ? 'Невідомий пристрій' : 'Неизвестное устройство')}</strong>
                  <span className={converted ? 'site-visit-result site-visit-result--ok' : 'site-visit-result'}>
                    {visit.leadStatus ? (uk ? STATUS_LABELS_UK : STATUS_LABELS)[visit.leadStatus] : anonymousVisitLabel(visit, uk)}
                  </span>
                </div>
                <div className="site-visit-card__actions">
                  <time>{formatDate(visit.createdAt, uk)}</time>
                  <button
                    type="button"
                    className="btn trial-lead-delete"
                    onClick={() => void deleteVisit(visit.id)}
                    disabled={deletingVisitId === visit.id}
                    aria-label={uk ? 'Видалити відвідування' : 'Удалить посещение'}
                  >
                    {deletingVisitId === visit.id ? (uk ? 'Видаляємо…' : 'Удаляем…') : (uk ? 'Видалити' : 'Удалить')}
                  </button>
                </div>
              </div>

              <div className="site-visit-meta">
                <span><b>{uk ? 'Пристрій:' : 'Устройство:'}</b> {device || '—'}</span>
                <span><b>{uk ? 'Браузер:' : 'Браузер:'}</b> {browser || '—'}</span>
                <span><b>{uk ? 'Екран:' : 'Экран:'}</b> {visit.screenSize || '—'}</span>
                <span><b>{uk ? 'Вікно:' : 'Окно:'}</b> {visit.viewportSize || '—'}</span>
                <span><b>{uk ? 'Мова:' : 'Язык:'}</b> {visit.language || '—'}</span>
                <span><b>{uk ? 'Сторінка:' : 'Страница:'}</b> {visit.path || '/'}</span>
                <span><b>{uk ? 'Джерело:' : 'Источник:'}</b> {visit.source || visit.referrer || (uk ? 'Джерело не передано' : 'Источник не передан')}</span>
                <span><b>{uk ? 'Країна:' : 'Страна:'}</b> {countryLabel(visit.countryCode, uk)}</span>
                <span><b>{uk ? 'Клас:' : 'Класс:'}</b> {visit.grade || '—'}</span>
                <span><b>{uk ? 'Тип школи:' : 'Тип школы:'}</b> {visit.schoolType || '—'}</span>
                <span><b>{uk ? 'Предмет:' : 'Предмет:'}</b> {visit.subject || '—'}</span>
                <span><b>{uk ? 'Проблема:' : 'Проблема:'}</b> {visit.goal || '—'}</span>
                <span><b>{uk ? 'Що важливо:' : 'Что важно:'}</b> {visit.priority || '—'}</span>
                <span><b>{uk ? 'Взаємодія:' : 'Взаимодействие:'}</b> {visit.firstInteractionAt ? (uk ? 'так' : 'да') : (uk ? 'ні' : 'нет')}</span>
                <span><b>{uk ? 'Перша дія:' : 'Первое действие:'}</b> {visit.firstInteractionLabel || '—'}</span>
                <span><b>{uk ? 'Догортав до:' : 'Доскроллил до:'}</b> {visit.furthestSectionLabel || '—'}</span>
                <span><b>{uk ? 'На сторінці:' : 'На странице:'}</b> {visit.maxActiveSeconds != null ? formatDuration(visit.maxActiveSeconds, uk) : '—'}</span>
                <span><b>{uk ? 'Вибір класу з’явився:' : 'Выбор класса показался:'}</b> {visit.gradeOptionsVisibleAt ? (uk ? 'так' : 'да') : visit.trialPageLoadedAt ? (uk ? 'ні' : 'нет') : '—'}</span>
                <span><b>{uk ? 'Остання діагностика:' : 'Последняя диагностика:'}</b> {diagnosticLabel(visit.diagnosticStage, uk)}</span>
                {visit.clientError && <span><b>{uk ? 'Помилка JavaScript:' : 'Ошибка JavaScript:'}</b> {visit.clientError}</span>}
              </div>

              <div className="site-visit-phone">
                {visit.leadPhone ? <>{uk ? 'Контактний номер: ' : 'Контактный номер: '}{visit.leadPhone}</> : <>{uk ? 'Контактний номер: не залишив' : 'Контактный номер: не оставил'}</>}
              </div>
            </article>;
          })}
        </div>}
      </section>}
    </div>
  );
}

function FunnelOverview({ analytics, uk }: { analytics: FunnelAnalytics; uk: boolean }) {
  return (
    <>
      <section className="funnel-kpis">
        <Kpi uk={uk} label={uk ? 'Відвідування' : 'Посещения'} value={analytics.totals.visits} />
        <Kpi uk={uk} label={uk ? 'Залишили WhatsApp' : 'Оставили WhatsApp'} value={analytics.totals.leads} hint={analytics.totals.leadConversionPct + '%'} />
        <Kpi uk={uk} label={uk ? 'Записалися' : 'Записались'} value={analytics.totals.bookings} hint={analytics.totals.bookingConversionPct + '%'} />
        <Kpi uk={uk} label={uk ? 'Контракти' : 'Контракты'} value={analytics.totals.contracts} hint={analytics.totals.contractConversionPct + '%'} />
        <Kpi uk={uk} label={uk ? 'Середній активний час' : 'Среднее активное время'} value={analytics.totals.averageActiveMinutes != null ? analytics.totals.averageActiveMinutes + (uk ? ' хв' : ' мин') : '—'} />
      </section>

      <section className="site-visits-panel">
        <div className="site-visits-heading">
          <div>
            <h2>{uk ? 'Конверсія за кроками' : 'Конверсия по шагам'}</h2>
            {uk
              ? <p>{formatSimpleDate(analytics.fromDate, uk)} - {formatSimpleDate(analytics.toDate, uk)}. Видно, після якого кроку люди йдуть найчастіше.</p>
              : <p>{formatSimpleDate(analytics.fromDate)} – {formatSimpleDate(analytics.toDate)}. Видно, после какого шага люди уходят чаще всего.</p>}
          </div>
        </div>
        <div className="funnel-table">
          <div className="funnel-table__row funnel-table__row--head">
            {uk
              ? <><span>Крок</span><span>Людей</span><span>Конверсія</span><span>Пішло</span><span>Час</span></>
              : <><span>Шаг</span><span>Людей</span><span>Конверсия</span><span>Ушло</span><span>Время</span></>}
          </div>
          {analytics.funnel.map((stage) => {
            const timing = analytics.stepTiming.find((item) => item.stage === stage.stage);
            return <div className="funnel-table__row" key={stage.stage}>
              <strong>{stage.label}</strong>
              <span>{stage.sessions}</span>
              <span>{stage.conversionFromPreviousPct}%</span>
              <span>{stage.dropOffFromPrevious}</span>
              <span>{timing?.averageMinutesToNext != null ? timing.averageMinutesToNext + (uk ? ' хв' : ' мин') : '—'}</span>
            </div>;
          })}
        </div>
      </section>

      <section className="site-visits-panel">
        <div className="site-visits-heading">
          <div>
            <h2>{uk ? 'Джерела реклами' : 'Источники рекламы'}</h2>
            <p>{uk ? 'Які джерела дають не лише кліки, а й WhatsApp і записи.' : 'Какие источники дают не только клики, но и WhatsApp и записи.'}</p>
          </div>
        </div>
        {analytics.sources.length === 0 ? <div className="trial-leads-empty">{uk ? 'За цей період джерел поки немає.' : 'За этот период источников пока нет.'}</div> :
          <div className="funnel-source-list">
            {analytics.sources.map((source) => (
              <div className="funnel-source" key={source.source}>
                <strong>{source.source}</strong>
                <span>{source.visits}{uk ? ' візитів' : ' визитов'}</span>
                <span>{source.leads} WhatsApp · {source.leadConversionPct}%</span>
                <span>{source.bookings}{uk ? ' записів' : ' записей'}</span>
              </div>
            ))}
          </div>}
      </section>

      <section className="site-visits-panel">
        <div className="site-visits-heading">
          <div>
            <h2>{uk ? 'Країни' : 'Страны'}</h2>
            <p>{uk ? 'Приблизна країна за мережею відвідувача. VPN та iCloud Private Relay можуть спотворювати результат.' : 'Приблизительная страна по сети посетителя. VPN и iCloud Private Relay могут искажать результат.'}</p>
          </div>
        </div>
        {analytics.countries.length === 0 ? <div className="trial-leads-empty">{uk ? 'За цей період країн поки немає.' : 'За этот период стран пока нет.'}</div> :
          <div className="funnel-source-list">
            {analytics.countries.map((country) => (
              <div className="funnel-source" key={country.countryCode}>
                <strong>{countryLabel(country.countryCode, uk)}</strong>
                <span>{country.visits}{uk ? ' візитів' : ' визитов'}</span>
                <span>{country.leads} WhatsApp · {country.leadConversionPct}%</span>
                <span>{country.bookings}{uk ? ' записів' : ' записей'}</span>
              </div>
            ))}
          </div>}
      </section>
    </>
  );
}

function Kpi({ label, value, hint, uk = false }: { label: string; value: string | number; hint?: string; uk?: boolean }) {
  return <div className="funnel-kpi">
    <span>{label}</span>
    <strong>{value}</strong>
    {hint && <small>{hint}{uk ? ' від візитів' : ' от визитов'}</small>}
  </div>;
}

function analyticsRange(days: number) {
  const now = new Date();
  const berlinToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const end = new Date(berlinToday + 'T12:00:00Z');
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - Math.max(0, days - 1));
  return { fromDate: start.toISOString().slice(0, 10), toDate: berlinToday };
}

function formatDuration(seconds: number, uk = false) {
  if (uk) {
    if (seconds < 60) return seconds + ' сек.';
    const ukMinutes = Math.floor(seconds / 60);
    const ukRest = seconds % 60;
    return ukRest ? ukMinutes + ' хв ' + ukRest + ' сек' : ukMinutes + ' хв';
  }
  if (seconds < 60) return seconds + ' сек.';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? minutes + ' мин ' + rest + ' сек' : minutes + ' мин';
}

function formatSimpleDate(value: string, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', {
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(value + 'T12:00:00Z'));
}

function anonymousVisitLabel(visit: SiteVisit, uk = false) {
  if (visit.priority) return uk ? 'Анкету заповнено · телефон не залишив' : 'Анкета заполнена · телефон не оставил';
  if (visit.funnelStage === 'PHONE_STEP') return uk ? 'Дійшов до телефону · не залишив' : 'Дошёл до телефона · не оставил';
  if (visit.goal) return uk ? 'Заповнив клас і проблему' : 'Заполнил класс и проблему';
  if (visit.grade) return uk ? 'Обрав клас' : 'Выбрал класс';
  return visitStageLabel(visit.funnelStage, uk);
}

function visitStageLabel(stage?: string | null, uk = false) {
  if (uk) {
    switch (stage) {
      case 'TRIAL_CTA_CLICK': return 'Натиснув «Записатися»';
      case 'TRIAL_PAGE_LOADED': return 'Анкета відкрилася';
      case 'GRADE_OPTIONS_VISIBLE': return 'Бачить вибір класу';
      case 'GRADE_TAP': return 'Натиснув на клас';
      case 'GRADE_SELECTED': return 'Відповів: клас';
      case 'GOAL_SELECTED': return 'Відповів: проблема';
      case 'PRIORITY_SELECTED': return 'Відповів: що важливо';
      case 'PHONE_STEP': return 'Дійшов до телефону';
      default: return 'Лише відкрив сайт';
    }
  }
  switch (stage) {
    case 'TRIAL_CTA_CLICK': return 'Нажал «Записаться»';
    case 'TRIAL_PAGE_LOADED': return 'Анкета открылась';
    case 'GRADE_OPTIONS_VISIBLE': return 'Видит выбор класса';
    case 'GRADE_TAP': return 'Нажал на класс';
    case 'GRADE_SELECTED': return 'Ответил: класс';
    case 'GOAL_SELECTED': return 'Ответил: проблема';
    case 'PRIORITY_SELECTED': return 'Ответил: что важно';
    case 'PHONE_STEP': return 'Дошёл до телефона';
    default: return 'Только открыл сайт';
  }
}

function diagnosticLabel(stage?: string | null, uk = false) {
  if (uk) {
    switch (stage) {
      case 'FIRST_INTERACTION': return 'торкався/натискав';
      case 'SCROLLED': return 'гортав';
      case 'SECTION_REACHED': return 'дійшов до розділу';
      case 'PAGE_END': return 'дійшов до кінця сторінки';
      case 'ACTIVE': return 'залишався на сторінці';
      case 'PAGE_HIDDEN': return 'пішов зі сторінки';
      case 'JS_ERROR': return 'помилка JavaScript';
      case 'UNHANDLED_REJECTION': return 'помилка Promise';
      default: break;
    }
  }
  switch (stage) {
    case 'FIRST_INTERACTION': return 'касался/нажимал';
    case 'SCROLLED': return 'скроллил';
    case 'SECTION_REACHED': return 'дошёл до раздела';
    case 'PAGE_END': return 'дошёл до конца страницы';
    case 'ACTIVE': return 'оставался на странице';
    case 'PAGE_HIDDEN': return 'ушёл со страницы';
    case 'JS_ERROR': return 'ошибка JavaScript';
    case 'UNHANDLED_REJECTION': return 'ошибка Promise';
    default: return '—';
  }
}

function countryLabel(code?: string | null, uk = false) {
  if (!code || code === 'UNKNOWN') return uk ? 'Не визначено' : 'Не определена';
  const normalized = code.toUpperCase();
  let name = normalized;
  try {
    name = new Intl.DisplayNames([uk ? 'uk' : 'ru'], { type: 'region' }).of(normalized) || normalized;
  } catch {
    name = normalized;
  }
  const flag = /^[A-Z]{2}$/.test(normalized)
    ? String.fromCodePoint(...normalized.split('').map((char) => 127397 + char.charCodeAt(0)))
    : '';
  return flag ? flag + ' ' + name : name;
}

function joinVersion(name?: string | null, version?: string | null) {
  if (!name) return '';
  return version ? `${name} ${version}` : name;
}

function formatDate(value: string, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}
