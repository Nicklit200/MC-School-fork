import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import type { GroupMemberCandidate, StudentGroup } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';

export function GroupStudentPicker({ group, onChanged }: {
  group: StudentGroup;
  onChanged: (group: StudentGroup, count: number) => void;
}) {
  const { t, language } = useI18n();
  const uk = language === 'UK';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<GroupMemberCandidate[]>([]);
  const [selected, setSelected] = useState<GroupMemberCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmation, setConfirmation] = useState<GroupMemberCandidate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const requestId = useRef(0);
  const saveLock = useRef(false);

  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => { document.removeEventListener('pointerdown', dismiss); requestId.current++; };
  }, []);

  useEffect(() => {
    if (confirmation) cancel.current?.focus();
  }, [confirmation]);

  async function showCandidates() {
    setOpen(true);
    setError(null);
    const id = ++requestId.current;
    setLoading(true);
    try {
      const result = await api.groups.memberCandidates(group.id);
      if (id !== requestId.current) return;
      setCandidates(result);
      // A stale confirmation must never silently pick up new source groups.
      setSelected(previous => previous.filter(item => result.some(candidate =>
        candidate.id === item.id && sameSources(candidate, item))));
    } catch (e) {
      if (id === requestId.current) {
        setCandidates([]);
        setError(toErrorMessage(e, t));
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  function toggle(candidate: GroupMemberCandidate) {
    setSelected(previous => previous.some(item => item.id === candidate.id)
      ? previous.filter(item => item.id !== candidate.id) : [...previous, candidate]);
  }

  async function save(items: GroupMemberCandidate[]) {
    if (!items.length || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError(null);
    try {
      const updated = await api.groups.moveMembers(group.id, items.map(item => ({
        studentId: item.id, sourceGroupIds: item.groups.map(source => source.id),
      })));
      setSelected([]);
      setCandidates(previous => previous.filter(item => !items.some(added => added.id === item.id)));
      setConfirmation(null);
      setQuery('');
      setOpen(false);
      onChanged(updated, items.length);
    } catch (e) {
      setConfirmation(null);
      setSelected([]);
      setOpen(false);
      setError(toErrorMessage(e, t));
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  function submit() {
    if (!selected.length || saving || loading) return;
    setOpen(false);
    if (selected.some(item => item.groups.length)) setConfirmation([...selected]);
    else void save(selected);
  }

  const filtered = candidates.filter(item =>
    [item.fullName, item.username, ...item.groups.map(source => source.name)]
      .filter(Boolean).join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  return (
    <div className="group-student-picker" ref={root}>
      <div className="group-student-picker__field">
        <label htmlFor="group-student-search">{uk ? 'Додати учнів' : 'Добавить учеников'}</label>
        <div className="group-student-picker__controls">
          <input ref={input} id="group-student-search" className="input" type="search"
            autoComplete="off" placeholder={uk ? 'Пошук за ім’ям учня' : 'Поиск по имени ученика'} value={query} disabled={saving}
            aria-expanded={open} aria-controls={open ? 'group-student-options' : undefined}
            onFocus={() => { if (!open) void showCandidates(); }}
            onClick={() => { if (!open) void showCandidates(); }}
            onChange={event => { setQuery(event.target.value); setOpen(true); }}
            onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }} />
          <button type="button" className="btn" disabled={!selected.length || saving || loading} onClick={submit}>
            {saving ? (uk ? 'Додавання…' : 'Добавление…') : selected.length ? (uk ? `Додати (${selected.length})` : `Добавить (${selected.length})`) : (uk ? 'Додати' : 'Добавить')}
          </button>
        </div>
        {open && <div className="group-student-picker__options" id="group-student-options"
          role="group" aria-label={uk ? 'Доступні учні' : 'Доступные ученики'}>
          {loading ? <p role="status">{uk ? 'Завантаження учнів…' : 'Загрузка учеников…'}</p> : filtered.length ? filtered.map(item => (
            <label className="group-student-picker__option" key={item.id}>
              <input type="checkbox" checked={selected.some(value => value.id === item.id)}
                onChange={() => toggle(item)} disabled={saving} />
              <span className="group-student-picker__avatar" aria-hidden="true">{item.fullName.charAt(0).toUpperCase()}</span>
              <span className="group-student-picker__name"><strong>{item.fullName}</strong>
                <small>{item.groups.length ? item.groups.map(source => source.name).join(', ') : (uk ? 'Без групи' : 'Без группы')}
                  {item.username ? ` · ${item.username}` : ''}</small>
              </span>
              <span className="group-student-picker__state">{item.groups.length ? (uk ? 'Перенесення' : 'Перенос') : (uk ? 'Додати' : 'Добавить')}</span>
            </label>
          )) : <p>{error ? (uk ? 'Не вдалося завантажити список. Відкрийте його знову.' : 'Не удалось загрузить список. Откройте его снова.') : (uk ? 'Учнів не знайдено' : 'Ученики не найдены')}</p>}
        </div>}
      </div>
      {!!selected.length && <div className="teacher-group-chips" aria-label={uk ? 'Вибрані учні' : 'Выбранные ученики'}>
        {selected.map(item => <span className="teacher-group-chip" key={item.id}>{item.fullName}
          <button type="button" disabled={saving} aria-label={uk ? `Прибрати ${item.fullName} з вибору` : `Убрать ${item.fullName} из выбора`} onClick={() => toggle(item)}>×</button>
        </span>)}
      </div>}
      {error && <p role="alert" className="banner banner--error">{error}</p>}
      {confirmation && <div className="group-delete-overlay">
        <div className="group-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="group-move-title"
          aria-describedby="group-move-description" onKeyDown={event => {
            if (event.key === 'Escape' && !saving) { setConfirmation(null); input.current?.focus(); }
            if (event.key === 'Tab') {
              const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
              if (!buttons.length) return;
              if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons[buttons.length-1].focus(); }
              else if (!event.shiftKey && document.activeElement === buttons[buttons.length-1]) { event.preventDefault(); buttons[0].focus(); }
            }
          }}>
          <h2 id="group-move-title">{uk ? 'Перенести учнів до «' : 'Перенести учеников в «'}{group.name}»?</h2>
          <div id="group-move-description">
            {confirmation.filter(item => item.groups.length).map(item =>
              <p key={item.id}><strong>{item.fullName}</strong>{uk ? ' зараз у: ' : ' сейчас в: '}{item.groups.map(source => source.name).join(', ')}.</p>)}
            {uk
              ? <p>Після підтвердження їх буде виключено із зазначених груп і додано до «{group.name}». Домашні завдання та історія збережуться. Склад уже запланованих уроків не змінюється.</p>
              : <p>После подтверждения они будут исключены из указанных групп и добавлены в «{group.name}».
              Домашние задания и история сохранятся. Состав уже запланированных уроков не меняется.</p>}
          </div>
          <div className="group-delete-actions">
            <button ref={cancel} type="button" className="btn btn--secondary" disabled={saving}
              onClick={() => { setConfirmation(null); input.current?.focus(); }}>{uk ? 'Скасувати' : 'Отмена'}</button>
            <button type="button" className="btn" disabled={saving} onClick={() => void save(confirmation)}>
              {saving ? (uk ? 'Перенесення…' : 'Перенос…') : (uk ? 'Так, перенести' : 'Да, перенести')}
            </button>
          </div>
        </div>
      </div>}
    </div>
  );
}

function sameSources(a: GroupMemberCandidate, b: GroupMemberCandidate) {
  return a.groups.map(group => group.id).sort().join(',') === b.groups.map(group => group.id).sort().join(',');
}
