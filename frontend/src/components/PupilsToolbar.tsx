import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { useProductMode } from '../product/productMode';
import { PupilsGroupsTabs } from './PupilsGroupsTabs';
import { TeacherIcon } from './TeacherIcon';
import '../pages/teacher/student-tiles.css';

/**
 * The one control line of "My pupils" on the owner's cabinet, the same on the
 * pupils, groups and parents tabs: the tabs, active/inactive, search and one
 * "Add" button that adds a pupil, a parent or a group.
 */
export function PupilsToolbar({ showInactive, onShowInactive, activeCount, inactiveCount, query, onQuery }: {
  showInactive: boolean; onShowInactive: (value: boolean) => void;
  activeCount: number; inactiveCount: number;
  query: string; onQuery: (value: string) => void;
}) {
  const { language } = useI18n();
  const de = language === 'DE';
  const uk = language === 'UK';
  // The service for independent teachers has no parents and no school classes.
  const service = useProductMode() === 'STUNDO';
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (!wrap.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  const add = (path: string) => { setOpen(false); navigate(`${path}?add=1`); };

  return <div className="teacher-students-toolbar teacher-students-oneline">
    <PupilsGroupsTabs />
    <div className="teacher-filter-tabs" role="group" aria-label={de ? 'Status' : uk ? 'Статус' : 'Статус'}>
      <button type="button" aria-pressed={!showInactive} onClick={() => onShowInactive(false)}>{de ? 'Aktiv' : uk ? 'Активні' : 'Активные'} · {activeCount}</button>
      <button type="button" aria-pressed={showInactive} onClick={() => onShowInactive(true)}>{de ? 'Inaktiv' : uk ? 'Неактивні' : 'Неактивные'} · {inactiveCount}</button>
    </div>
    <label className="teacher-student-search"><TeacherIcon name="search" />
      <input type="search" value={query} onChange={event => onQuery(event.target.value)} aria-label={de ? 'Suchen' : uk ? 'Пошук' : 'Поиск'}
        placeholder={service
          ? (de ? 'Nach Name suchen' : uk ? 'Пошук за ім’ям' : 'Поиск по имени')
          : (de ? 'Nach Name oder Klasse suchen' : uk ? 'Пошук за ім’ям або класом' : 'Поиск по имени или классу')} />
    </label>
    <div className="pupils-add" ref={wrap}>
      <button className="btn" type="button" aria-haspopup="menu" aria-expanded={open} aria-label={de ? 'Hinzufügen' : uk ? 'Додати' : 'Добавить'} onClick={() => setOpen(value => !value)}>
        +<span className="pupils-add__label">{de ? 'Hinzufügen' : uk ? 'Додати' : 'Добавить'}</span>
      </button>
      {open && <div className="pupils-add__menu" role="menu">
        <button type="button" role="menuitem" onClick={() => add('/students')}>{de ? 'Schüler' : uk ? 'Учня' : 'Ученика'}</button>
        {!service && <button type="button" role="menuitem" onClick={() => add('/parents')}>{de ? 'Elternteil' : uk ? 'Батьків' : 'Родителя'}</button>}
        <button type="button" role="menuitem" onClick={() => add('/groups')}>{de ? 'Gruppe' : uk ? 'Групу' : 'Группу'}</button>
      </div>}
    </div>
  </div>;
}

/** Opens the page's own "add" form when it was reached from the "Add" menu. */
export function useAddRequest(open: () => void) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('add') === '1';
  useEffect(() => {
    if (!requested) return;
    open();
    const next = new URLSearchParams(params); next.delete('add');
    setParams(next, { replace: true });
  }, [requested]); // eslint-disable-line react-hooks/exhaustive-deps
}
