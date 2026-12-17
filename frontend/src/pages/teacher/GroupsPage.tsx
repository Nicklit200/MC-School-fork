import { SkeletonTiles } from '../../components/Skeleton';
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
  const { t } = useI18n();
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [name, setName] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  useAddRequest(() => setCreateOpen(true));
  const oneLine = canPreviewBoard(useOptionalUser()?.id);
  const [showInactive, setShowInactive] = useState(false);
  const [query, setQuery] = useState('');
  // A group is inactive when none of its pupils is active any more.
  const groupActive = (group: StudentGroup) => group.students.length === 0 || group.students.some(student => student.status === 'ACTIVE');
  const activeGroups = groups.filter(groupActive);
  const inactiveGroups = groups.filter(group => !groupActive(group));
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
        <div><h1>Мои группы</h1><p>Ученики, общие материалы и история занятий</p></div>
        <button className="btn" type="button" aria-expanded={createOpen} aria-controls="teacher-add-group" onClick={() => setCreateOpen(!createOpen)}>{createOpen ? 'Закрыть' : '+ Создать группу'}</button>
      </div></>}

      {error && <div className="banner banner--error">{error}</div>}

      {createOpen && <section className="teacher-group-create" id="teacher-add-group">
        <h2>Создать новую группу</h2>
        <form onSubmit={onCreate}>
          <label className="field">
            <span className="field__label">Название группы</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Введите название группы"
              disabled={creating}
              required
            />
          </label>

          <div className="field">
            <span className="field__label">Ученики</span>
            {selectedStudents.length > 0 && (
              <div className="teacher-group-chips">
                {selectedStudents.map((student) => (
                  <span className="teacher-group-chip" key={student.id}>
                    {student.fullName}
                    <button type="button" onClick={() => removeStudent(student.id)} aria-label={`Удалить ${student.fullName}`}>×</button>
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
                aria-label="Выбрать существующего ученика"
              >
                <option value="">Выбрать ученика</option>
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
            Выберите существующих учеников преподавателя. Email для добавления в группу не нужен.
          </p>

          <button className="btn teacher-primary-btn" type="submit" disabled={creating || selectedStudentIds.length === 0}>
            {creating ? 'Создаём…' : 'Создать группу'}
          </button>
        </form>
      </section>}

      {!oneLine && <section className="teacher-group-stats">
        <div className="teacher-stat-card">
          <div className="teacher-stat-card__icon teacher-stat-card__icon--blue">◎</div>
          <div><span>Всего групп</span><strong>{groups.length}</strong><small>Создано в школе</small></div>
        </div>
        <div className="teacher-stat-card">
          <div className="teacher-stat-card__icon teacher-stat-card__icon--orange">◉</div>
          <div><span>Всего учеников в группах</span><strong>{totalStudentsInGroups}</strong><small>Уникальных учеников</small></div>
        </div>
        <div className="teacher-stat-card">
          <div className="teacher-stat-card__icon teacher-stat-card__icon--green">▣</div>
          <div><span>Всего учеников</span><strong>{students.length}</strong><small>Доступно преподавателю</small></div>
        </div>
      </section>}

      {loading ? (
        <SkeletonTiles count={8} label={t('common.loading')} />
      ) : shownGroups.length === 0 ? (
        <div className="teacher-empty-state">{oneLine && groups.length > 0 ? (needle ? 'Группы не найдены.' : showInactive ? 'Неактивных групп нет.' : 'Активных групп нет.') : 'Групп пока нет. Нажмите «Создать группу», чтобы добавить первую.'}</div>
      ) : (
        <section className="teacher-groups-list">
          {shownGroups.map(group => <Link className="teacher-group-tile" key={group.id} to={`/groups/${group.id}`}><div className="teacher-group-tile-top"><span className="teacher-group-tile-icon"><TeacherIcon name="groups" /></span><span className="teacher-group-tile-badge">{group.name.match(/\d+\s*класс/i)?.[0] || 'Группа'}</span></div><div className="teacher-group-tile-title"><h2>{group.name}</h2><p>Общие материалы и история занятий</p></div><div className="teacher-group-tile-footer"><div className="teacher-group-tile-avatars">{group.students.slice(0,3).map(student=><span key={student.id} title={student.fullName}>{student.fullName.trim().charAt(0).toUpperCase()}</span>)}</div><span>{group.students.length} {studentWord(group.students.length)}</span><span className="teacher-group-tile-arrow" aria-hidden="true">↗</span></div></Link>)}

        </section>
      )}
    </div>
  );
}

function studentWord(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'ученик';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'ученика';
  return 'учеников';
}
