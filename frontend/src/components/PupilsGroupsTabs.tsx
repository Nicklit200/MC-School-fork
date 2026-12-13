import { NavLink } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import './pupils-groups-tabs.css';

/**
 * The switch at the top of "My pupils": pupils and groups are two tabs of one
 * section, so groups need no entry of their own in the side menu.
 */
export function PupilsGroupsTabs() {
  const { language } = useI18n();
  const de = language === 'DE';
  return <nav className="pupils-groups-tabs" aria-label={de ? 'Schüler und Gruppen' : 'Ученики и группы'}>
    <NavLink to="/students" end>{de ? 'Schüler' : 'Ученики'}</NavLink>
    <NavLink to="/groups" end>{de ? 'Gruppen' : 'Группы'}</NavLink>
  </nav>;
}
