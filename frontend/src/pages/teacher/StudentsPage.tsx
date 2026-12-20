import { useProductMode } from '../../product/productMode';
import { SkeletonText, SkeletonTiles, rememberCount, rememberedCount } from '../../components/Skeleton';
import { useEffect, useState, type FormEvent } from 'react';
import { PupilsGroupsTabs } from '../../components/PupilsGroupsTabs';
import { PupilsToolbar, useAddRequest } from '../../components/PupilsToolbar';
import { Link, useNavigate } from 'react-router-dom';
import { useOptionalUser } from '../../auth/AuthContext';
import { canPreviewBoard } from '../../features/online-classes/boardPreview';
import { api } from '../../api/client';
import type { CardSummary, DailyReviewHistoryItem, Homework, StudentInvitation, StudentListItem, SchoolType } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';
import { askStudentUsername, studentUsernameError } from '../../lib/studentUsername';
import { TeacherIcon } from '../../components/TeacherIcon';
import './student-tiles.css';

type TodayCompletion = {
  cards: 'done' | 'pending' | 'none';
  homework: 'done' | 'pending' | 'none';
};

export function StudentsPage() {
  const { language, t } = useI18n();
  const navigate = useNavigate();
  // The owner's cabinet: one control line and pupils as tiles.
  const stundoLook = useProductMode() === 'STUNDO';
  const userId = useOptionalUser()?.id;
  const tiles = canPreviewBoard(userId) || stundoLook;
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [summaries, setSummaries] = useState<Record<string, CardSummary>>({});
  const [todayCompletion, setTodayCompletion] = useState<Record<string, TodayCompletion>>({});
  const [grade, setGrade] = useState('5');
  const [school, setSchool] = useState<SchoolType>('GYMNASIUM');
  const [fullName, setFullName] = useState('');
  const [createdStudent, setCreatedStudent] = useState<StudentInvitation | null>(null);
  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  useAddRequest(() => setCreateOpen(true));
  const [creating, setCreating] = useState(false);

  async function reload() {
    const list = await api.students.list();
    setStudents(list);
    // The list is shown at once; per-pupil details below only fill in extra numbers.
    setLoading(false);
    // Tiles do not show those numbers: skip three requests per pupil.
    if (tiles) return;
    const today = localDateString(new Date());
    const activeStudents = list.filter((student) => student.status !== 'INACTIVE');
    const details = await Promise.all(
      activeStudents.map(async (student) => {
        const [summary, homeworks, reviewHistory] = await Promise.all([
          api.cards.summaryForStudent(student.id),
          api.homeworks.listForStudent(student.id),
          api.students.reviewHistory(student.id),
        ]);
        return {
          studentId: student.id,
          summary,
          completion: buildTodayCompletion(today, summary, homeworks, reviewHistory),
        };
      }),
    );
    setSummaries(Object.fromEntries(details.map((item) => [item.studentId, item.summary])));
    setTodayCompletion(Object.fromEntries(details.map((item) => [item.studentId, item.completion])));
    setLoading(false);
  }

  useEffect(() => {
    reload().catch((e) => { setError(toErrorMessage(e, t)); setLoading(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    setError(null);
    try {
      const created = await api.students.create(fullName.trim(), '');
      if (!stundoLook) await api.students.updateLearningProfile(created.student.id, { grade: Number(grade), schoolType: school, learningPace: null, learningStrengths: '', learningDifficulties: '', explanationStyle: '', learningNotes: '' }).catch(e => setError(toErrorMessage(e, t)));
      setCreatedStudent(created);
      setFullName('');
      setCreateOpen(false);
      await reload();
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setCreating(false);
    }
  }

  function activeCount(summary?: CardSummary): number {
    return summary ? summary.dueNow + summary.awaitingRepetition : 0;
  }

  async function renameStudent(student: StudentListItem) {
    const nextName = window.prompt(language === 'DE' ? 'Neuer Schülername' : language === 'UK' ? 'Нове ім\'я учня' : 'Новое имя ученика', student.fullName);
    if (!nextName || nextName.trim() === student.fullName) {
      setOpenMenuId(null);
      return;
    }
    setError(null);
    try {
      await api.students.rename(student.id, nextName.trim());
      setOpenMenuId(null);
      await reload();
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function renameUsername(student: StudentListItem) {
    if (editingUsername) return;
    const username = askStudentUsername(student.username, language);
    if (!username) return;
    setEditingUsername(student.id);
    setError(null);
    try {
      const updated = await api.students.renameUsername(student.id, username);
      setStudents(current => current.map(item => item.id === updated.id ? updated : item));
      setCreatedStudent(current => current?.student.id === updated.id ? { ...current, student: { ...current.student, username: updated.username } } : current);
      setOpenMenuId(null);
      window.alert(language === 'DE' ? 'Neuer Login: ' + updated.username : language === 'UK' ? 'Новий логін: ' + updated.username : 'Новый логин: ' + updated.username);
    } catch (e) {
      setError(studentUsernameError(e, language));
    } finally {
      setEditingUsername(null);
    }
  }

  async function resetStudentPassword(student: StudentListItem) {
    const password = window.prompt(
      language === 'DE'
        ? `Neues Passwort für ${student.fullName} (mindestens 6 Zeichen)`
        : language === 'UK'
        ? `Новий пароль для ${student.fullName} (щонайменше 6 символів)`
        : `Новый пароль для ${student.fullName} (минимум 6 символов)`,
      '',
    );
    if (password == null) return;
    if (password.length < 6) {
      window.alert(language === 'DE' ? 'Das Passwort muss mindestens 6 Zeichen haben.' : language === 'UK' ? 'Пароль має містити щонайменше 6 символів.' : 'Пароль должен содержать минимум 6 символов.');
      return;
    }
    setError(null);
    try {
      await api.students.resetPassword(student.id, password);
      setOpenMenuId(null);
      window.alert(language === 'DE'
        ? `Passwort geändert. Login: ${student.username ?? '—'}`
        : language === 'UK'
        ? `Пароль змінено. Логін: ${student.username ?? '-'}`
        : `Пароль изменён. Логин: ${student.username ?? '—'}`);
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function deactivateStudent(student: StudentListItem) {
    const confirmed = window.confirm(
      language === 'DE'
        ? `${student.fullName} deaktivieren? Der Schüler kann sich nicht mehr anmelden und erhält keine neuen Gruppenaufgaben oder Erinnerungen. Alle bisherigen Daten bleiben erhalten.`
        : language === 'UK'
        ? `Зробити ${student.fullName} неактивним? Учень більше не зможе увійти й не отримуватиме нових групових завдань і нагадувань. Уся історія збережеться.`
        : `Сделать ${student.fullName} неактивным? Ученик больше не сможет войти и не будет получать новые групповые задания и напоминания. Вся история сохранится.`,
    );
    if (!confirmed) return;
    setError(null);
    try {
      await api.students.deactivate(student.id);
      setOpenMenuId(null);
      await reload();
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function reactivateStudent(student: StudentListItem) {
    setError(null);
    try {
      await api.students.reactivate(student.id);
      setOpenMenuId(null);
      setShowInactive(false);
      await reload();
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function deleteStudent(student: StudentListItem) {
    if (!window.confirm(t('students.deleteConfirm', { name: student.fullName }))) return;
    setError(null);
    try {
      await api.students.remove(student.id);
      setOpenMenuId(null);
      await reload();
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  const activeStudents = students.filter((student) => student.status !== 'INACTIVE');
  const inactiveStudents = students.filter((student) => student.status === 'INACTIVE');
  const normalizedQuery = query.trim().toLocaleLowerCase();
  // The number of active pupils seen last time decides how many placeholders loading shows.
  const expectedCount = rememberedCount('pupils', userId);
  useEffect(() => { if (!loading) rememberCount('pupils', userId, activeStudents.length); }, [loading, activeStudents.length, userId]);
  const visibleStudents = (showInactive ? inactiveStudents : activeStudents).filter((student) =>
    [student.fullName, student.username, student.grade, schoolTypeLabel(student.schoolType, language)]
      .filter(Boolean).join(' ').toLocaleLowerCase().includes(normalizedQuery),
  );

  return (
    <div className="teacher-students-page" onClick={() => openMenuId && setOpenMenuId(null)}>
      {tiles ? <PupilsToolbar showInactive={showInactive} onShowInactive={setShowInactive} activeCount={activeStudents.length}
        inactiveCount={inactiveStudents.length} query={query} onQuery={setQuery} /> : <>
      <PupilsGroupsTabs />
      <div className="teacher-page-heading teacher-heading-row">
        <div><h1>{language === 'DE' ? 'Meine Schüler' : language === 'UK' ? 'Мої учні' : 'Мои ученики'}</h1>
        <p>{language === 'DE' ? 'Alles für die Arbeit mit jedem Schüler' : language === 'UK' ? 'Усе для роботи з кожним учнем' : 'Всё для работы с каждым учеником'}</p></div>
        <button className="btn" type="button" aria-expanded={createOpen} aria-controls="teacher-add-student" onClick={() => setCreateOpen(!createOpen)}>
          {createOpen ? (language === 'DE' ? 'Schließen' : language === 'UK' ? 'Закрити' : 'Закрыть') : (language === 'DE' ? '+ Schüler hinzufügen' : language === 'UK' ? '+ Додати учня' : '+ Добавить ученика')}
        </button>
      </div>
      <div className="teacher-students-toolbar">
        <div className="teacher-filter-tabs" role="group" aria-label={language === 'DE' ? 'Schülerstatus' : language === 'UK' ? 'Статус учнів' : 'Статус учеников'}>
          <button type="button" aria-pressed={!showInactive} onClick={() => setShowInactive(false)}>{language === 'DE' ? 'Aktiv' : language === 'UK' ? 'Активні' : 'Активные'} · {activeStudents.length}</button>
          <button type="button" aria-pressed={showInactive} onClick={() => setShowInactive(true)}>{language === 'DE' ? 'Inaktiv' : language === 'UK' ? 'Неактивні' : 'Неактивные'} · {inactiveStudents.length}</button>
        </div>
        <label className="teacher-student-search"><TeacherIcon name="search" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={language === 'DE' ? 'Schüler suchen' : language === 'UK' ? 'Пошук учнів' : 'Поиск учеников'} placeholder={language === 'DE' ? 'Nach Name oder Klasse suchen' : language === 'UK' ? 'Пошук за ім\'ям або класом' : 'Поиск по имени или классу'} />
        </label>
      </div>

      </>}

      {error && <div className="banner banner--error">{error}</div>}

      {createOpen && <section className="teacher-create-student teacher-student-popover" id="teacher-add-student" role="dialog" aria-label={language === 'DE' ? 'Schüler hinzufügen' : language === 'UK' ? 'Додати учня' : 'Добавить ученика'} onKeyDown={e => { if (e.key === 'Escape') setCreateOpen(false); }}>
        <h2>{language === 'DE' ? 'Neuen Schüler hinzufügen' : language === 'UK' ? 'Додати нового учня' : 'Добавить нового ученика'}</h2>
        <form onSubmit={onCreate}>
          <div className="teacher-create-grid">
            <label className="field">
              <span className="field__label">{stundoLook
                ? (language === 'DE' ? 'Vor- und Nachname' : language === 'UK' ? 'Ім\'я та прізвище' : 'Имя и фамилия')
                : (language === 'DE' ? 'Name des Schülers' : language === 'UK' ? 'Ім\'я учня' : 'Имя ученика')}</span>
              <input className="input" autoFocus disabled={creating} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={language === 'DE' ? 'Name eingeben' : language === 'UK' ? 'Введіть ім\'я учня' : 'Введите имя ученика'} required />
            </label>
          </div>
          {!stundoLook && <div className="teacher-create-grid"><label className="field"><span>{language === 'UK' ? 'Клас / Klasse' : 'Класс / Klasse'}</span><select className="input" value={grade} onChange={e => setGrade(e.target.value)}>{Array.from({length:13},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label><label className="field"><span>Школа / Schule</span><select className="input" value={school} onChange={e => setSchool(e.target.value as SchoolType)}>{(['GYMNASIUM','REALSCHULE','MITTELSCHULE','WIRTSCHAFTSSCHULE','FACHOBERSCHULE','GESAMTSCHULE','WERKREALSCHULE','OTHER'] as SchoolType[]).map(value=><option key={value} value={value}>{schoolTypeLabel(value,language)}</option>)}</select></label></div>}<button type="button" className="teacher-popover-close teacher-icon-button" aria-label={language === 'UK' ? 'Закрити' : 'Закрыть'} onClick={()=>setCreateOpen(false)}>×</button>
          <p className="teacher-form-hint"><span>ⓘ</span>{language === 'DE' ? 'Der Schüler ist sofort vollständig im System verfügbar. Login und Passwort können später weitergegeben werden.' : language === 'UK' ? 'Учень одразу повністю доступний у системі. Логін і пароль можна передати йому пізніше.' : 'Ученик сразу полностью доступен в системе. Логин и пароль можно передать ему позже.'}</p>
          <button className="btn teacher-primary-btn" type="submit" disabled={creating}>{language === 'DE' ? 'Schüler hinzufügen' : language === 'UK' ? 'Додати учня' : 'Добавить ученика'}</button>
        </form>
      </section>}
      {createdStudent && <div className="banner banner--success" role="status">
        {language === 'DE' ? 'Schüler erstellt. Login' : language === 'UK' ? 'Учня створено. Логін' : 'Ученик создан. Логин'}: <strong>{createdStudent.student.username}</strong>.{' '}
        {language === 'DE' ? 'Das Passwort kann über das Menü festgelegt werden.' : language === 'UK' ? 'Пароль можна задати через меню учня.' : 'Пароль можно задать через меню ученика.'}
      </div>}
      {!tiles && <div className="teacher-section-label"><span>{visibleStudents.length} {language === 'DE' ? 'Schüler' : language === 'UK' ? studentCountWordUk(visibleStudents.length) : studentCountWord(visibleStudents.length)}</span></div>}

      {loading ? (expectedCount === 0
        // Nobody here last time: the empty panel's own shape, not tiles of pupils that do not exist.
        ? <div className="teacher-empty-state mc-skeleton-real" role="status" aria-label={t('common.loading')}><SkeletonText width={170} /></div>
        : tiles
          // The real grid and the real tiles, only empty and shimmering, so nothing moves when the pupils arrive.
          ? <div className="teacher-student-list teacher-student-tiles mc-skeleton-real" role="status" aria-label={t('common.loading')}>
              {Array.from({ length: expectedCount }, (_, index) => <article key={index} className="teacher-student-card" aria-hidden="true">
                <div className="teacher-student-avatar mc-skeleton">&nbsp;</div>
                <div className="teacher-student-main">
                  <div className="teacher-student-name"><SkeletonText width={`${55 + ((index * 13) % 35)}%`} /></div>
                  <div className="teacher-student-meta"><SkeletonText width="45%" /></div>
                </div>
              </article>)}
            </div>
          : <SkeletonTiles count={expectedCount} label={t('common.loading')} />) : visibleStudents.length === 0 ? (
        <div className="teacher-empty-state">
          {query.trim() ? (language === 'DE' ? 'Keine Schüler gefunden.' : language === 'UK' ? 'Учнів не знайдено.' : 'Ученики не найдены.') : showInactive
            ? (language === 'DE' ? 'Keine inaktiven Schüler.' : language === 'UK' ? 'Неактивних учнів немає.' : 'Неактивных учеников нет.')
            : t('students.empty')}
        </div>
      ) : (
        <div className={tiles ? 'teacher-student-list teacher-student-tiles' : 'teacher-student-list teacher-student-list--cards'}>
          {visibleStudents.map((student, index) => {
            const completion = todayCompletion[student.id] ?? { cards: 'none', homework: 'none' };
            return (
              <article key={student.id} className="teacher-student-card"
                onClick={tiles ? (event) => { if (!(event.target as HTMLElement).closest('a,button,details,.teacher-student-menu-wrap')) navigate(`/students/${student.id}`); } : undefined}>
                <div className={`teacher-student-avatar teacher-student-avatar--${index % 4}`}>{studentInitial(student.fullName)}</div>
                <div className="teacher-student-main">
                  <div className="teacher-student-name">
                    <Link to={`/students/${student.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{student.fullName}</Link>
                    {student.status === 'INACTIVE' && (
                      <span className="pill pill--pending" style={{ marginLeft: 10, verticalAlign: 'middle' }}>
                        {language === 'DE' ? 'Inaktiv' : language === 'UK' ? 'Неактивний' : 'Неактивен'}
                      </span>
                    )}
                  </div>
                  <div className="teacher-student-meta">
                    {stundoLook ? (student.username ? `${language === 'DE' ? 'Login' : language === 'UK' ? 'Логін' : 'Логин'}: ${student.username}` : '') : <>
                    {student.grade ? `${student.grade} ${language === 'DE' ? 'Klasse' : language === 'UK' ? 'клас' : 'класс'}` : (language === 'DE' ? 'Klasse nicht angegeben' : language === 'UK' ? 'Клас не вказано' : 'Класс не указан')}
                    {student.schoolType && <> · {schoolTypeLabel(student.schoolType, language)}</>}
                    </>}
                  </div>
                </div>

                <div className="teacher-student-stats">
                  {student.status === 'INACTIVE' ? (
                    <div className="muted">
                      {language === 'DE'
                        ? 'Historie bleibt erhalten. Keine neuen Aufgaben oder Erinnerungen.'
                        : language === 'UK'
                        ? 'Історію збережено. Нові завдання та нагадування не надсилаються.'
                        : 'История сохранена. Новые задания и напоминания не отправляются.'}
                    </div>
                  ) : (
                    <>
                      <div className="teacher-today-statuses">
                        <TodayStatusBadge label={language === 'DE' ? 'Karten heute' : language === 'UK' ? 'Картки сьогодні' : 'Карточки сегодня'} status={completion.cards} language={language} />
                        <TodayStatusBadge label={language === 'DE' ? 'Hausaufgabe heute' : language === 'UK' ? 'Домашнє завдання сьогодні' : 'Домашка сегодня'} status={completion.homework} language={language} />
                      </div>
                    </>
                  )}
                </div>

                <div className="teacher-student-menu-wrap" onClick={(event) => event.stopPropagation()}>
                      <button type="button" className="teacher-more-btn" aria-label={language === 'UK' ? 'Додаткові дії' : 'Дополнительные действия'} aria-expanded={openMenuId === student.id} onClick={() => setOpenMenuId((current) => current === student.id ? null : student.id)}>⋮</button>
                      {openMenuId === student.id && (
                        <div className="teacher-student-menu">
                          <button type="button" onClick={() => void resetStudentPassword(student)}>
                            <span>⌘</span>{language === 'DE' ? 'Passwort festlegen/ändern' : language === 'UK' ? 'Задати/змінити пароль' : 'Задать/изменить пароль'}
                          </button>
                          <button type="button" onClick={() => void renameStudent(student)}><span>✎</span>{language === 'DE' ? 'Name ändern' : language === 'UK' ? 'Змінити ім\'я' : 'Изменить имя'}</button>
                          <button type="button" disabled={Boolean(editingUsername)} onClick={() => void renameUsername(student)}><span>✎</span>{language === 'DE' ? 'Login ändern' : language === 'UK' ? 'Змінити логін' : 'Изменить логин'}</button>
                          {student.status === 'INACTIVE' ? (
                            <button type="button" onClick={() => void reactivateStudent(student)}>
                              <span>✓</span>{language === 'DE' ? 'Aktivieren' : language === 'UK' ? 'Зробити активним' : 'Сделать активным'}
                            </button>
                          ) : (
                            <button type="button" onClick={() => void deactivateStudent(student)}>
                              <span>◌</span>{language === 'DE' ? 'Deaktivieren' : language === 'UK' ? 'Зробити неактивним' : 'Сделать неактивным'}
                            </button>
                          )}
                          <button type="button" className="is-danger" onClick={() => void deleteStudent(student)}><span>♧</span>{language === 'DE' ? 'Löschen' : language === 'UK' ? 'Видалити' : 'Удалить'}</button>
                        </div>
                      )}
                    </div>
                <div className="teacher-student-footer">
                  <span>{language === 'DE' ? 'Aktive Karten' : language === 'UK' ? 'Карток у роботі' : 'Карточек в работе'}: {activeCount(summaries[student.id])}</span>
                  <Link to={`/students/${student.id}`}>{language === 'DE' ? 'Profil öffnen' : language === 'UK' ? 'Відкрити профіль' : 'Открыть профиль'} →</Link>
                </div>
                <details className="teacher-student-extra"><summary>{language === 'DE' ? 'Zugang und Eltern' : language === 'UK' ? 'Доступ і батьки' : 'Доступ и родитель'}</summary>
                  <p>{language === 'DE' ? 'Login' : language === 'UK' ? 'Логін' : 'Логин'}: {student.username ?? '—'}</p>
                  <p>{student.parentFullName ?? (language === 'DE' ? 'Elternteil im Bereich „Eltern“ verknüpfen' : language === 'UK' ? 'Батьків можна прив\'язати в розділі «Батьки»' : 'Родителя можно привязать в разделе «Родители»')}</p>
                </details>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TodayStatusBadge({ label, status, language }: { label: string; status: TodayCompletion['cards']; language: 'DE' | 'RU' | 'UK' }) {
  const text = status === 'done' ? (language === 'DE' ? 'Erledigt' : language === 'UK' ? 'Виконано' : 'Выполнено') : status === 'pending' ? (language === 'DE' ? 'Offen' : language === 'UK' ? 'Не виконано' : 'Не выполнено') : (language === 'DE' ? 'Nicht geplant' : language === 'UK' ? 'Не задано' : 'Не задано');
  return <div className={`teacher-today-status teacher-today-status--${status}`}><span>{label}</span><span className="teacher-today-status__value">{text}</span></div>;
}

function buildTodayCompletion(today: string, summary: CardSummary, homeworks: Homework[], reviewHistory: DailyReviewHistoryItem[]): TodayCompletion {
  const todayPdf = homeworks.filter((homework) => homework.startDate === today && homework.hasWorksheet);
  const homework: TodayCompletion['homework'] = todayPdf.length === 0 ? 'none' : todayPdf.every((item) => item.submitted) ? 'done' : 'pending';
  const todayReview = reviewHistory.find((item) => item.date === today && item.dueCount > 0);
  const todayCardBatches = homeworks.filter((homework) => homework.startDate === today && homework.totalCards > 0);
  const hasCardsToday = Boolean(todayReview) || todayCardBatches.length > 0 || summary.dueNow > 0;
  const cardsDoneByReview = todayReview?.status === 'COMPLETED';
  const cardsDoneByBatch = todayCardBatches.length > 0 && todayCardBatches.every((item) => item.status === 'COMPLETED');
  const cards: TodayCompletion['cards'] = !hasCardsToday ? 'none' : (cardsDoneByReview || cardsDoneByBatch) ? 'done' : 'pending';
  return { cards, homework };
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function schoolTypeLabel(schoolType: StudentListItem['schoolType'], language: 'DE' | 'RU' | 'UK') {
  if (!schoolType) return '—';
  const labels: Record<NonNullable<StudentListItem['schoolType']>, string> = {
    GYMNASIUM: 'Gymnasium',
    REALSCHULE: 'Realschule',
    MITTELSCHULE: 'Mittelschule',
    WIRTSCHAFTSSCHULE: 'Wirtschaftsschule',
    FACHOBERSCHULE: 'Fachoberschule (FOS)',
    GESAMTSCHULE: 'Gesamtschule',
    WERKREALSCHULE: 'Werkrealschule',
    OTHER: language === 'DE' ? 'Andere' : language === 'UK' ? 'Інший' : 'Другой',
  };
  return labels[schoolType];
}

function studentInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || '?';
}

function studentCountWord(count: number) {
  const mod10 = count % 10, mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'ученик';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'ученика';
  return 'учеников';
}

function studentCountWordUk(count: number) {
  const mod10 = count % 10, mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'учень';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'учні';
  return 'учнів';
}
