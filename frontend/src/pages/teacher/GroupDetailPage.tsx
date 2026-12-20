import { SkeletonText } from '../../components/Skeleton';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { DailyReviewHistoryItem, GroupLesson, Homework, ImportPreview, StudentGroup } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';
import { useProductMode } from '../../product/productMode';
import { GoogleDrivePdfPicker } from './GoogleDrivePdfPicker';
import { GroupStudentPicker } from './GroupStudentPicker';
import { isNativeLesson, lessonDateLabel, lessonDurationLabel } from '../../lib/lessonSchedule';

type CardTab = 'manual' | 'import';
type PageTab = 'overview' | 'students' | 'lessons' | 'homework' | 'cards';
type HomeworkByStudent = Record<string, Homework[]>;
type ReviewHistoryByStudent = Record<string, DailyReviewHistoryItem[]>;

type GroupHomeworkRow = {
  key: string;
  startDate: string;
  filename: string;
  pageCount: number | null;
};

type GroupCardRow = {
  key: string;
  startDate: string;
  totalCards: number;
};

export function GroupDetailPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const { t, language } = useI18n();
  const service = useProductMode() === 'STUNDO';
  const uk = language === 'UK';
  const [group, setGroup] = useState<StudentGroup | null>(null);
  const [groupLessons, setGroupLessons] = useState<GroupLesson[]>([]);
  const [pageTab, setPageTab] = useState<PageTab>('overview');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [cardTab, setCardTab] = useState<CardTab>('manual');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [rawText, setRawText] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteName, setDeleteName] = useState('');
  const [deletingGroup, setDeletingGroup] = useState(false);

  const [homeworkStartDate, setHomeworkStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [homeworkDays, setHomeworkDays] = useState(1);
  const [homeworkFiles, setHomeworkFiles] = useState<Array<File | null>>([null]);
  const [creatingHomework, setCreatingHomework] = useState(false);
  const [deletingHomeworkKey, setDeletingHomeworkKey] = useState<string | null>(null);
  const [homeworkByStudent, setHomeworkByStudent] = useState<HomeworkByStudent>({});
  const [reviewHistoryByStudent, setReviewHistoryByStudent] = useState<ReviewHistoryByStudent>({});
  const [loadingHomeworkStatus, setLoadingHomeworkStatus] = useState(false);

  useEffect(() => {
    if (!groupId) return;
    let cancelled = false;
    async function load() {
      try {
        const [payload, lessons] = await Promise.all([
          api.groups.get(groupId!),
          api.lessons.savedGroupLessons().catch(() => [] as GroupLesson[]),
        ]);
        if (cancelled) return;
        setGroup(payload);
        setGroupLessons(lessons);
        await loadHomeworkStatuses(payload);
      } catch (e) {
        if (!cancelled) setError(toErrorMessage(e, t));
      }
    }
    void load();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, t]);

  async function loadHomeworkStatuses(currentGroup: StudentGroup | null = group) {
    if (!currentGroup || currentGroup.students.length === 0) {
      setHomeworkByStudent({});
      setReviewHistoryByStudent({});
      return;
    }
    setLoadingHomeworkStatus(true);
    try {
      const entries = await Promise.all(
        currentGroup.students.map(async (student) => {
          const [homeworks, reviewHistory] = await Promise.all([
            api.homeworks.listForStudent(student.id),
            // The base service has no cards, so there is no review history to ask for.
            service ? Promise.resolve([] as DailyReviewHistoryItem[]) : api.students.reviewHistory(student.id),
          ]);
          return [student.id, homeworks, reviewHistory] as const;
        }),
      );
      setHomeworkByStudent(Object.fromEntries(entries.map(([studentId, homeworks]) => [studentId, homeworks])));
      setReviewHistoryByStudent(Object.fromEntries(entries.map(([studentId, , history]) => [studentId, history])));
    } finally {
      setLoadingHomeworkStatus(false);
    }
  }

  const homeworkDates = useMemo(
    () => Array.from({ length: homeworkDays }, (_, index) => addDays(homeworkStartDate, index)),
    [homeworkStartDate, homeworkDays],
  );

  const allHomeworkFilesSelected = homeworkFiles.length === homeworkDays && homeworkFiles.every((file) => file !== null);

  const groupHomeworkRows = useMemo<GroupHomeworkRow[]>(() => {
    if (!group || group.students.length === 0) return [];
    const rows = new Map<string, GroupHomeworkRow>();
    for (const student of group.students) {
      for (const homework of homeworkByStudent[student.id] ?? []) {
        if (!homework.hasWorksheet) continue;
        const filename = homework.worksheetFilename ?? 'Домашка в PDF';
        const key = `${homework.startDate}::${filename}::${homework.worksheetPageCount ?? ''}`;
        if (!rows.has(key)) {
          rows.set(key, { key, startDate: homework.startDate, filename, pageCount: homework.worksheetPageCount ?? null });
        }
      }
    }
    return Array.from(rows.values())
      .filter((row) => {
        const matches = group.students.filter((student) => findHomeworkForRow(homeworkByStudent[student.id] ?? [], row)).length;
        return group.students.length === 1 || matches >= 2;
      })
      .sort((a, b) => b.startDate.localeCompare(a.startDate) || a.filename.localeCompare(b.filename));
  }, [group, homeworkByStudent]);

  const groupCardRows = useMemo<GroupCardRow[]>(() => {
    if (!group || group.students.length === 0) return [];
    const rows = new Map<string, GroupCardRow>();

    for (const student of group.students) {
      for (const history of reviewHistoryByStudent[student.id] ?? []) {
        if (history.dueCount <= 0) continue;
        const existing = rows.get(history.date);
        if (!existing || history.dueCount > existing.totalCards) {
          rows.set(history.date, { key: history.date, startDate: history.date, totalCards: history.dueCount });
        }
      }
    }

    for (const student of group.students) {
      for (const homework of homeworkByStudent[student.id] ?? []) {
        if (homework.totalCards <= 0 || rows.has(homework.startDate)) continue;
        rows.set(homework.startDate, {
          key: homework.startDate,
          startDate: homework.startDate,
          totalCards: homework.totalCards,
        });
      }
    }

    return Array.from(rows.values()).sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [group, homeworkByStudent, reviewHistoryByStudent]);

  const activeHomeworkCount = useMemo(() => {
    const today = localDateString(new Date());
    return groupHomeworkRows.filter((row) => row.startDate >= today).length;
  }, [groupHomeworkRows]);

  const nextLesson = useMemo(() => {
    if (!groupId) return null;
    const now = Date.now();
    return groupLessons
      .filter((lesson) => lesson.groupId === groupId && new Date(lesson.endsAt).getTime() > now)
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0] ?? null;
  }, [groupLessons, groupId]);

  const studentSlots = useMemo(() => {
    const students = group?.students ?? [];
    return Array.from({ length: Math.max(4, students.length) }, (_, index) => students[index] ?? null);
  }, [group]);

  if (!groupId) return <div className="banner banner--error">{uk ? 'Групу не знайдено' : 'Группа не найдена'}</div>;

  async function confirmDeleteGroup() {
    if (!group || !groupId || deletingGroup || deleteName.trim() !== group.name) return;
    setDeletingGroup(true);
    setError(null);
    try {
      await api.groups.remove(groupId);
      setDeleteOpen(false);
      setActionsOpen(false);
      navigate('/groups', { replace: true });
    } catch (e) {
      setError(toErrorMessage(e, t));
      setDeleteOpen(false);
    } finally {
      setDeletingGroup(false);
    }
  }

  function goBack() {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/groups');
    }
  }

  function membersChanged(updated: StudentGroup, count: number) {
    setGroup(updated);
    setError(null);
    setMessage(uk ? `Додано учнів: ${count}.` : `Добавлено учеников: ${count}.`);
    void loadHomeworkStatuses(updated).catch(e => setError(toErrorMessage(e, t)));
  }

  function changeHomeworkDays(value: number) {
    const next = Math.max(1, Math.min(31, value || 1));
    setHomeworkDays(next);
    setHomeworkFiles((current) => Array.from({ length: next }, (_, index) => current[index] ?? null));
  }

  function setHomeworkFile(index: number, file: File | null) {
    setHomeworkFiles((current) => current.map((existing, currentIndex) => currentIndex === index ? file : existing));
  }

  function removeHomeworkFile(index: number) {
    setHomeworkFile(index, null);
    const input = document.getElementById(`group-homework-pdf-${index}`) as HTMLInputElement | null;
    if (input) input.value = '';
  }

  function moveHomeworkFile(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= homeworkFiles.length) return;
    setHomeworkFiles((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function createGroupHomework(event: FormEvent) {
    event.preventDefault();
    if (!group || group.students.length === 0 || !allHomeworkFilesSelected || creatingHomework) return;
    setCreatingHomework(true);
    setError(null);
    setMessage(null);
    try {
      for (let index = 0; index < homeworkFiles.length; index += 1) {
        const file = homeworkFiles[index];
        if (!file) continue;
        await api.groups.createPdfHomework(groupId!, homeworkDates[index], file);
      }
      setHomeworkFiles(Array.from({ length: homeworkDays }, () => null));
      setMessage(uk ? `Готово: ${homeworkDays} домашніх робіт видано всій групі.` : `Готово: ${homeworkDays} домашних работ выдано всей группе.`);
      await loadHomeworkStatuses(group);
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setCreatingHomework(false);
    }
  }

  async function deleteGroupHomework(row: GroupHomeworkRow) {
    if (!group || deletingHomeworkKey) return;
    const homeworks = group.students
      .map((student) => findHomeworkForRow(homeworkByStudent[student.id] ?? [], row))
      .filter((homework): homework is Homework => Boolean(homework));
    if (homeworks.length === 0) return;

    const confirmed = window.confirm(
      uk
        ? `Видалити «${displayFilename(row.filename, uk)}» у всієї групи? Домашнє завдання зникне в ${homeworks.length} учнів. Якщо хтось уже здав його, здану роботу теж буде видалено.`
        : `Удалить «${row.filename}» у всей группы? Домашка исчезнет у ${homeworks.length} учеников. Если кто-то уже сдал её, сданная работа тоже будет удалена.`,
    );
    if (!confirmed) return;

    setDeletingHomeworkKey(row.key);
    setError(null);
    setMessage(null);
    try {
      await Promise.all(homeworks.map((homework) => api.homeworks.remove(homework.id)));
      setMessage(uk ? `Домашнє завдання «${displayFilename(row.filename, uk)}» видалено у всієї групи.` : `Домашка «${row.filename}» удалена у всей группы.`);
      await loadHomeworkStatuses(group);
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setDeletingHomeworkKey(null);
    }
  }

  async function createCard(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const count = await api.groups.createCard(groupId!, startDate, question.trim(), answer.trim());
      setQuestion('');
      setAnswer('');
      setMessage(uk ? `Картку створено для ${count} учнів.` : `Карточка создана для ${count} учеников.`);
      await loadHomeworkStatuses(group);
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function makePreview(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    try {
      setPreview(await api.cards.importPreview(rawText, '->', '\n'));
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function importCards() {
    if (!preview || preview.cards.length === 0) return;
    setError(null);
    setMessage(null);
    try {
      const created = await api.groups.importCards(groupId!, startDate, preview.cards);
      const studentCount = group?.students.length ?? 0;
      setMessage(uk ? `Готово: ${preview.cards.length} карток видано ${studentCount} учням (${created} індивідуальних карток).` : `Готово: ${preview.cards.length} карточек выдано ${studentCount} ученикам (${created} индивидуальных карточек).`);
      setPreview(null);
      setRawText('');
      await loadHomeworkStatuses(group);
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  return (
    <div className="group-detail-dashboard">
      <button className="group-detail-back" type="button" onClick={goBack}>← <span>Назад</span></button>

      <div className="group-detail-heading">
        <div>
          <h1>{group?.name ?? (uk ? 'Група' : 'Группа')}</h1>
          <p>{service ? (uk ? 'Керуйте учнями та домашніми завданнями для всієї групи.' : 'Управляйте учениками и домашними заданиями для всей группы.') : uk ? 'Керуйте учнями, домашніми завданнями та картками для всієї групи.' : 'Управляйте учениками, домашними заданиями и карточками для всей группы.'}</p>
        </div>
      </div>

      {error && <div className="banner banner--error">{error}</div>}
      {message && <div className="banner banner--success">{message}</div>}

      <div className="group-summary-grid">
        <button type="button" className="group-summary-card" onClick={() => setPageTab('students')}>
          <div className="group-summary-card__icon group-summary-card__icon--orange">♙</div>
          <div><strong>{group?.students.length ?? 0}</strong><span>{uk ? 'учнів' : 'ученика'}</span></div>
          <small>{uk ? 'Перейти до учнів →' : 'Перейти к ученикам →'}</small>
        </button>
        <button type="button" className="group-summary-card" onClick={() => setPageTab('homework')}>
          <div className="group-summary-card__icon group-summary-card__icon--yellow">▤</div>
          <div><strong>{activeHomeworkCount}</strong><span>{uk ? 'активне ДЗ' : 'активное ДЗ'}</span></div>
          <small>{uk ? 'Перейти до домашніх завдань →' : 'Перейти к домашним заданиям →'}</small>
        </button>
        <div className="group-summary-card group-summary-card--lesson">
          <div className="group-summary-card__icon group-summary-card__icon--green">▣</div>
          <div>
            <span>{uk ? 'Наступний урок' : 'Следующий урок'}</span>
            <strong className="group-summary-card__lesson">{!group ? <SkeletonText width={110} /> : nextLesson ? (isNativeLesson(nextLesson) ? lessonDateLabel(nextLesson, uk ? 'UK' : 'RU') : formatNextLesson(nextLesson.startsAt, uk)) : '—'}</strong>
          </div>
          {!group ? <small><span className="mc-skeleton" aria-hidden="true" style={{ color: 'transparent', display: 'inline-block' }}>{uk ? 'відкрити урок →' : 'открыть урок →'}</span></small> : nextLesson ? (
            <small><Link to={`/teacher/lessons/${encodeURIComponent(nextLesson.eventId)}`}>{nextLesson.title} · {uk ? 'відкрити урок →' : 'открыть урок →'}</Link></small>
          ) : (
            <small>{uk ? 'Найближчих уроків групи в календарі немає' : 'Ближайших уроков группы в календаре нет'}</small>
          )}
        </div>
      </div>

      <div className="group-detail-tabs">
        <button className={pageTab === 'overview' ? 'active' : ''} onClick={() => setPageTab('overview')}><span>{uk ? 'Огляд' : 'Обзор'}</span></button>
        <button className={pageTab === 'students' ? 'active' : ''} onClick={() => setPageTab('students')}><span>{uk ? 'Учні' : 'Ученики'}</span></button>
        <button className={pageTab === 'lessons' ? 'active' : ''} onClick={() => setPageTab('lessons')}><span>Уроки</span></button>
        <button className={pageTab === 'homework' ? 'active' : ''} onClick={() => setPageTab('homework')}><span>{uk ? 'Домашні завдання' : 'Домашние задания'}</span></button>
        {!service && <button className={pageTab === 'cards' ? 'active' : ''} onClick={() => setPageTab('cards')}><span>{uk ? 'Картки' : 'Карточки'}</span></button>}
        {!service && <button type="button" onClick={() => navigate(`/groups/${groupId}/month-plan`)}><span>{uk ? 'План на місяць' : 'План на месяц'}</span></button>}
        <div className="group-detail-tabs__spacer" />
        {!service && <button className="group-message-btn" type="button" disabled>✉ <span>{uk ? 'Написати групі' : 'Написать группе'}</span></button>}
        <div className="group-actions-menu">
          <button className="teacher-more-btn" type="button" aria-label={uk ? 'Дії з групою' : 'Действия с группой'}
            aria-expanded={actionsOpen} aria-haspopup="menu" title={uk ? 'Додатково' : 'Дополнительно'}
            onClick={() => setActionsOpen(open => !open)}>⋮</button>
          {actionsOpen && <div className="group-actions-dropdown" role="menu">
            <button type="button" role="menuitem" className="group-actions-delete"
              onClick={() => { setActionsOpen(false); setDeleteName(''); setDeleteOpen(true); }}>
              {uk ? 'Видалити групу' : 'Удалить группу'}
            </button>
          </div>}
        </div>
      </div>

      {deleteOpen && <div className="group-delete-overlay">
        <div className="group-delete-dialog" role="alertdialog" aria-modal="true"
          aria-labelledby="group-delete-title" aria-describedby="group-delete-description">
          <h2 id="group-delete-title">{uk ? 'Видалити групу' : 'Удалить группу'} «{group?.name}»?</h2>
          <p id="group-delete-description">
            {uk
              ? 'Група зникне зі списку. Учні, їхні домашні завдання, картки та історія занять збережуться. Якщо в групи є поточні або майбутні уроки, видалення буде заблоковано, поки ти їх не перенесеш або не скасуєш.'
              : 'Группа исчезнет из списка. Ученики, их домашние задания, карточки и история занятий сохранятся. Если у группы есть текущие или будущие уроки, удаление будет заблокировано, пока ты их не перенесёшь или не отменишь.'}
          </p>
          <label className="group-delete-label" htmlFor="group-delete-confirm-name">
            {uk ? 'Введи точну назву групи для підтвердження:' : 'Введи точное название группы для подтверждения:'}
          </label>
          <input id="group-delete-confirm-name" className="input" autoFocus
            value={deleteName} disabled={deletingGroup}
            onChange={event => setDeleteName(event.target.value)}
            placeholder={group?.name ?? ''} />
          <div className="group-delete-actions">
            <button className="btn btn--secondary" type="button" disabled={deletingGroup}
              onClick={() => { setDeleteOpen(false); setDeleteName(''); }}>{uk ? 'Скасувати' : 'Отмена'}</button>
            <button className="btn btn--danger" type="button"
              disabled={deletingGroup || !group || deleteName.trim() !== group.name}
              onClick={() => void confirmDeleteGroup()}>
              {deletingGroup ? (uk ? 'Видалення…' : 'Удаление…') : (uk ? 'Видалити групу' : 'Удалить группу')}
            </button>
          </div>
        </div>
      </div>}

      {pageTab === 'overview' && (
        <>
          <div className="group-overview-grid">
            <section className="group-overview-card">
              <div className="group-overview-card__header">
                <div>
                  <h2>{uk ? 'Огляд домашніх завдань' : 'Обзор домашних заданий'}</h2>
                  <p>{uk ? '✓: учень здав PDF, ✕: ще не здав.' : '✓ — ученик сдал PDF, ✕ — ещё не сдал.'}</p>
                </div>
                <button className="group-refresh-btn" type="button" onClick={() => loadHomeworkStatuses()} disabled={loadingHomeworkStatus}>
                  {loadingHomeworkStatus ? (uk ? 'Оновлюємо…' : 'Обновляем…') : (uk ? 'Оновити' : 'Обновить')}
                </button>
              </div>

              {!group || loadingHomeworkStatus ? (
                <div className="teacher-empty-state mc-skeleton-real" role="status" aria-label={t('common.loading')}><SkeletonText width={230} /></div>
              ) : groupHomeworkRows.length === 0 ? (
                <div className="teacher-empty-state">{uk ? 'Групових PDF-домашніх завдань поки немає.' : 'Групповых PDF-домашек пока нет.'}</div>
              ) : (
                <div className="group-homework-table-wrap">
                  <table className="group-homework-table group-homework-table--compact">
                    <thead>
                      <tr>
                        <th>{uk ? 'Назва завдання' : 'Название задания'}</th>
                        <th>{uk ? 'Дата завдання' : 'Дата задания'}</th>
                        {studentSlots.map((student, index) => student ? (
                          <th key={student.id}>
                            <span className="group-table-avatar">{student.fullName.charAt(0).toUpperCase()}</span>
                            <span>{student.fullName}</span>
                          </th>
                        ) : (
                          <th key={`empty-homework-slot-${index}`}>
                            <span className="group-table-avatar" style={{ opacity: 0.45 }}>+</span>
                            <span className="muted">{uk ? 'Вільно' : 'Свободно'}</span>
                          </th>
                        ))}
                        <th aria-label={uk ? 'Дії' : 'Действия'} style={{ width: 54 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {groupHomeworkRows.map((row) => (
                        <tr key={row.key}>
                          <td><span className="group-pdf-icon">PDF</span><span>{displayFilename(row.filename, uk)}</span></td>
                          <td>{formatDate(row.startDate, uk)}</td>
                          {studentSlots.map((student, index) => {
                            if (!student) return <td key={`empty-homework-status-${index}`}><span className="muted">—</span></td>;
                            const homework = findHomeworkForRow(homeworkByStudent[student.id] ?? [], row);
                            return (
                              <td key={student.id}>
                                {homework ? (
                                  <Link className={`group-status-dot ${homework.submitted ? 'is-done' : 'is-missed'}`} to={`/teacher/students/${student.id}/homeworks/${homework.id}`}>
                                    {homework.submitted ? '✓' : '✕'}
                                  </Link>
                                ) : <span className="muted">—</span>}
                              </td>
                            );
                          })}
                          <td style={{ position: 'relative', textAlign: 'right' }}>
                            <details style={{ position: 'relative', display: 'inline-block' }}>
                              <summary
                                aria-label={uk ? 'Дії з домашнім завданням' : 'Действия с домашкой'}
                                title={uk ? 'Дії' : 'Действия'}
                                style={{ cursor: 'pointer', listStyle: 'none', fontSize: 24, lineHeight: 1, padding: '8px 10px', userSelect: 'none' }}
                              >⋮</summary>
                              <div style={{ position: 'absolute', right: 0, top: '100%', zIndex: 20, minWidth: 170, padding: 6, background: 'var(--teacher-surface, #fff)', border: '1px solid var(--teacher-border, #eadfd8)', borderRadius: 12, boxShadow: '0 10px 30px rgba(15,23,42,.12)' }}>
                                <button
                                  type="button"
                                  disabled={deletingHomeworkKey === row.key}
                                  onClick={() => void deleteGroupHomework(row)}
                                  style={{ width: '100%', border: 0, background: 'transparent', color: 'var(--teacher-selected-text, #c2410c)', fontWeight: 700, textAlign: 'left', padding: '10px 12px', cursor: 'pointer' }}
                                >
                                  {deletingHomeworkKey === row.key ? (uk ? 'Видаляємо…' : 'Удаляем…') : (uk ? 'Видалити домашнє завдання' : 'Удалить домашку')}
                                </button>
                              </div>
                            </details>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {!service && <section className="group-overview-card">
              <div className="group-overview-card__header">
                <div>
                  <h2>{uk ? 'Огляд карток' : 'Обзор карточек'}</h2>
                  <p>{uk ? 'Кожен рядок: день повторення. ✓: денні картки виконано, ✕: не завершено.' : 'Каждая строка — день повторения. ✓ — дневные карточки выполнены, ✕ — не завершены.'}</p>
                </div>
              </div>

              {!group || loadingHomeworkStatus ? (
                <div className="teacher-empty-state mc-skeleton-real" role="status" aria-label={t('common.loading')}><SkeletonText width={230} /></div>
              ) : groupCardRows.length === 0 ? (
                <div className="teacher-empty-state">{uk ? 'Групових карток поки немає.' : 'Групповых карточек пока нет.'}</div>
              ) : (
                <div className="group-homework-table-wrap">
                  <table className="group-homework-table group-homework-table--compact">
                    <thead>
                      <tr>
                        <th>{uk ? 'Картки на день' : 'Карточки на день'}</th>
                        <th>{uk ? 'Дата повторення' : 'Дата повторения'}</th>
                        {studentSlots.map((student, index) => student ? (
                          <th key={student.id}>
                            <span className="group-table-avatar">{student.fullName.charAt(0).toUpperCase()}</span>
                            <span>{student.fullName}</span>
                          </th>
                        ) : (
                          <th key={`empty-card-slot-${index}`}>
                            <span className="group-table-avatar" style={{ opacity: 0.45 }}>+</span>
                            <span className="muted">{uk ? 'Вільно' : 'Свободно'}</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {groupCardRows.map((row) => (
                        <tr key={row.key}>
                          <td><span className="group-card-set-icon">▥</span><span>{uk ? 'Картки' : 'Карточки'} · {row.totalCards} шт.</span></td>
                          <td>{formatDate(row.startDate, uk)}</td>
                          {studentSlots.map((student, index) => {
                            if (!student) return <td key={`empty-card-status-${index}`}><span className="muted">—</span></td>;
                            const history = findReviewHistoryForRow(reviewHistoryByStudent[student.id] ?? [], row);
                            const fallbackHomework = findCardHomeworkForRow(homeworkByStudent[student.id] ?? [], row);
                            const completed = history ? history.status === 'COMPLETED' : fallbackHomework?.status === 'COMPLETED';
                            const hasData = Boolean(history || fallbackHomework);
                            const title = history
                              ? (uk ? `Виконано ${history.completedCount} з ${history.dueCount}` : `Выполнено ${history.completedCount} из ${history.dueCount}`)
                              : fallbackHomework
                                ? (uk ? `Набір призначено: ${fallbackHomework.totalCards} карток` : `Набор назначен: ${fallbackHomework.totalCards} карточек`)
                                : undefined;
                            return (
                              <td key={student.id}>
                                {hasData ? (
                                  <span className={`group-status-dot ${completed ? 'is-done' : 'is-missed'}`} title={title}>
                                    {completed ? '✓' : '✕'}
                                  </span>
                                ) : <span className="muted">—</span>}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>}
          </div>

          {!service && <div className="group-tip">💡 <strong>{uk ? 'Порада:' : 'Совет:'}</strong>&nbsp; {uk ? 'використовуйте вкладки вище, щоб окремо керувати учнями, домашніми завданнями та картками.' : 'используйте вкладки выше, чтобы управлять учениками, домашними заданиями и карточками отдельно.'}</div>}
        </>
      )}

      {pageTab === 'students' && (
        <section className="group-members-card">
          <div className="group-members-card__header">
            <div>
              <h2>{uk ? 'Учні групи' : 'Ученики группы'}</h2>
              <p>{uk ? 'Усі учні цієї групи. Тут можна відкрити профіль учня або додати нового.' : 'Все ученики этой группы. Здесь можно открыть профиль ученика или добавить нового.'}</p>
            </div>
            <span>{group?.students.length ?? 0} {uk ? 'учнів' : 'учеников'}</span>
          </div>
          <div className="group-member-list">
            {group?.students.map((student, index) => (
              <div className="group-member-row" key={student.id}>
                <span className={`teacher-member-avatar teacher-member-avatar--${index % 4}`}>{student.fullName.charAt(0).toUpperCase()}</span>
                <div><strong>{student.fullName}</strong><span>{student.email ?? (uk ? 'Email не вказано' : 'Email не указан')}</span></div>
                <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>{!service && <Link to={`/students/${student.id}/month-plan`} className="teacher-action-chip">{uk ? 'План на місяць' : 'План на месяц'}</Link>}<Link to={`/students/${student.id}`} className="group-member-open">{uk ? 'Відкрити учня' : 'Открыть ученика'}</Link></div>
              </div>
            ))}
          </div>
          {group && <GroupStudentPicker key={group.id} group={group} onChanged={membersChanged} />}
        </section>
      )}

      {pageTab === 'lessons' && (
        <section className="group-work-card">
          <div className="group-members-card__header">
            <div>
              <h2>{uk ? 'Уроки групи' : 'Уроки группы'}</h2>
              <p>{service ? (uk ? 'Усі заняття цієї групи. Відкрийте урок, щоб побачити робочий зошит, відповіді та домашні завдання.' : 'Все занятия этой группы. Откройте урок, чтобы увидеть рабочую тетрадь, ответы и домашние задания.') : uk ? 'Усі заняття цієї групи. Відкрийте урок, щоб побачити транскрипцію, робочий аркуш, відповіді, домашні завдання та нотатки.' : 'Все занятия этой группы. Откройте урок, чтобы увидеть транскрипцию, рабочий лист, ответы, домашние задания и заметки.'}</p>
            </div>
            <span>{groupLessons.filter((lesson) => lesson.groupId === groupId).length} {uk ? 'уроків' : 'уроков'}</span>
          </div>

          {groupLessons.filter((lesson) => lesson.groupId === groupId).length === 0 ? (
            <div className="teacher-empty-state">{uk ? 'Уроків групи поки немає.' : 'Уроков группы пока нет.'}</div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {groupLessons
                .filter((lesson) => lesson.groupId === groupId)
                .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())
                .map((lesson) => {
                  const isFuture = new Date(lesson.startsAt).getTime() > Date.now();
                  return (
                    <Link
                      key={lesson.eventId}
                      to={`/teacher/lessons/${encodeURIComponent(lesson.eventId)}`}
                      style={{
                        textDecoration: 'none',
                        color: 'inherit',
                        border: '1px solid var(--border)',
                        borderRadius: 16,
                        padding: '15px 17px',
                        background: 'var(--teacher-surface, #fff)',
                        display: 'grid',
                        gridTemplateColumns: 'minmax(170px, 220px) 1fr auto',
                        gap: 16,
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <strong>{formatGroupLessonDate(lesson.startsAt, uk)}</strong>
                        <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{isNativeLesson(lesson) ? lessonDurationLabel(lesson, uk ? 'UK' : 'RU') : formatGroupLessonTime(lesson.startsAt, lesson.endsAt, uk)}</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800 }}>{lesson.title}</div>
                        <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{group?.students.length ?? 0} {uk ? 'учнів у групі' : 'учеников в группе'}</div>
                      </div>
                      <span className={`pill ${isFuture ? 'pill--pending' : 'pill--learned'}`}>{isFuture ? (uk ? 'заплановано' : 'запланирован') : (uk ? 'проведено' : 'проведён')}</span>
                    </Link>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {pageTab === 'homework' && (
        <section className="group-work-card">
          <h2>{uk ? 'Задати PDF-домашнє завдання всій групі' : 'Задать PDF-домашку всей группе'}</h2>
          <form className="stack" onSubmit={createGroupHomework}>
            <div className="group-homework-options">
              <label className="field"><span className="field__label">{uk ? 'Перший день' : 'Первый день'}</span><input className="input" type="date" value={homeworkStartDate} onChange={(e) => setHomeworkStartDate(e.target.value)} disabled={creatingHomework} required /></label>
              <label className="field"><span className="field__label">{uk ? 'На скільки днів' : 'На сколько дней'}</span><input className="input" type="number" min={1} max={31} value={homeworkDays} onChange={(e) => changeHomeworkDays(Number(e.target.value))} disabled={creatingHomework} required /></label>
            </div>
            <div className="group-day-grid">
              {homeworkDates.map((date, index) => {
                const file = homeworkFiles[index];
                return (
                  <div key={`${date}-${index}`} className="group-day-card">
                    <div className="group-day-card__head">
                      <div><strong>День {index + 1}</strong><span>{formatDate(date, uk)}</span></div>
                      {file && <div><button type="button" className="mini-icon-btn" disabled={index === 0} onClick={() => moveHomeworkFile(index, -1)}>↑</button><button type="button" className="mini-icon-btn" disabled={index === homeworkDays - 1} onClick={() => moveHomeworkFile(index, 1)}>↓</button><button type="button" className="mini-delete-btn" onClick={() => removeHomeworkFile(index)}>{uk ? 'Видалити' : 'Удалить'}</button></div>}
                    </div>
                    <div className="row" style={{ alignItems: 'end', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ flex: '1 1 360px' }}>
                        <input
                          id={`group-homework-pdf-${index}`}
                          type="file"
                          accept="application/pdf,.pdf"
                          disabled={creatingHomework}
                          onChange={(event) => setHomeworkFile(index, event.target.files?.[0] ?? null)}
                          style={{ display: 'none' }}
                        />
                        <label
                          htmlFor={`group-homework-pdf-${index}`}
                          className="input"
                          style={{ display: 'flex', alignItems: 'center', minHeight: 46, cursor: creatingHomework ? 'default' : 'pointer', color: file ? 'var(--teacher-text, #172033)' : 'var(--teacher-muted, #6d7890)' }}
                        >
                          {file ? file.name : (uk ? 'Вибрати PDF з комп’ютера' : 'Выбрать PDF с компьютера')}
                        </label>
                      </div>
                      <div style={{ paddingBottom: 1 }}>
                        <GoogleDrivePdfPicker disabled={creatingHomework} onSelect={(driveFile) => setHomeworkFile(index, driveFile)} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {!allHomeworkFilesSelected && <div className="banner banner--info">{service ? (uk ? 'Потрібно вибрати PDF для кожного дня.' : 'Нужно выбрать PDF для каждого дня.') : uk ? 'Потрібно вибрати PDF для кожного дня: з комп’ютера або з Google Drive.' : 'Нужно выбрать PDF для каждого дня — с компьютера или из Google Drive.'}</div>}
            <button className="btn group-submit-btn" type="submit" disabled={!group || group.students.length === 0 || !allHomeworkFilesSelected || creatingHomework}>{creatingHomework ? (uk ? 'Створюємо домашні завдання…' : 'Создаём домашки…') : (uk ? `Задати групі на ${homeworkDays} дн.` : `Задать группе на ${homeworkDays} дн.`)}</button>
          </form>
        </section>
      )}

      {pageTab === 'cards' && (
        <section className="group-work-card">
          <h2>{uk ? 'Видати картки всій групі' : 'Выдать карточки всей группе'}</h2>
          <label className="field"><span className="field__label">{uk ? 'Дата початку' : 'Дата начала'}</span><input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required /></label>
          <div className="group-card-tabs"><button type="button" className={cardTab === 'manual' ? 'active' : ''} onClick={() => setCardTab('manual')}>{uk ? 'Вручну' : 'Вручную'}</button><button type="button" className={cardTab === 'import' ? 'active' : ''} onClick={() => setCardTab('import')}>{uk ? 'Імпорт' : 'Импорт'}</button></div>
          {cardTab === 'manual' ? (
            <form onSubmit={createCard}><label className="field"><span className="field__label">{uk ? 'Питання' : 'Вопрос'}</span><input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} required /></label><label className="field"><span className="field__label">{uk ? 'Правильна відповідь' : 'Правильный ответ'}</span><input className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} required /></label><button className="btn" type="submit" disabled={!group || group.students.length === 0}>{uk ? 'Додати всій групі' : 'Добавить всей группе'}</button></form>
          ) : (
            <div><form onSubmit={makePreview}><label className="field"><span className="field__label">{uk ? 'Текст для імпорту' : 'Текст для импорта'}</span><textarea className="textarea" value={rawText} onChange={(e) => setRawText(e.target.value)} placeholder={'2 + 2 -> 4 | 3 | 5 | 6\n3 + 3 -> 6 | 5 | 7 | 9'} required /></label><button className="btn btn--secondary" type="submit">{uk ? 'Попередній перегляд' : 'Предпросмотр'}</button></form>{preview && <div className="group-preview"><h3>{uk ? 'Карток:' : 'Карточек:'} {preview.cards.length}</h3>{preview.cards.map((card, index) => <div className="list-row" key={index}><div><div className="list-row__title">{card.question}</div><div className="muted">{uk ? 'Відповідь:' : 'Ответ:'} {card.correctAnswer}</div></div></div>)}<button className="btn" type="button" onClick={importCards} disabled={!group || group.students.length === 0 || preview.cards.length === 0}>{uk ? `Видати ${preview.cards.length} карток всій групі` : `Выдать ${preview.cards.length} карточек всей группе`}</button></div>}</div>
          )}
        </section>
      )}
    </div>
  );
}

const PDF_FALLBACK_NAME = 'Домашка в PDF';

function displayFilename(filename: string, uk: boolean) {
  return uk && filename === PDF_FALLBACK_NAME ? 'Домашнє завдання в PDF' : filename;
}

function findHomeworkForRow(homeworks: Homework[], row: GroupHomeworkRow) {
  return homeworks.find((homework) => homework.hasWorksheet && homework.startDate === row.startDate && (homework.worksheetFilename ?? 'Домашка в PDF') === row.filename && (homework.worksheetPageCount ?? null) === row.pageCount);
}

function findCardHomeworkForRow(homeworks: Homework[], row: GroupCardRow) {
  return homeworks.find((homework) => homework.totalCards > 0 && homework.startDate === row.startDate);
}

function findReviewHistoryForRow(history: DailyReviewHistoryItem[], row: GroupCardRow) {
  return history.find((item) => item.date === row.startDate && item.dueCount > 0);
}

function addDays(dateString: string, days: number) {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return localDateString(date);
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(date: string, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${date}T00:00:00`));
}

function formatNextLesson(value: string, uk = false) {
  const locale = uk ? 'uk-UA' : 'ru-RU';
  const lessonDate = new Date(value);
  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const lessonKey = localDateString(lessonDate);
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(lessonDate);
  if (lessonKey === localDateString(today)) return uk ? `Сьогодні, ${time}` : `Сегодня, ${time}`;
  if (lessonKey === localDateString(tomorrow)) return uk ? `Завтра, ${time}` : `Завтра, ${time}`;
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(lessonDate);
}


function formatGroupLessonDate(value: string, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Berlin',
  }).format(new Date(value));
}

function formatGroupLessonTime(start: string, end: string, uk = false) {
  const format = new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Berlin',
  });
  return `${format.format(new Date(start))}–${format.format(new Date(end))}`;
}
