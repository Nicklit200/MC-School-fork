import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { isNativeLesson, lessonDateLabel, lessonDurationLabel } from '../../lib/lessonSchedule';
import { adminLessonsApi } from '../../api/adminLessons';
import type { GoogleCalendarConnection, GroupLesson, User } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';

type ScheduleDay = {
  key: string;
  date: Date;
  lessons: GroupLesson[];
};

export function AdminTeacherLessonsPage() {
  const { t, language } = useI18n();
  const uk = language === 'UK';
  const [searchParams, setSearchParams] = useSearchParams();
  const [teachers, setTeachers] = useState<User[]>([]);
  const [lessons, setLessons] = useState<GroupLesson[]>([]);
  const [connection, setConnection] = useState<GoogleCalendarConnection | null>(null);
  const [loading, setLoading] = useState(true);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const teacherId = searchParams.get('teacherId') ?? '';
  const googleCalendarStatus = searchParams.get('googleCalendar');

  useEffect(() => {
    api.teachers.list()
      .then((items) => {
        setTeachers(items);
        if (!teacherId && items.length > 0) setSearchParams({ teacherId: items[0].id }, { replace: true });
      })
      .catch((e) => setError(toErrorMessage(e, t)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!teacherId) {
      setLessons([]);
      setConnection(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    Promise.all([
      adminLessonsApi.list(teacherId),
      adminLessonsApi.calendarConnection(teacherId).catch(() => ({ connected: false, authorizationUrl: null })),
    ])
      .then(([lessonItems, calendar]) => {
        setLessons(lessonItems);
        setConnection(calendar);
      })
      .catch((e) => setError(toErrorMessage(e, t)))
      .finally(() => setLoading(false));
  }, [teacherId, t]);

  useEffect(() => {
    if (!googleCalendarStatus || !teacherId) return;
    adminLessonsApi.calendarConnection(teacherId)
      .then((calendar) => {
        setConnection(calendar);
        if (googleCalendarStatus === 'connected') {
          return adminLessonsApi.list(teacherId).then(setLessons);
        }
      })
      .catch((e) => setError(toErrorMessage(e, t)));
  }, [googleCalendarStatus, teacherId, t]);

  async function disconnectCalendar() {
    if (!teacherId || calendarLoading) return;
    setCalendarLoading(true);
    setError(null);
    try {
      await adminLessonsApi.disconnectCalendar(teacherId);
      const next = await adminLessonsApi.calendarConnection(teacherId);
      setConnection(next);
      setLessons(await adminLessonsApi.list(teacherId));
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setCalendarLoading(false);
    }
  }

  const selectedTeacher = teachers.find((teacher) => teacher.id === teacherId) ?? null;
  const scheduleDays = useMemo(() => buildSevenDaySchedule(lessons), [lessons]);
  const hasLessons = scheduleDays.some((day) => day.lessons.length > 0);

  return (
    <div style={{ maxWidth: 1660, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 style={{ marginBottom: 6 }}>{uk ? 'Уроки школи' : 'Уроки школы'}</h1>
          <div className="muted">{uk ? 'Наступні 7 днів. Оберіть вчителя та підготуйте його реальні уроки.' : 'Следующие 7 дней. Выберите преподавателя и подготовьте его реальные уроки.'}</div>
        </div>
        <Link className="btn btn--ghost" to="/teachers">{uk ? '← Вчителі' : '← Учителя'}</Link>
      </div>

      {error && <div className="banner banner--error" style={{ marginBottom: 14 }}>{error}</div>}
      {googleCalendarStatus === 'connected' && <div className="banner banner--success" style={{ marginBottom: 14 }}>{uk ? 'Google Calendar підключено до вибраного вчителя.' : 'Google Calendar подключён к выбранному преподавателю.'}</div>}
      {googleCalendarStatus === 'error' && <div className="banner banner--error" style={{ marginBottom: 14 }}>{uk ? 'Не вдалося підключити Google Calendar. Спробуйте ще раз.' : 'Не удалось подключить Google Calendar. Попробуйте ещё раз.'}</div>}
      {googleCalendarStatus === 'missing_refresh_token' && <div className="banner banner--error" style={{ marginBottom: 14 }}>{uk ? 'Google не надав постійний доступ. Вимкніть доступ Mindcrafti в акаунті Google і підключіть календар ще раз.' : 'Google не выдал постоянный доступ. Отключите доступ Mindcrafti в аккаунте Google и подключите календарь ещё раз.'}</div>}

      <section className="panel" style={{ padding: 18, marginBottom: 18 }}>
        <label className="field" style={{ marginBottom: 0 }}>
          <span className="field__label">{uk ? 'Вчитель' : 'Преподаватель'}</span>
          <select className="select" value={teacherId} onChange={(e) => setSearchParams({ teacherId: e.target.value })}>
            {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.fullName}</option>)}
          </select>
        </label>

        {teacherId && connection && (
          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div>
              <strong>{connection.connected ? (uk ? 'Google Calendar підключено' : 'Google Calendar подключён') : (uk ? 'Google Calendar не підключено' : 'Google Calendar не подключён')}</strong>
              <div className="muted" style={{ marginTop: 3, fontSize: 13 }}>
                {connection.connected
                  ? (uk ? `Уроки ${selectedTeacher?.fullName ?? 'вчителя'} зчитуються з його календаря.` : `Уроки ${selectedTeacher?.fullName ?? 'преподавателя'} читаются из его календаря.`)
                  : (uk ? 'Уроки можна створювати в кабінеті вчителя без підключення Google.' : 'Уроки можно создавать в кабинете преподавателя без подключения Google.')}
              </div>
            </div>
            {connection.connected ? (
              <button className="btn btn--ghost" type="button" disabled={calendarLoading} onClick={() => void disconnectCalendar()}>
                {calendarLoading ? (uk ? 'Відключаємо…' : 'Отключаем…') : (uk ? 'Відключити календар' : 'Отключить календарь')}
              </button>
            ) : connection.authorizationUrl ? (
              <a className="btn" href={connection.authorizationUrl}>{uk ? 'Підключити Google Calendar' : 'Подключить Google Calendar'}</a>
            ) : (
              <span className="muted">{uk ? 'Google OAuth не налаштовано на сервері.' : 'Google OAuth не настроен на сервере.'}</span>
            )}
          </div>
        )}
      </section>

      {loading ? <p className="muted">{uk ? 'Завантаження…' : 'Загрузка…'}</p> : !hasLessons ? (
        <div className="panel" style={{ padding: 24 }}>
          <strong>{uk ? 'На найближчі 7 днів уроків не знайдено.' : 'На ближайшие 7 дней уроков не найдено.'}</strong>
          <div className="muted" style={{ marginTop: 5 }}>{uk ? `У ${selectedTeacher?.fullName ?? 'вчителя'} поки немає занять у розкладі на найближчі 7 днів.` : `У ${selectedTeacher?.fullName ?? 'преподавателя'} пока нет занятий в расписании на ближайшие 7 дней.`}</div>
        </div>
      ) : (
        <div style={{ overflowX: 'auto', paddingBottom: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(220px, 1fr))', gap: 12, minWidth: 1540 }}>
            {scheduleDays.map((day, index) => (
              <section key={day.key} className="panel" style={{ padding: 14, margin: 0, minHeight: 290 }}>
                <div style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)', marginBottom: 10 }}>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>{formatDayTitle(day.date, index, uk)}</div>
                  <div className="muted" style={{ marginTop: 3, fontSize: 12 }}>{formatDayDate(day.date, uk)}</div>
                </div>

                {day.lessons.length === 0 ? (
                  <div className="muted" style={{ fontSize: 13, padding: '8px 0' }}>{uk ? 'Уроків немає' : 'Уроков нет'}</div>
                ) : (
                  <div className="stack" style={{ gap: 8 }}>
                    {day.lessons.map((lesson) => (
                      <article key={lesson.eventId} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 12, background: '#fff' }}>
                        <div style={{ fontSize: 17, fontWeight: 900 }}>{isNativeLesson(lesson) ? lessonDateLabel(lesson, uk ? 'UK' : 'RU') : formatTime(lesson.startsAt, uk)}</div>
                        <div style={{ fontWeight: 800, marginTop: 4 }}>{lesson.title}</div>
                        <div className="muted" style={{ marginTop: 3, fontSize: 12 }}>{isNativeLesson(lesson) ? lessonDurationLabel(lesson, uk ? 'UK' : 'RU') : formatTime(lesson.startsAt, uk) + (uk ? '-' : '–') + formatTime(lesson.endsAt, uk)}</div>
                        {(lesson.groupName || lesson.studentName) && (
                          <div style={{ marginTop: 8, fontSize: 12, color: '#d94f00', fontWeight: 750 }}>
                            {lesson.groupName ? `${uk ? 'Група' : 'Группа'}: ${lesson.groupName}` : `${uk ? 'Учень' : 'Ученик'}: ${lesson.studentName}`}
                          </div>
                        )}
                        <Link
                          className="btn"
                          to={`/admin/teachers/${teacherId}/lessons/${encodeURIComponent(lesson.eventId)}`}
                          style={{ width: '100%', textAlign: 'center', marginTop: 10 }}
                        >
                          {uk ? 'Відкрити урок' : 'Открыть урок'}
                        </Link>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function buildSevenDaySchedule(lessons: GroupLesson[]): ScheduleDay[] {
  const start = startOfLocalDay(new Date());
  const days: ScheduleDay[] = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return { key: localDateKey(date), date, lessons: [] };
  });
  const byDate = new Map(days.map((day) => [day.key, day]));

  [...lessons]
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .forEach((lesson) => {
      const day = byDate.get(localDateKey(new Date(lesson.startsAt)));
      if (day) day.lessons.push(lesson);
    });

  return days;
}

function startOfLocalDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function localDateKey(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDayTitle(date: Date, index: number, uk = false) {
  if (index === 0) return uk ? 'Сьогодні' : 'Сегодня';
  if (index === 1) return uk ? 'Завтра' : 'Завтра';
  return capitalize(new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', { weekday: 'long' }).format(date));
}

function formatDayDate(date: Date, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', { day: '2-digit', month: 'long' }).format(date);
}

function formatTime(value: string, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
