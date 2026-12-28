import { useEffect, useRef, useState } from 'react';
import { useNutzer, wenigBewegung } from '../app/store';
import type { Gebietsebene } from './daten';
import { Heimatwerk, LAGEN, SCHRAEG, type Bereich, type Lage } from './Heimatwerk';

export interface Kartenziel { lon: number; lat: number; zoom: number; name?: string }
const FEHLT: Record<string, string> = { grund: 'Die Landesgrenzen', 'ebene-laender': 'Die Grenzen der Länder', 'ebene-kreise': 'Die Grenzen der Kreise', 'ebene-gemeinden': 'Die Grenzen der Gemeinden', ...Object.fromEntries(Object.entries(LAGEN).map(([l, n]) => [`lage-${l}`, `Die Ebene „${n}“`])) };
/** Die Karte mit Knöpfen und Lesezeile. Alle Einstellungen kommen von der Seite. */
export function Heimatkarte({ bereich, ebene, farben, lagen, wahl, ziel, rahmen, lesen, onWahl }: { /** Gebiet, das ins Bild rückt. Eine neue Nummer rückt dasselbe Gebiet noch einmal hinein. */ rahmen: { id: string; nr: number } | null; bereich: Bereich; ebene: Gebietsebene; farben: Map<string, string> | null; lagen: string; wahl: string | null; ziel: Kartenziel | null; lesen: (id: string | null) => string; onWahl: (id: string | null, zeichen: { art: string; name: string }[]) => void }) {
  const behaelter = useRef<HTMLDivElement>(null), werk = useRef<Heimatwerk | null>(null), { ruhig } = useNutzer(), [bereit, setBereit] = useState(false), [fehler, setFehler] = useState(''), [ueber, setUeber] = useState<string | null>(null), erstes = useRef(ziel), jetzt = useRef(onWahl); jetzt.current = onWahl;
  useEffect(() => {
    const kasten = behaelter.current!; let w: Heimatwerk;
    try { w = new Heimatwerk({ behaelter: kasten, bereich, ansicht: erstes.current ?? SCHRAEG[bereich], ruhig: wenigBewegung(), onFehler: (was) => setFehler(`${FEHLT[was] ?? was} ließen sich nicht laden. Prüfe, ob der lokale Server läuft.`) }); }
    catch (e) { console.error(e); setFehler('Die Karte braucht WebGL 2. Dieser Browser stellt es gerade nicht bereit.'); return; }
    // Auf schmalen Bildschirmen passt Deutschland erst mit etwas weniger Zoom hinein.
    if (!erstes.current) { const b = kasten.clientWidth, h = kasten.clientHeight, n = bereich === 'saarland' ? Math.log2(Math.min(b / 560, h / 520)) : Math.log2(Math.min(b / 470, h / 640)); w.karte.jumpTo({ zoom: SCHRAEG[bereich].zoom + n }); }
    werk.current = w; const c = w.karte.getCanvas(), klick = (x: number, y: number) => jetzt.current(w.bei(x, y), w.zeichen(x, y));
    w.karte.on('click', (e) => klick(e.point.x, e.point.y)); w.karte.on('mousemove', (e) => setUeber(w.bei(e.point.x, e.point.y))); w.karte.on('mouseout', () => setUeber(null));
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); klick(c.clientWidth / 2, c.clientHeight / 2); } });
    w.karte.on('idle', () => { if (w.vollstaendig) { kasten.setAttribute('data-bereit', 'ja'); setBereit(true); } });
    return () => { kasten.removeAttribute('data-bereit'); werk.current = null; setBereit(false); w.schliesse(); };
  }, [bereich, ruhig]);
  useEffect(() => { behaelter.current?.removeAttribute('data-bereit'); void werk.current?.setzeEbene(ebene).catch(() => {}); }, [ebene, bereich, ruhig]);
  useEffect(() => { behaelter.current?.removeAttribute('data-bereit'); void werk.current?.setzeLagen(new Set(lagen.split(',').filter(Boolean) as Lage[])); }, [lagen, bereich, ruhig]);
  useEffect(() => { werk.current?.setzeFarben(farben); }, [farben, bereich, ruhig]);
  useEffect(() => { void werk.current?.waehle(wahl).catch(() => {}); }, [wahl, bereich, ruhig]);
  useEffect(() => { if (rahmen) void werk.current?.rahme(rahmen.id).catch(() => {}); }, [rahmen, bereich, ruhig]);
  const zielText = ziel && `${ziel.lon},${ziel.lat},${ziel.zoom},${ziel.name ?? ''}`;
  useEffect(() => { const w = werk.current; if (!w) return; w.setzeZiel(ziel?.name ? { ...ziel, name: ziel.name } : null); if (ziel && erstes.current !== ziel) w.gehe(ziel); erstes.current = null; }, [zielText, bereich, ruhig]);
  return (
    <div className="buehne-bild">
      <div ref={behaelter} className="karten-flaeche" data-modus="waehlen" /><span className="karten-mitte" aria-hidden="true" />
      {!bereit && !fehler && <p className="karten-lade" role="status">Karte wird geladen …</p>}{fehler && <p className="karten-lade" role="alert">{fehler}</p>}
      <div className="werkzeuge oben-rechts"><button type="button" className="knopf klein" aria-label="Vergrößern" onClick={() => werk.current?.karte.zoomIn()}>+</button><button type="button" className="knopf klein" aria-label="Verkleinern" onClick={() => werk.current?.karte.zoomOut()}>−</button><button type="button" className="knopf klein" onClick={() => werk.current?.gehe(SCHRAEG[bereich])}>{bereich === 'saarland' ? 'Ganzes Saarland' : 'Ganz Deutschland'}</button></div>
      <output className="lesezeile">{lesen(ueber)}</output>
    </div>
  );
}
