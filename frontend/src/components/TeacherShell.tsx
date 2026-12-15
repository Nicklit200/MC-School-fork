import { canPreviewBoard } from '../features/online-classes/boardPreview';
import { useEffect, useRef, useState, type ReactNode, type KeyboardEvent } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import type { User } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import { TeacherIcon, type TeacherIconName } from './TeacherIcon';

type Props = {
  children: ReactNode;
  user: User;
  isImpersonating: boolean;
  returningToAdmin: boolean;
  onlineClassesAvailable?: boolean;
  onReturnToAdmin: () => void;
  onLogout: () => void;
};

function Brand() {
  return <div className="teacher-brand">
    <img className="teacher-brand__logo" src="/brand/Mindcrafti_Logo_M_OFFICIAL.webp" alt="Mindcrafti School" />
    <div className="teacher-brand__text"><span>Mindcrafti</span><small>School</small></div>
  </div>;
}

export function TeacherShell({ children, user, isImpersonating, returningToAdmin, onReturnToAdmin, onLogout }: Props) {
  const { language, t } = useI18n();
  const de = language === 'DE';
  const location = useLocation();
  const [theme, setTheme] = useState(() => localStorage.getItem('mindcrafti.teacherTheme') || 'light');
  useEffect(() => { const update = () => setTheme(localStorage.getItem('mindcrafti.teacherTheme') || 'light'); window.addEventListener('teacher-theme-change', update); return () => window.removeEventListener('teacher-theme-change', update); }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const links: { to: string; label: string; icon: TeacherIconName; end?: boolean }[] = [
    { to: '/students', label: de ? 'Meine Schüler' : 'Мои ученики', icon: 'students' },
    { to: '/parents', label: de ? 'Eltern' : 'Родители', icon: 'parents' },
    { to: '/groups', label: de ? 'Meine Gruppen' : 'Мои группы', icon: 'groups' },
    { to: '/teacher/lessons', label: de ? 'Online-Unterricht' : 'Онлайн-уроки', icon: 'lessons' },

    { to: '/skills', label: de ? 'Kompetenzen' : 'Карта навыков', icon: 'skills' },
    { to: '/teacher/help', label: de ? 'Hilfe' : 'Справка', icon: 'settings' },
    { to: '/teacher/settings', label: de ? 'Einstellungen' : 'Настройки', icon: 'settings' },
  ];
  // On the owner's account groups are a tab of "My pupils": no entry of their
  // own, and "My pupils" stays lit on their pages. Everyone else keeps the entry.
  const groupsAsTab = canPreviewBoard(user.id);
  // The owner's cabinet tries out the look of the light lesson room (teacher-board-look.css).
  const boardLook = canPreviewBoard(user.id);
  const allLinks = links;
  // On the owner's account the help centre is opened from Settings, which stays lit on it.
  const shownLinks = groupsAsTab ? allLinks.filter(link => link.to !== '/groups' && link.to !== '/teacher/help') : allLinks;
  const inGroups = groupsAsTab && (location.pathname === '/groups' || location.pathname.startsWith('/groups/'));
  const inHelp = groupsAsTab && location.pathname.startsWith('/teacher/help');
  const navClass = (to: string, base = '') => ({ isActive }: { isActive: boolean }) => [base, isActive || (to === '/students' && inGroups) || (to === '/teacher/settings' && inHelp) ? 'active' : ''].filter(Boolean).join(' ');
  // The owner's phone bar holds the four sections used every day and no "More" sheet:
  // parents and the help centre are opened from Settings there.
  const ownerBar = ['/students', '/teacher/lessons', '/skills', '/teacher/settings'];
  const mainLinks = groupsAsTab ? allLinks.filter(link => ownerBar.includes(link.to)) : [allLinks[0], allLinks[2], allLinks[3]];
  const shortLabel = (to: string) => to === '/students' ? (de ? 'Schüler' : 'Ученики') : to === '/groups' ? (de ? 'Gruppen' : 'Группы')
    : to === '/skills' ? (de ? 'Kompetenzen' : 'Навыки') : to === '/teacher/settings' ? (de ? 'Einstellungen' : 'Настройки') : (de ? 'Unterricht' : 'Уроки');
  const inParents = groupsAsTab && location.pathname.startsWith('/parents');
  const otherLinks = shownLinks.filter((link) => !mainLinks.includes(link));
  const otherActive = inHelp || otherLinks.some((link) => location.pathname.startsWith(link.to));
  const nameInitials = user.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'T';

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    closeButton.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; moreButton.current?.focus(); };
  }, [menuOpen]);

  function handleSheetKeys(event: KeyboardEvent) {
    if (event.key === 'Escape') { event.preventDefault(); setMenuOpen(false); }
    if (event.key !== 'Tab') return;
    const focusable = sheet.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)');
    if (!focusable?.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return <div className="app teacher-shell" data-variant="staff" data-theme={boardLook ? 'light' : theme} data-look={boardLook ? 'board' : undefined}>
    <a className="teacher-skip-link" href="#teacher-main">{de ? 'Zum Inhalt' : 'К содержимому'}</a>
    <aside className="teacher-sidebar">
      <Brand />
      <nav className="teacher-sidebar__nav" aria-label={de ? 'Hauptnavigation' : 'Основная навигация'}>
        {shownLinks.map((link) => <NavLink key={link.to} to={link.to} className={navClass(link.to, 'teacher-nav-item')} title={link.label}>
          <TeacherIcon name={link.icon} /><span>{link.label}</span>
        </NavLink>)}
      </nav>
      <div className="teacher-account">
        <div className="teacher-profile__avatar">{nameInitials}</div>
        <div className="teacher-profile__text"><strong>{user.fullName}</strong><span>{de ? 'Lehrkraft' : 'Преподаватель'}</span></div>
        <button type="button" className="teacher-icon-button" title={t('common.logout')} aria-label={t('common.logout')} onClick={onLogout}><TeacherIcon name="logout" /></button>
      </div>
    </aside>
    <section className="teacher-workspace">
      <header className="teacher-topbar">
        <div className="teacher-breadcrumb">Mindcrafti <span>/</span> {de ? 'Lehrkraft' : 'Преподаватель'}</div>
        <div className="teacher-mobile-brand"><Brand /><span>{de ? 'Lehrkraft' : 'Преподаватель'}</span></div>
        <div className="teacher-topbar-actions">
          {isImpersonating && <button type="button" className="teacher-admin-return" disabled={returningToAdmin} onClick={onReturnToAdmin}>
            {returningToAdmin ? (de ? 'Zurück…' : 'Возвращаемся…') : (de ? 'Zur Administration' : 'Вернуться в админку')}
          </button>}
          <div className="teacher-topbar-avatar" title={user.fullName}>{nameInitials}</div>
        </div>
      </header>
      <main id="teacher-main" tabIndex={-1} className="content teacher-content">{children}</main>
    </section>
    <nav className="teacher-mobile-nav" style={groupsAsTab ? { gridTemplateColumns: 'repeat(4,minmax(0,1fr))' } : undefined} aria-label={de ? 'Mobile Navigation' : 'Мобильная навигация'}>
      {mainLinks.map((link) => <NavLink key={link.to} to={link.to} className={link.to === '/teacher/settings' && inParents ? 'active' : navClass(link.to)}>
        <TeacherIcon name={link.icon} /><span>{shortLabel(link.to)}</span>
      </NavLink>)}
      {!groupsAsTab && <button type="button" ref={moreButton} className={menuOpen || otherActive ? 'active' : ''} aria-expanded={menuOpen} aria-controls="teacher-more-menu" aria-label={de ? 'Mehr Bereiche' : 'Показать меню'} onClick={() => setMenuOpen(true)}>
        <TeacherIcon name="more" /><span>{de ? 'Mehr' : 'Ещё'}</span>
      </button>}
    </nav>
    {menuOpen && <div className="teacher-sheet-backdrop" onClick={() => setMenuOpen(false)}>
      <div id="teacher-more-menu" className="teacher-more-sheet" role="dialog" aria-modal="true" aria-labelledby="teacher-more-title" ref={sheet} onClick={(event) => event.stopPropagation()} onKeyDown={handleSheetKeys}>
        <div className="teacher-more-sheet__heading"><h2 id="teacher-more-title">{de ? 'Weitere Bereiche' : 'Разделы кабинета'}</h2><button type="button" ref={closeButton} className="teacher-icon-button" aria-label={de ? 'Menü schließen' : 'Закрыть меню'} onClick={() => setMenuOpen(false)}>×</button></div>
        <nav aria-label={de ? 'Weitere Bereiche' : 'Дополнительные разделы'}>
          {otherLinks.map((link) => <NavLink key={link.to} to={link.to} className="teacher-nav-item"><TeacherIcon name={link.icon} /><span>{link.label}</span></NavLink>)}
        </nav>
        <div className="teacher-more-sheet__account"><span>{user.fullName}</span><button type="button" className="btn btn--ghost" onClick={onLogout}>{t('common.logout')}</button></div>
      </div>
    </div>}
  </div>;
}
