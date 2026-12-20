import { useProductMode } from '../../product/productMode';
import { SkeletonText, rememberCount, rememberedCount } from '../../components/Skeleton';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { PupilsGroupsTabs } from '../../components/PupilsGroupsTabs';
import { PupilsToolbar, useAddRequest } from '../../components/PupilsToolbar';
import { useOptionalUser } from '../../auth/AuthContext';
import { canPreviewBoard } from '../../features/online-classes/boardPreview';
import { TeacherIcon } from '../../components/TeacherIcon';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { StudentGroup, StudentListItem } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';

export function GroupsPage() {
  const { t, language } = useI18n();
  const uk = language === 'UK';
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [name, setName] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  useAddRequest(() => setCreateOpen(true));
  const stundoLook = useProductMode() === 'STUNDO';
  const userId = useOptionalUser()?.id;
  const oneLine = canPreviewBoard(userId) || stundoLook;
  // The number of groups seen last time decides how many placeholders loading shows.
  const expectedCount = rememberedCount('groups', userId);
  const [showInactive, setShowInactive] = useState(false);
  const [query, setQuery] = useState('');
  // A group is inactive when none of its pupils is active any more.
  const groupActive = (group: StudentGroup) => group.students.length === 0 || group.students.some(student => student.status === 'ACTIVE');
  const activeGroups = groups.filter(groupActive);
  const inactiveGroups = groups.filter(group => !groupActive(group));
  const listedGroups = oneLine ? activeGroups.length : groups.length;
  useEffect(() => { if (!loading) rememberCount('groups', userId, listedGroups); }, [loading, listedGroups, userId]);
  const needle = query.trim().toLocaleLowerCase();
  const shownGroups = oneLine
    ? (showInactive ? inactiveGroups : activeGroups).filter(group => !needle
      || [group.name, ...group.students.map(student => student.fullName)].join(' ').toLocaleLowerCase().includes(needle))
    : groups;

  async function reload() {
    const [groupList, studentList] = await Promise.all([
      api.groups.list(),
      api.students.list(),
    ]);
    setGroups(groupList);
    setStudents(studentList);
    setLoading(false);
  }

  useEffect(() => {
    reload().catch((e) => {
      setError(toErrorMessage(e, t));
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const availableStudents = useMemo(
    () => students.filter((student) => !selectedStudentIds.includes(student.id)),
    [students, selectedStudentIds],
  );

  const selectedStudents = useMemo(
    () => selectedStudentIds.map((id) => students.find((student) => student.id === id)).filter((student): student is StudentListItem => Boolean(student)),
    [students, selectedStudentIds],
  );

  const totalStudentsInGroups = useMemo(() => {
    const ids = new Set<string>();
    groups.forEach((group) => group.students.forEach((student) => ids.add(student.id)));
    return ids.size;
  }, [groups]);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || selectedStudentIds.length === 0 || creating) return;
    setCreating(true);
    setError(null);
    try {
      await api.groups.create(name.trim(), selectedStudentIds);
      setName('');
      setSelectedStudentIds([]);
      setCreateOpen(false);
      await reload();
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setCreating(false);
    }
  }

  function addStudent(studentId: string) {
    if (!studentId || selectedStudentIds.includes(studentId)) return;
    setSelectedStudentIds((current) => [...current, studentId]);
  }

  function removeStudent(studentId: string) {
    setSelectedStudentIds((current) => current.filter((item) => item !== studentId));
  }

  return (
    <div className="teacher-groups-page">
      {oneLine ? <PupilsToolbar showInactive={showInactive} onShowInactive={setShowInactive} activeCount={activeGroups.length}
        inactiveCount={inactiveGroups.length} query={query} onQuery={setQuery} /> : <>
      <PupilsGroupsTabs />
      <div className="teacher-page-heading teacher-heading-row">
        <div><h1>{uk ? 'Мої групи' : 'Мои группы'}</h1><p>{uk ? 'Учні, спільні матеріали та історія занять' : 'Ученики, общие материалы и история занятий'}</p></div>
        <button className="btn" type="button" aria-expanded={createOpen} aria-controls="teacher-add-group" onClick={() => setCreateOpen(!createOpen)}>{createOpen ? (uk ? 'Закрити' : 'Закрыть') : (uk ? '+ Створити групу' : '+ Создать группу')}</button>
      </div></>}

      {error && <div className="banner banner--error">{error}</div>}

      {createOpen && <section className="teacher-group-create" id="teacher-add-group">
        <h2>{uk ? 'Створити нову групу' : 'Создать новую группу'}</h2>
        <form onSubmit={onCreate}>
          <label className="field">
            <span className="field__label">{uk ? 'Назва групи' : 'Название группы'}</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={uk ? 'Введіть назву групи' : 'Введите название группы'}
              disabled={creating}
              required
            />
          </label>

          <div className="field">
            <span className="field__label">{uk ? 'Учні' : 'Ученики'}</span>
            {selectedStudents.length > 0 && (
              <div className="teacher-group-chips">
                {selectedStudents.map((student) => (
                  <span className="teacher-group-chip" key={student.id}>
                    {student.fullName}
                    <button type="button" onClick={() => removeStudent(student.id)} aria-label={uk ? `Видалити ${student.fullName}` : `Удалить ${student.fullName}`}>×</button>
                  </span>
                ))}
              </div>
            )}

            <div className="teacher-student-picker">
              <select
                className="select teacher-student-picker__select"
                value=""
                onChange={(e) => addStudent(e.target.value)}
                disabled={creating || availableStudents.length === 0}
                aria-label={uk ? 'Вибрати наявного учня' : 'Выбрать существующего ученика'}
              >
                <option value="">{uk ? 'Вибрати учня' : 'Выбрать ученика'}</option>
                {availableStudents.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.fullName}{student.username ? ` — ${student.username}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="teacher-form-hint">
            <span>ⓘ</span>
            {uk ? 'Виберіть наявних учнів учителя. Email для додавання до групи не потрібен.' : 'Выберите существующих учеников преподавателя. Email для добавления в группу не нужен.'}
          </p>

          <button className="btn teacher-primary-btn" type="submit" disabled={creating || selectedStudentIds.length === 0}>
            {creating ? (uk ? 'Створюємо…' : 'Создаём…') : (uk ? 'Створити групу' : 'Создать группу')}
          </button>
        </form>
      </section>}

      {!oneLine && <section className="teacher-group-stats">
        <div className="teacher-stat-card">
          <div className="teacher-stat-card__icon teacher-stat-card__icon--blue">◎</div>
          <div><span>{uk ? 'Усього груп' : 'Всего групп'}</span><strong>{groups.length}</strong><small>{uk ? 'Створено в школі' : 'Создано в школе'}</small></div>
        </div>
        <div className="teacher-stat-card">
          <div className="teacher-stat-card__icon teacher-stat-card__icon--orange">◉</div>
          <div><span>{uk ? 'Усього учнів у групах' : 'Всего учеников в группах'}</span><strong>{totalStudentsInGroups}</strong><small>{uk ? 'Унікальних учнів' : 'Уникальных учеников'}</small></div>
        </div>
        <div className="teacher-stat-card">
          <div className="teacher-stat-card__icon teacher-stat-card__icon--green">▣</div>
          <div><span>{uk ? 'Усього учнів' : 'Всего учеников'}</span><strong>{students.length}</strong><small>{uk ? 'Доступно вчителю' : 'Доступно преподавателю'}</small></div>
        </div>
      </section>}

      {loading ? (
        expectedCount === 0
          ? <div className="teacher-empty-state mc-skeleton-real" role="status" aria-label={t('common.loading')}><SkeletonText width={170} /></div>
          // The real grid and the real tiles, only empty and shimmering, so nothing moves when the groups arrive.
          : <section className="teacher-groups-list mc-skeleton-real" role="status" aria-label={t('common.loading')}>
              {Array.from({ length: expectedCount }, (_, index) => <div key={index} className="teacher-group-tile" aria-hidden="true">
                <div className="teacher-group-tile-top"><span className="teacher-group-tile-icon mc-skeleton">&nbsp;</span><span className="teacher-group-tile-badge" style={{ visibility: 'hidden' }}>&nbsp;</span></div>
                <div className="teacher-group-tile-title"><h2><SkeletonText width={`${50 + ((index * 17) % 35)}%`} /></h2><p><SkeletonText width="70%" /></p></div>
                <div className="teacher-group-tile-footer"><div className="teacher-group-tile-avatars"><span className="mc-skeleton">&nbsp;</span></div><span><SkeletonText width={90} /></span><span className="teacher-group-tile-arrow" style={{ visibility: 'hidden' }}>↗</span></div>
              </div>)}
            </section>
      ) : shownGroups.length === 0 ? (
        <div className="teacher-empty-state">{oneLine && groups.length > 0 ? (needle ? (uk ? 'Групи не знайдено.' : 'Группы не найдены.') : showInactive ? (uk ? 'Неактивних груп немає.' : 'Неактивных групп нет.') : (uk ? 'Активних груп немає.' : 'Активных групп нет.')) : (uk ? 'Груп поки немає. Натисніть «Створити групу», щоб додати першу.' : 'Групп пока нет. Нажмите «Создать группу», чтобы добавить первую.')}</div>
      ) : (
        <section className="teacher-groups-list">
          {shownGroups.map(group => <Link className="teacher-group-tile" key={group.id} to={`/groups/${group.id}`}><div className="teacher-group-tile-top"><span className="teacher-group-tile-icon"><TeacherIcon name="groups" /></span><span className="teacher-group-tile-badge">{group.name.match(/\d+\s*класс/i)?.[0] || (uk ? 'Група' : 'Группа')}</span></div><div className="teacher-group-tile-title"><h2>{group.name}</h2><p>{uk ? 'Спільні матеріали та історія занять' : 'Общие материалы и история занятий'}</p></div><div className="teacher-group-tile-footer"><div className="teacher-group-tile-avatars">{group.students.slice(0,3).map(student=><span key={student.id} title={student.fullName}>{student.fullName.trim().charAt(0).toUpperCase()}</span>)}</div><span>{group.students.length} {studentWord(group.students.length, uk)}</span><span className="teacher-group-tile-arrow" aria-hidden="true">↗</span></div></Link>)}

        </section>
      )}
    </div>
  );
}

function studentWord(count: number, uk = false) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return uk ? 'учень' : 'ученик';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return uk ? 'учні' : 'ученика';
  return uk ? 'учнів' : 'учеников';
}
