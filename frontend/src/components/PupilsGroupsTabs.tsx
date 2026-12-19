import { useProductMode } from '../product/productMode';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { useOptionalUser } from '../auth/AuthContext';
import { canPreviewBoard } from '../features/online-classes/boardPreview';
import './pupils-groups-tabs.css';

/**
 * The switch at the top of "My pupils": pupils, groups and parents are tabs of
 * one section, so groups and parents need no entry of their own in the menu. Shown on the
 * owner's account only while it is tried out.
 */
export function PupilsGroupsTabs() {
  const { language } = useI18n();
  const user = useOptionalUser();
  const stundo = useProductMode() === 'STUNDO';
  if (!canPreviewBoard(user?.id) && !stundo) return null;
  const de = language === 'DE';
  const uk = language === 'UK';
  return <nav className="pupils-groups-tabs" aria-label={de ? 'Schüler, Gruppen und Eltern' : uk ? 'Учні, групи та батьки' : 'Ученики, группы и родители'}>
    <NavLink to="/students" end>{de ? 'Schüler' : uk ? 'Учні' : 'Ученики'}</NavLink>
    <NavLink to="/groups" end>{de ? 'Gruppen' : uk ? 'Групи' : 'Группы'}</NavLink>
    {/* Stundo has no parent accounts. */}
    {!stundo && <NavLink to="/parents" end>{de ? 'Eltern' : uk ? 'Батьки' : 'Родители'}</NavLink>}
  </nav>;
}
