import MandatEdition from './MandatEdition'
import SeverEdition from './SeverEdition'
import RaceEdition from './RaceEdition'
import './racer.css'
import { useI18n } from '../i18n/I18nContext'

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

/** The earlier racer stays in ClassicRacerPage, unlinked. */
export default function GamesPage() {
  const uk = useIsUkrainian()
  return <section className="rg">
    <header><h1>{uk ? 'Ігри' : 'Игры'}</h1></header>
    <RaceEdition uk={uk} />
    <SeverEdition uk={uk} />
    <MandatEdition uk={uk} />
  </section>
}
