import { Suspense } from 'react';
import { PageLoading } from './RouteRecovery';
import { canPreviewBoard } from '../features/online-classes/boardPreview';
import { useEffect, useRef, useState, type ReactNode, type KeyboardEvent } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import type { User } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import { stundoRouteAllowed, useProductMode } from '../product/productMode';
import { StundoTrialNote } from '../product/StundoTrialNote';
import { TeacherIcon, type TeacherIconName } from './TeacherIcon';

export const RACER_OWNER_ID = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';

type TeacherLink = { to: string; label: string; icon: TeacherIconName; end?: boolean };

type Props = {
  children: ReactNode;
  user: User;
  isImpersonating: boolean;
  returningToAdmin: boolean;
  onlineClassesAvailable?: boolean;
  onReturnToAdmin: () => void;
  onLogout: () => void;
};

function Brand({ stundo }: { stundo: boolean }) {
  // Stundo is its own product: no school name or logo in its cabinet.
  if (stundo) return <div className="teacher-brand">
    <span className="teacher-brand__logo teacher-brand__logo--stundo" aria-hidden="true">S</span>
    <div className="teacher-brand__text"><span>Stundo</span></div>
  </div>;
  return <div className="teacher-brand">
    <img className="teacher-brand__logo" src="/brand/Mindcrafti_Logo_M_OFFICIAL.webp" alt="Mindcrafti School" />
    <div className="teacher-brand__text"><span>Mindcrafti</span><small>School</small></div>
  </div>;
}

export function TeacherShell({ children, user, isImpersonating, returningToAdmin, onReturnToAdmin, onLogout }: Props) {
  const { language, t } = useI18n();
  const product = useProductMode();
  const de = language === 'DE';
  const uk = language === 'UK';
  const location = useLocation();
  const [theme, setTheme] = useState(() => localStorage.getItem('mindcrafti.teacherTheme') || 'light');
  useEffect(() => { const update = () => setTheme(localStorage.getItem('mindcrafti.teacherTheme') || 'light'); window.addEventListener('teacher-theme-change', update); return () => window.removeEventListener('teacher-theme-change', update); }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const gameLinks: TeacherLink[] = user.id === RACER_OWNER_ID
    ? [{ to: '/teacher/games', label: de ? 'Spiele' : uk ? 'Ігри' : 'Игры', icon: 'games' }]
    : [];
  const menuLinks: TeacherLink[] = [
    { to: '/students', label: de ? 'Meine Schüler' : uk ? 'Мої учні' : 'Мои ученики', icon: 'students' },
    { to: '/parents', label: de ? 'Eltern' : uk ? 'Батьки' : 'Родители', icon: 'parents' },
    { to: '/groups', label: de ? 'Meine Gruppen' : uk ? 'Мої групи' : 'Мои группы', icon: 'groups' },
    { to: '/teacher/lessons', label: de ? 'Online-Unterricht' : uk ? 'Онлайн-уроки' : 'Онлайн-уроки', icon: 'lessons' },

    { to: '/skills', label: de ? 'Kompetenzen' : uk ? 'Карта навичок' : 'Карта навыков', icon: 'skills' },
    { to: '/teacher/help', label: de ? 'Hilfe' : uk ? 'Довідка' : 'Справка', icon: 'settings' },
    ...gameLinks,
    { to: '/teacher/settings', label: de ? 'Einstellungen' : uk ? 'Налаштування' : 'Настройки', icon: 'settings' },
  ];
  // Stundo shows only its core sections.
  const links = product === 'STUNDO' ? menuLinks.filter(link => stundoRouteAllowed(link.to)) : menuLinks;
  // On the owner's account groups and parents are tabs of "My pupils": no entry
  // of their own, and "My pupils" stays lit on their pages. Everyone else keeps the entry.
  // Stundo ships with the owner's cabinet: the same look and the same tabs for every teacher.
  const groupsAsTab = canPreviewBoard(user.id) || product === 'STUNDO';
  // The owner's cabinet tries out the look of the light lesson room (teacher-board-look.css).
  const boardLook = canPreviewBoard(user.id) || product === 'STUNDO';
  const allLinks = links;
  // On the owner's account the help centre is opened from Settings, which stays lit on it,
  // and the skills map lives on each pupil's page, so it has no entry of its own.
  const shownLinks = groupsAsTab ? allLinks.filter(link => link.to !== '/groups' && link.to !== '/parents' && link.to !== '/teacher/help' && link.to !== '/skills') : allLinks;
  const inGroups = groupsAsTab && (location.pathname === '/groups' || location.pathname.startsWith('/groups/') || location.pathname.startsWith('/parents'));
  const inHelp = groupsAsTab && location.pathname.startsWith('/teacher/help');
  const navClass = (to: string, base = '') => ({ isActive }: { isActive: boolean }) => [base, isActive || (to === '/students' && inGroups) || (to === '/teacher/settings' && inHelp) ? 'active' : ''].filter(Boolean).join(' ');
  // The owner's phone bar holds the main sections without a "More" sheet:
  // parents are a tab of "My pupils", the help centre is opened from Settings.
  const ownerBar = ['/students', '/teacher/lessons', '/teacher/games', '/teacher/settings'];
  // In Stundo the same bar simply has no games entry: pupils, lessons, settings.
  const mainLinks = groupsAsTab ? allLinks.filter(link => ownerBar.includes(link.to))
    : [allLinks[0], allLinks[2], allLinks[3]];
  const shortLabel = (to: string) => to === '/students' ? (de ? 'Schüler' : uk ? 'Учні' : 'Ученики') : to === '/groups' ? (de ? 'Gruppen' : uk ? 'Групи' : 'Группы')
    : to === '/skills' ? (de ? 'Kompetenzen' : uk ? 'Навички' : 'Навыки') : to === '/teacher/games' ? (de ? 'Spiele' : uk ? 'Ігри' : 'Игры')
      : to === '/teacher/settings' ? (de ? 'Einstellungen' : uk ? 'Налаштування' : 'Настройки') : (de ? 'Unterricht' : uk ? 'Уроки' : 'Уроки');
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
    <a className="teacher-skip-link" href="#teacher-main">{de ? 'Zum Inhalt' : uk ? 'До вмісту' : 'К содержимому'}</a>
    <aside className="teacher-sidebar">
      <Brand stundo={product === 'STUNDO'} />
      <nav className="teacher-sidebar__nav" aria-label={de ? 'Hauptnavigation' : uk ? 'Основна навігація' : 'Основная навигация'}>
        {shownLinks.map((link) => <NavLink key={link.to} to={link.to} className={navClass(link.to, 'teacher-nav-item')} title={link.label}>
          <TeacherIcon name={link.icon} /><span>{link.label}</span>
        </NavLink>)}
      </nav>
      <div className="teacher-account">
        <div className="teacher-profile__avatar">{nameInitials}</div>
        <div className="teacher-profile__text"><strong>{user.fullName}</strong><span>{de ? 'Lehrkraft' : uk ? 'Вчитель' : 'Преподаватель'}</span></div>
        <button type="button" className="teacher-icon-button" title={t('common.logout')} aria-label={t('common.logout')} onClick={onLogout}><TeacherIcon name="logout" /></button>
      </div>
    </aside>
    <section className="teacher-workspace">
      <header className="teacher-topbar">
        <div className="teacher-breadcrumb">{product === 'STUNDO' ? 'Stundo' : 'Mindcrafti'} <span>/</span> {de ? 'Lehrkraft' : uk ? 'Вчитель' : 'Преподаватель'}</div>
        <div className="teacher-mobile-brand"><Brand stundo={product === 'STUNDO'} /><span>{de ? 'Lehrkraft' : uk ? 'Вчитель' : 'Преподаватель'}</span></div>
        <div className="teacher-topbar-actions">
          {isImpersonating && <button type="button" className="teacher-admin-return" disabled={returningToAdmin} onClick={onReturnToAdmin}>
            {returningToAdmin ? (de ? 'Zurück…' : uk ? 'Повертаємося…' : 'Возвращаемся…') : (de ? 'Zur Administration' : uk ? 'Повернутися в адмінку' : 'Вернуться в админку')}
          </button>}
          <div className="teacher-topbar-avatar" title={user.fullName}>{nameInitials}</div>
        </div>
      </header>
      {product === 'STUNDO' && <StundoTrialNote />}
      <main id="teacher-main" tabIndex={-1} className="content teacher-content"><Suspense fallback={<PageLoading />}>{children}</Suspense></main>
    </section>
    <nav className="teacher-mobile-nav" data-games={gameLinks.length > 0 ? 'true' : undefined}
      style={groupsAsTab ? { gridTemplateColumns: `repeat(${mainLinks.length},minmax(0,1fr))` } : undefined}
      aria-label={de ? 'Mobile Navigation' : uk ? 'Мобільна навігація' : 'Мобильная навигация'}>
      {mainLinks.map((link) => <NavLink key={link.to} to={link.to} className={navClass(link.to)}>
        <TeacherIcon name={link.icon} /><span>{shortLabel(link.to)}</span>
      </NavLink>)}
      {!groupsAsTab && <button type="button" ref={moreButton} className={menuOpen || otherActive ? 'active' : ''} aria-expanded={menuOpen} aria-controls="teacher-more-menu" aria-label={de ? 'Mehr Bereiche' : uk ? 'Показати меню' : 'Показать меню'} onClick={() => setMenuOpen(true)}>
        <TeacherIcon name="more" /><span>{de ? 'Mehr' : uk ? 'Ще' : 'Ещё'}</span>
      </button>}
    </nav>
    {menuOpen && <div className="teacher-sheet-backdrop" onClick={() => setMenuOpen(false)}>
      <div id="teacher-more-menu" className="teacher-more-sheet" role="dialog" aria-modal="true" aria-labelledby="teacher-more-title" ref={sheet} onClick={(event) => event.stopPropagation()} onKeyDown={handleSheetKeys}>
        <div className="teacher-more-sheet__heading"><h2 id="teacher-more-title">{de ? 'Weitere Bereiche' : uk ? 'Розділи кабінету' : 'Разделы кабинета'}</h2><button type="button" ref={closeButton} className="teacher-icon-button" aria-label={de ? 'Menü schließen' : uk ? 'Закрити меню' : 'Закрыть меню'} onClick={() => setMenuOpen(false)}>×</button></div>
        <nav aria-label={de ? 'Weitere Bereiche' : uk ? 'Додаткові розділи' : 'Дополнительные разделы'}>
          {otherLinks.map((link) => <NavLink key={link.to} to={link.to} className="teacher-nav-item"><TeacherIcon name={link.icon} /><span>{link.label}</span></NavLink>)}
        </nav>
        <div className="teacher-more-sheet__account"><span>{user.fullName}</span><button type="button" className="btn btn--ghost" onClick={onLogout}>{t('common.logout')}</button></div>
      </div>
    </div>}
  </div>;
}
