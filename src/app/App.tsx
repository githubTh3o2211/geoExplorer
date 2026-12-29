import { Component, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { SearchBox } from '../components/SearchBox';
import { MODULE } from '../content';
import Start from '../pages/Start';
import { aendere, useNutzer, useSpeicherbar } from './store';

const Globus = lazy(() => import('../pages/Globus')), Karte = lazy(() => import('../pages/Karte')), Laender = lazy(() => import('../pages/Laender')), Land = lazy(() => import('../pages/Land'));
const Kontinente = lazy(() => import('../pages/Kontinente')), Kontinent = lazy(() => import('../pages/Kontinent')), Vergleich = lazy(() => import('../pages/Vergleich')), Quellen = lazy(() => import('../pages/Quellen')), Klima = lazy(() => import('../pages/Klima'));
const Geologie = lazy(() => import('../pages/Geologie')), Erdgeschichte = lazy(() => import('../pages/Erdgeschichte')), Themen = lazy(() => import('../pages/Themen')), Ozeane = lazy(() => import('../pages/Ozeane')), Wasser = lazy(() => import('../pages/Wasser')), Leben = lazy(() => import('../pages/Leben')), Menschen = lazy(() => import('../pages/Menschen')), Wirtschaft = lazy(() => import('../pages/Wirtschaft')), Politik = lazy(() => import('../pages/Politik')), Deutschland = lazy(() => import('../pages/Deutschland')), Saarland = lazy(() => import('../pages/Saarland')), Karten = lazy(() => import('../pages/Karten')), Lernen = lazy(() => import('../pages/Lernen')), Lehrplan = lazy(() => import('../pages/Lehrplan')), Quiz = lazy(() => import('../pages/Quiz')), Simulationen = lazy(() => import('../pages/Simulationen')), Simulation = lazy(() => import('../pages/Simulation'));

class SeitenGrenze extends Component<{ children: ReactNode; pfad: string }, { fehler: boolean }> {
  state = { fehler: false };
  static getDerivedStateFromError() { return { fehler: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  componentDidUpdate(alt: { pfad: string }) { if (alt.pfad !== this.props.pfad && this.state.fehler) this.setState({ fehler: false }); }
  render() {
    return !this.state.fehler ? this.props.children : (
      <div className="seite" style={{ display: 'grid', gap: '1rem' }}>
        <h1>Diese Seite ließ sich nicht laden</h1>
        <p className="vorspann">Prüfe, ob der lokale Server noch läuft, und lade die Seite neu.</p>
        <div><button type="button" className="knopf haupt" onClick={() => location.reload()}>Seite neu laden</button></div>
      </div>
    );
  }
}

export function App() {
  const [menue, setMenue] = useState(false), [sucheOffen, setSucheOffen] = useState(false), dialog = useRef<HTMLDialogElement>(null), selbst = useRef(0);
  const { pathname, hash } = useLocation(), { darstellung, ruhig } = useNutzer(), speichert = useSpeicherbar();

  useEffect(() => { setMenue(false); if (!hash) scrollTo(0, 0); }, [pathname, hash]);
  // Vor dem ersten Bild anmelden, damit Strg+K schon wirkt, sobald die Seite zu sehen ist.
  useLayoutEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const tippt = (e.target as HTMLElement).closest?.('input, textarea, select');
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !tippt)) { e.preventDefault(); setSucheOffen(true); }
    };
    addEventListener('keydown', taste); return () => removeEventListener('keydown', taste);
  }, []);
  // Das close-Ereignis kommt verzögert. Nach eigenem Schließen wird es übergangen, sonst ginge eine sofort wieder geöffnete Suche zu. So bleibt es nur für Escape.
  useEffect(() => { const d = dialog.current; if (!d) return; if (sucheOffen) { if (!d.open) d.showModal(); } else if (d.open) { selbst.current++; d.close(); } }, [sucheOffen]);

  return (
    <>
      <a className="sprung" href="#inhalt">Zum Inhalt springen</a>
      <header className="kopf">
        <Link to="/" className="marke">
          <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12" fill="none" stroke="var(--leise)" strokeWidth="2" /><path d="M4 16h24M16 4c-7 7-7 17 0 24M16 4c7 7 7 17 0 24" fill="none" stroke="var(--leise)" strokeWidth="1.4" /><path d="M5.6 21.5c4-3 7 .8 10.4-1.2s6.2-1.8 10.4.9" fill="none" stroke="var(--ton)" strokeWidth="2.4" /><circle cx="21" cy="11" r="3.2" fill="#f5b94a" /></svg>
          Geography Explorer
        </Link>
        <nav className={menue ? 'offen' : ''} id="hauptmenue" aria-label="Hauptmenü">
          <NavLink to="/globus">Globus</NavLink><NavLink to="/karte">Weltkarte</NavLink><NavLink to="/laender" className={({ isActive }) => (isActive || pathname.startsWith('/land/') ? 'active' : '')}>Länder</NavLink>
          <NavLink to="/kontinente" className={({ isActive }) => (isActive || pathname.startsWith('/kontinent/') ? 'active' : '')}>Kontinente</NavLink><NavLink to="/themen" className={({ isActive }) => (isActive || MODULE.some((m) => m.pfad === pathname) ? 'active' : '')}>Themen</NavLink><NavLink to="/simulationen" className={({ isActive }) => (isActive || pathname.startsWith('/simulation/') ? 'active' : '')}>Simulationen</NavLink><NavLink to="/vergleich">Vergleich</NavLink><NavLink to="/lernen" className={({ isActive }) => (isActive || pathname === '/lehrplan' || pathname.startsWith('/quiz/') ? 'active' : '')}>Lernen</NavLink><NavLink to="/quellen">Quellen</NavLink>
        </nav>
        <button type="button" className="knopf klein" aria-label={darstellung === 'hell' ? 'Dunkel darstellen' : 'Hell darstellen'} onClick={() => aendere({ darstellung: darstellung === 'hell' ? 'dunkel' : 'hell' })}>{darstellung === 'hell' ? 'Dunkel' : 'Hell'}</button>
        <button type="button" className="knopf klein" onClick={() => setSucheOffen(true)} aria-keyshortcuts="Control+K /">Suchen</button>
        <button type="button" className="knopf klein menue-knopf" aria-expanded={menue} aria-controls="hauptmenue" onClick={() => setMenue(!menue)}>Menü</button>
      </header>
      <dialog ref={dialog} className="suchdialog" aria-label="Suche" onClose={() => { if (selbst.current) selbst.current--; else setSucheOffen(false); }} onClick={(e) => e.target === dialog.current && setSucheOffen(false)}>
        {sucheOffen && <SearchBox autoFocus onDone={() => setSucheOffen(false)} />}
        <div className="reihe" style={{ marginTop: '0.8rem', justifyContent: 'flex-end' }}><button type="button" className="knopf klein" onClick={() => setSucheOffen(false)}>Suche schließen</button></div>
      </dialog>
      <main id="inhalt" tabIndex={-1} style={{ outline: 'none' }}>
        <SeitenGrenze pfad={pathname}>
          <Suspense fallback={<div className="seite" role="status">Wird geladen …</div>}>
            <Routes>
              <Route path="/" element={<Start />} /><Route path="/globus" element={<Globus />} /><Route path="/karte" element={<Karte />} />
              <Route path="/laender" element={<Laender />} /><Route path="/land/:id" element={<Land />} />
              <Route path="/kontinente" element={<Kontinente />} /><Route path="/kontinent/:id" element={<Kontinent />} />
              <Route path="/themen" element={<Themen />} /><Route path="/klima" element={<Klima />} /><Route path="/geologie" element={<Geologie />} /><Route path="/wasser" element={<Wasser />} /><Route path="/ozeane" element={<Ozeane />} /><Route path="/leben" element={<Leben />} /><Route path="/bevoelkerung" element={<Menschen />} /><Route path="/wirtschaft" element={<Wirtschaft />} /><Route path="/politik" element={<Politik />} /><Route path="/deutschland" element={<Deutschland />} /><Route path="/saarland" element={<Saarland />} /><Route path="/karten" element={<Karten />} /><Route path="/lernen" element={<Lernen />} /><Route path="/lehrplan" element={<Lehrplan />} /><Route path="/quiz/:id" element={<Quiz />} /><Route path="/simulationen" element={<Simulationen />} /><Route path="/simulation/:id" element={<Simulation />} /><Route path="/erdgeschichte" element={<Erdgeschichte />} /><Route path="/vergleich" element={<Vergleich />} /><Route path="/quellen" element={<Quellen />} />
              <Route path="*" element={<NichtGefunden />} />
            </Routes>
          </Suspense>
        </SeitenGrenze>
      </main>
      <footer className="fuss">
        <p>{speichert ? 'Lernstand, Karten und Einstellungen liegen nur auf diesem Rechner, im Projektordner.' : 'Der lokale Server speichert gerade nicht. Änderungen gelten vorerst nur für diese Sitzung.'}</p>
        <Link to="/quellen">Quellen, Lizenzen und Datenstand</Link>
        <label className="schalter"><input type="checkbox" checked={ruhig} onChange={(e) => aendere({ ruhig: e.target.checked })} />Weniger Bewegung</label>
      </footer>
    </>
  );
}

export function NichtGefunden() {
  return (
    <div className="seite" style={{ display: 'grid', gap: '1.2rem' }}>
      <h1>Diese Seite gibt es nicht</h1>
      <p className="vorspann">Vielleicht findest du den Ort über die Suche oder in der Länderliste.</p>
      <div className="reihe"><Link className="knopf haupt" to="/laender">Alle Länder ansehen</Link><Link className="knopf" to="/karte">Zur Weltkarte</Link></div>
    </div>
  );
}
