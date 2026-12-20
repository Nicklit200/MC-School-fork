import { SkeletonPupilTiles, SkeletonText, SkeletonTiles, rememberCount, rememberedCount } from '../../components/Skeleton';
import { PupilsGroupsTabs } from '../../components/PupilsGroupsTabs';
import { PupilsToolbar, useAddRequest } from '../../components/PupilsToolbar';
import { useOptionalUser } from '../../auth/AuthContext';
import { canPreviewBoard } from '../../features/online-classes/boardPreview';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { teacherParentApi } from '../../api/parent';
import type { ParentAccount, StudentListItem } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';

export function TeacherParentsPage() {
  const { language } = useI18n();
  const [parents, setParents] = useState<ParentAccount[]>([]);
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [createdAccess, setCreatedAccess] = useState<{ username: string; password: string } | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const [menuId, setMenuId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  useAddRequest(() => setCreateOpen(true));
  const userId = useOptionalUser()?.id;
  const oneLine = canPreviewBoard(userId);
  // As many placeholders while loading as there were parents last time.
  const expectedParents = rememberedCount('parents', userId);
  const [showInactive, setShowInactive] = useState(false);
  const [query, setQuery] = useState('');
  const activeParents = parents.filter(parent => parent.status === 'ACTIVE');
  const inactiveParents = parents.filter(parent => parent.status !== 'ACTIVE');
  const needle = query.trim().toLocaleLowerCase();
  const shownParents = oneLine
    ? (showInactive ? inactiveParents : activeParents).filter(parent => !needle
      || [parent.fullName, parent.username, parent.email, ...parent.children.map(child => child.fullName)]
        .filter(Boolean).join(' ').toLocaleLowerCase().includes(needle))
    : parents;
  const [loading, setLoading] = useState(true);
  useEffect(() => { if (!loading) rememberCount('parents', userId, parents.length); }, [loading, parents.length, userId]);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const [parentList, studentList] = await Promise.all([
      teacherParentApi.list(),
      api.students.list(),
    ]);
    setParents(parentList);
    setStudents(studentList);
    setLoading(false);
  }

  useEffect(() => {
    reload().catch((e) => {
      setError(errorMessage(e));
      setLoading(false);
    });
  }, []);

  async function createParent(event: FormEvent) {
    event.preventDefault();
    if (!fullName.trim() || password.length < 6) return;
    setCreating(true);
    setError(null);
    try {
      const chosenPassword = password;
      const created = await teacherParentApi.create(fullName.trim(), chosenPassword);
      setCreatedAccess({ username: created.username ?? '', password: chosenPassword });
      setFullName('');
      setPassword('');
      setCreateOpen(false);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setCreating(false);
    }
  }

  async function linkStudent(parent: ParentAccount, selectedId?: string) {
    const studentId = selectedId || selectedStudents[parent.id];
    if (!studentId) return;
    const student = students.find((item) => item.id === studentId);
    if (!student) return;

    if (student.parentId && student.parentId !== parent.id) {
      const confirmed = window.confirm(
        language === 'DE'
          ? `${student.fullName} ist bereits mit ${student.parentFullName ?? 'einem anderen Elternkonto'} verknüpft. Elternkonto ersetzen?`
          : language === 'UK' ? `${student.fullName} уже прив'язаний(а) до ${student.parentFullName ?? 'іншого батька чи матері'}. Замінити батька чи матір?` : `${student.fullName} уже привязан(а) к ${student.parentFullName ?? 'другому родителю'}. Заменить родителя?`,
      );
      if (!confirmed) return;
    }

    setBusyId(parent.id);
    setError(null);
    try {
      await teacherParentApi.linkStudent(parent.id, studentId);
      setSelectedStudents((current) => ({ ...current, [parent.id]: '' }));
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  async function changePassword(parent: ParentAccount) {
    const nextPassword = window.prompt(
      language === 'DE'
        ? `Neues Passwort für ${parent.fullName} (mindestens 6 Zeichen)`
        : language === 'UK' ? `Новий пароль для ${parent.fullName} (мінімум 6 символів)` : `Новый пароль для ${parent.fullName} (минимум 6 символов)`,
      '',
    );
    if (nextPassword == null) return;
    if (nextPassword.length < 6) {
      window.alert(language === 'DE'
        ? 'Das Passwort muss mindestens 6 Zeichen haben.'
        : language === 'UK' ? 'Пароль має містити щонайменше 6 символів.' : 'Пароль должен содержать минимум 6 символов.');
      return;
    }

    setBusyId(parent.id);
    setError(null);
    try {
      const updated = await teacherParentApi.changePassword(parent.id, nextPassword);
      setCreatedAccess({ username: updated.username ?? '', password: nextPassword });
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  async function copyAccess() {
    if (!createdAccess?.username) return;
    const text = language === 'DE'
      ? `MindCrafti School\nLogin: ${createdAccess.username}\nPasswort: ${createdAccess.password}`
      : language === 'UK' ? `MindCrafti School\nЛогін: ${createdAccess.username}\nПароль: ${createdAccess.password}` : `MindCrafti School\nЛогин: ${createdAccess.username}\nПароль: ${createdAccess.password}`;
    await navigator.clipboard.writeText(text);
    window.alert(language === 'DE' ? 'Zugangsdaten kopiert.' : language === 'UK' ? 'Логін і пароль скопійовано.' : 'Логин и пароль скопированы.');
  }

  return (
    <div className="teacher-students-page">
      {oneLine ? <PupilsToolbar showInactive={showInactive} onShowInactive={setShowInactive} activeCount={activeParents.length}
        inactiveCount={inactiveParents.length} query={query} onQuery={setQuery} /> : <>
      <PupilsGroupsTabs />
      <div className="teacher-page-heading teacher-heading-row">
        <div><h1>{language === 'DE' ? 'Eltern' : language === 'UK' ? 'Батьки' : 'Родители'}</h1>
        <p>
          {language === 'DE'
            ? 'Eltern und ihre Kinder.'
            : language === 'UK' ? 'Батьки та їхні учні.' : 'Родители и их ученики.'}
        </p></div>
        <button className="btn" type="button" aria-expanded={createOpen} aria-controls="teacher-add-parent" onClick={() => setCreateOpen(!createOpen)}>
          {createOpen ? (language === 'DE' ? 'Schließen' : language === 'UK' ? 'Закрити' : 'Закрыть') : (language === 'DE' ? '+ Eltern hinzufügen' : language === 'UK' ? '+ Додати батьків' : '+ Добавить родителя')}
        </button>
      </div>
      </>}

      {error && <div className="banner banner--error">{error}</div>}

      {createdAccess && (
        <section className="panel stack" style={{ marginBottom: 24, border: '2px solid var(--teacher-selected-border, #ffb37f)' }}>
          <div>
            <strong>{language === 'DE' ? 'Zugangsdaten für Eltern' : language === 'UK' ? 'Дані для входу батьків' : 'Данные для входа родителя'}</strong>
            <div className="muted" style={{ marginTop: 4 }}>
              {language === 'DE'
                ? 'Du hast das Passwort selbst festgelegt. Kopiere die Zugangsdaten und sende sie dem Elternteil.'
                : language === 'UK' ? 'Пароль задали ви. Скопіюйте логін і пароль та надішліть їх батькам.' : 'Пароль задан вами. Скопируйте логин и пароль и отправьте их родителю.'}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div className="panel" style={{ margin: 0 }}>
              <div className="muted">{language === 'DE' ? 'Login' : language === 'UK' ? 'Логін' : 'Логин'}</div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>{createdAccess.username}</div>
            </div>
            <div className="panel" style={{ margin: 0 }}>
              <div className="muted">{language === 'DE' ? 'Passwort' : language === 'UK' ? 'Пароль' : 'Пароль'}</div>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: 1 }}>{createdAccess.password}</div>
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn" onClick={() => void copyAccess()}>
              {language === 'DE' ? 'Login + Passwort kopieren' : language === 'UK' ? 'Скопіювати логін + пароль' : 'Скопировать логин + пароль'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setCreatedAccess(null)}>
              {language === 'DE' ? 'Schließen' : language === 'UK' ? 'Закрити' : 'Закрыть'}
            </button>
          </div>
        </section>
      )}

      {createOpen && <section className="teacher-create-student" id="teacher-add-parent">
        <h2>{language === 'DE' ? 'Elternkonto hinzufügen' : language === 'UK' ? 'Додати батьків' : 'Добавить родителя'}</h2>
        <form onSubmit={createParent}>
          <div className="teacher-create-grid">
            <label className="field">
              <span className="field__label">{language === 'DE' ? 'Name des Elternteils' : language === 'UK' ? 'Ім’я батька чи матері' : 'Имя родителя'}</span>
              <input
                className="input"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder={language === 'DE' ? 'Name eingeben' : language === 'UK' ? 'Введіть ім’я батька чи матері' : 'Введите имя родителя'}
                required
              />
            </label>
            <label className="field">
              <span className="field__label">{language === 'DE' ? 'Passwort' : language === 'UK' ? 'Пароль' : 'Пароль'}</span>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={language === 'DE' ? 'Mindestens 6 Zeichen' : language === 'UK' ? 'Мінімум 6 символів' : 'Минимум 6 символов'}
                minLength={6}
                required
              />
            </label>
          </div>
          <p className="teacher-form-hint">
            <span>ⓘ</span>
            {language === 'DE'
              ? 'Der Login wird automatisch erstellt. Das Passwort legst du selbst fest. E-Mail ist nicht erforderlich.'
              : language === 'UK' ? 'Логін створюється автоматично. Пароль ви задаєте самі. Email не потрібен.' : 'Логин создаётся автоматически. Пароль вы задаёте сами. Email не нужен.'}
          </p>
          <button className="btn teacher-primary-btn" type="submit" disabled={creating}>
            {creating
              ? (language === 'DE' ? 'Wird erstellt…' : language === 'UK' ? 'Створюємо…' : 'Создаём…')
              : (language === 'DE' ? 'Elternkonto hinzufügen' : language === 'UK' ? 'Додати батьків' : 'Добавить родителя')}
          </button>
        </form>
      </section>}

      {!oneLine && <h2 style={{ marginTop: 28 }}>{language === 'DE' ? 'Elternkonten' : language === 'UK' ? 'Акаунти батьків' : 'Аккаунты родителей'}</h2>}
      {loading ? (
        expectedParents === 0
          ? <div className="teacher-empty-state mc-skeleton-real" role="status"><SkeletonText width={170} /></div>
          : oneLine ? <SkeletonPupilTiles count={expectedParents} className="teacher-student-list teacher-student-tiles teacher-parent-tiles" />
            : <SkeletonTiles count={expectedParents} />
      ) : shownParents.length === 0 ? (
        <div className="teacher-empty-state">
          {oneLine && parents.length > 0 ? (needle ? (language === 'DE' ? 'Keine Eltern gefunden.' : language === 'UK' ? 'Батьків не знайдено.' : 'Родители не найдены.') : (language === 'DE' ? 'Keine Eltern in dieser Liste.' : language === 'UK' ? 'У цьому списку батьків немає.' : 'В этом списке родителей нет.'))
            : (language === 'DE' ? 'Noch keine Elternkonten.' : language === 'UK' ? 'Батьків поки немає.' : 'Родителей пока нет.')}
        </div>
      ) : (
        <div className={oneLine ? 'teacher-student-list teacher-student-tiles teacher-parent-tiles' : 'teacher-student-list teacher-parent-list'}>
          {shownParents.map((parent, index) => {
            const availableStudents = students.filter((student) => student.parentId !== parent.id);

            return (
              <article key={parent.id} className="teacher-student-card" style={oneLine ? undefined : { flexWrap: 'wrap' }}>
                <div className={`teacher-student-avatar teacher-student-avatar--${index % 4}`}>
                  {initial(parent.fullName)}
                </div>

                <div className="teacher-student-main">
                  <div className="teacher-student-name">{parent.fullName}</div>
                  <div className="teacher-student-email">
                    {language === 'DE' ? 'Login' : language === 'UK' ? 'Логін' : 'Логин'}: <strong>{parent.username ?? '—'}</strong>
                  </div>
                  {parent.email && <div className="teacher-student-email">{parent.email}</div>}
                  <div className="teacher-student-meta">
                    {parent.children.length > 0
                      ? `${language === 'DE' ? 'Kinder' : language === 'UK' ? 'Діти' : 'Дети'}: ${parent.children.map((child) => child.fullName).join(', ')}`
                      : (language === 'DE' ? 'Noch kein Schüler verknüpft' : language === 'UK' ? 'Учня ще не прив’язано' : 'Ученик ещё не привязан')}
                  </div>

                </div>

                <div className="teacher-parent-pupil">{parent.children.length ? parent.children.map(child=>child.fullName).join(', ') : <select className="input" aria-label={`${language === 'DE' ? 'Schüler für' : language === 'UK' ? 'Учень для' : 'Ученик для'} ${parent.fullName}`} disabled={busyId === parent.id} value="" onChange={e=>void linkStudent(parent,e.target.value)}><option value="">{language === 'DE' ? 'Schüler auswählen' : language === 'UK' ? 'Вибрати учня' : 'Выбрать ученика'}</option>{availableStudents.map(student=><option value={student.id} key={student.id}>{student.fullName}</option>)}</select>}</div>
                <div className="teacher-student-menu-wrap"><button type="button" className="teacher-more-btn" aria-label={`${language==='DE'?'Einstellungen':language === 'UK' ? 'Налаштування' : 'Настройки'}: ${parent.fullName}`} aria-expanded={menuId===parent.id} onClick={()=>setMenuId(menuId===parent.id?null:parent.id)}>⋯</button>{menuId===parent.id && <div className="teacher-student-menu"><button type="button" disabled={busyId===parent.id} onClick={()=>{setMenuId(null);void changePassword(parent);}}>{language==='DE'?'Passwort festlegen/ändern':language === 'UK' ? 'Задати/змінити пароль' : 'Задать/изменить пароль'}</button></div>}</div>

              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function initial(name: string): string {
  return name.trim()[0]?.toUpperCase() ?? 'P';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}
