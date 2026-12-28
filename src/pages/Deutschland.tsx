import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { SearchBox } from '../components/SearchBox';
import { deutschlandthemen } from '../content';
import type { Heimatthema } from '../content/schema';
import { ganz } from '../geo/format';
import { EBENEN, FELDER, FELDINFO, FELDNAMEN, ladeReihen, ladeWerte, rangliste, type Feld, type Gebiet, type Gebietsebene } from '../heimat/daten';
import { Heimatkarte, type Kartenziel } from '../heimat/Heimatkarte';
import { LAGEN_VON } from '../heimat/Heimatwerk';
import { Entwicklung, Feldwahl, Gebietsblatt, Kartenlegende, Kennwerttabelle, Lagenwahl, farbenVon, ladeGebietssuche, lesetext, type Kartenfeld } from '../heimat/Teile';

export const liesZiel = (q: URLSearchParams): Kartenziel | null => { const t = (q.get('ort') ?? '').split(',').map(Number); return t.length === 3 && t.every(Number.isFinite) ? { lon: t[0], lat: t[1], zoom: t[2], ...(q.get('name') && { name: q.get('name')! }) } : null; };
const ebeneVon = (id: string): Gebietsebene => (id.length === 2 ? 'laender' : id.length === 5 ? 'kreise' : 'gemeinden');
export default function Deutschland() {
  useTitel('Deutschland');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), { daten: w, fehler } = useDaten(ladeWerte), { daten: reihen, fehler: ohneReihen } = useDaten(ladeReihen);
  const feld: Kartenfeld = q.get('feld') === 'relief' ? 'relief' : (q.get('feld') ?? '') in FELDER ? (q.get('feld') as Feld) : 'dichte', grob = feld !== 'relief' && !!FELDINFO[feld].grob, gebiet = q.get('gebiet'), g = (gebiet && w?.alle.get(gebiet)) || null;
  const wunsch = (q.get('ebene') ?? '') in EBENEN ? (q.get('ebene') as Gebietsebene) : gebiet ? ebeneVon(gebiet) : 'kreise', ebene = grob && wunsch === 'gemeinden' ? 'kreise' : wunsch;
  const lagen = LAGEN_VON.deutschland.filter((l) => (q.get('lagen') ?? (feld === 'relief' ? 'gewaesser,landschaften,orte' : 'orte')).split(',').includes(l)), ziel = useMemo(() => liesZiel(q), [q]);
  const [rahmen, setRahmen] = useState<{ id: string; nr: number } | null>(() => (gebiet && !q.get('ort') ? { id: gebiet, nr: 0 } : null)), [zeichen, setZeichen] = useState<{ art: string; name: string }[]>([]);
  const setze = useCallback((neu: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  const farben = useMemo(() => (w ? farbenVon(w.ebenen[ebene], feld) : null), [w, ebene, feld]), rahme = (id: string) => setRahmen((r) => ({ id, nr: (r?.nr ?? 0) + 1 }));
  const zurKarte = () => document.getElementById('karte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' });
  const waehle = (id: string | null) => { setZeichen([]); setze({ gebiet: id, ort: null, name: null, ...(id && { ebene: ebeneVon(id) }) }); }, suche = (id: string) => { waehle(id); rahme(id); };
  const zeige = (z: NonNullable<Heimatthema['zeige']>) => { setZeichen([]); setze({ feld: z.feld ?? 'relief', ebene: z.ebene ?? null, lagen: z.lagen ?? null, gebiet: z.gebiet ?? null, mit: z.mit ?? q.get('mit'), ort: z.ort ? z.ort.join(',') : null, name: z.name ?? null }); if (z.gebiet && !z.ort) rahme(z.gebiet); else if (!z.ort) rahme('00'); zurKarte(); };
  const a = g ?? w?.alle.get('10') ?? null, b = (q.get('mit') && w?.alle.get(q.get('mit')!)) || w?.alle.get(a?.id === '11' ? '10' : '11') || null, rangfeld: Feld = feld === 'relief' ? 'dichte' : feld;
  return (
    <div className="seite breit">
      <div className="karten-titel" id="karte"><h1>Deutschland</h1><p className="leise">16 Länder, 400 Kreise und fast 11.000 Gemeinden. Wähle einen Kennwert und klicke auf ein Gebiet.</p></div>
      <div className="buehne gross">
        <Heimatkarte bereich="deutschland" ebene={ebene} farben={farben} lagen={lagen.join(',')} wahl={gebiet} ziel={ziel} rahmen={rahmen} lesen={(id) => lesetext(w, id, feld)} onWahl={(id, z) => { waehle(id); setZeichen(z); }} />
        <aside className="pult" aria-label="Einstellungen der Karte" tabIndex={0}>
          <SearchBox schwebend lade={ladeGebietssuche} name="Land, Kreis oder Gemeinde suchen" beispiel="Kreis oder Gemeinde" leer="Kein Gebiet mit diesem Namen. Ortsteile stehen nur für das Saarland bereit." waehle={(t) => t.id && suche(t.id)} />
          <Feldwahl feld={feld} felder={FELDNAMEN} setze={(f) => setze({ feld: f })} />
          <div className="regler"><label htmlFor="ebene">Grenzen</label><select id="ebene" value={ebene} onChange={(e) => setze({ ebene: e.target.value })}>{Object.entries(EBENEN).map(([k, n]) => <option key={k} value={k} disabled={grob && k === 'gemeinden'}>{n}{grob && k === 'gemeinden' ? ' (keine Angaben)' : ''}</option>)}</select></div>
          {!w ? <Lade fehler={fehler} was="Kennwerte" /> : g && <Gebietsblatt w={w} g={g} feld={feld} zeichen={zeichen} waehle={suche} rahme={rahme} />}
          <Kartenlegende bereich="deutschland" feld={feld} lagen={lagen} />
          <Lagenwahl bereich="deutschland" lagen={lagen} setze={(l) => setze({ lagen: l })} />
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>{feld !== 'relief' && <>{FELDINFO[feld].name}: <QuellenLink id={FELDINFO[feld].quelle} />. {FELDINFO[feld].hinweis} </>}Grenzen, Gewässer, Straßen, Namen und Höhen: <QuellenLink id="bkg-vg250" kurz="© BKG 2026, dl-de/by-2-0" />, für diese Karte vereinfacht.</span></p>
      </div>

      <section className="abschnitt" aria-labelledby="vergleich-titel"><h2 id="vergleich-titel">Zwei Gebiete im Vergleich</h2>
        <p className="vorspann">Das erste Gebiet ist das auf der Karte gewählte. Deutschland steht als Maßstab daneben.</p>
        {!w || !reihen || !a || !b ? <Lade fehler={fehler || ohneReihen} was="Kennwerte" /> : <>
          <div className="klima-wahl">{([['Erstes Gebiet', a, (id: string) => suche(id)], ['Zweites Gebiet', b, (id: string) => setze({ mit: id })]] as const).map(([n, x, tu]) => <div key={n} className="heimat-wahl"><span><span className="leise">{n}: </span><b>{x.langname}</b></span><SearchBox schwebend lade={ladeGebietssuche} name={`${n} suchen`} beispiel="anderes Gebiet suchen" leer="Kein Gebiet mit diesem Namen." waehle={(t) => t.id && tu(t.id)} /></div>)}</div>
          <Kennwerttabelle w={w} gebiete={a.id === b.id ? [a] : [a, b]} titel={`${a.langname}${a.id === b.id ? '' : ` und ${b.langname}`}`} />
          <p className="leise breit-text">Quellen: <QuellenLink id="zensus2022" kurz="Zensus 2022" />, <QuellenLink id="eurostat-kreise" kurz="Eurostat" />, <QuellenLink id="dwd-raster" kurz="Deutscher Wetterdienst" />, <QuellenLink id="bkg-vg250" kurz="BKG" />. Ein Strich bedeutet: keine Angabe, bei Gemeinden oft, weil es sie nur für Kreise gibt.</p>
          <Entwicklung w={w} reihen={reihen} gebiete={[a, b]} />
        </>}
      </section>

      <section className="abschnitt" aria-labelledby="rang-titel"><h2 id="rang-titel">Rangliste: {FELDINFO[rangfeld].name}</h2>
        <p className="vorspann">{EBENEN[ebene]}, geordnet nach dem Kennwert der Karte, {FELDINFO[rangfeld].einheit}.{ebene === 'gemeinden' && ' In sehr kleinen Gemeinden machen wenige Menschen viel aus, deshalb stehen sie oft ganz oben oder ganz unten.'}</p>
        {!w ? <Lade fehler={fehler} was="Kennwerte" /> : <Rang liste={rangliste(w.ebenen[ebene], rangfeld)} feld={rangfeld} ebene={ebene} waehle={(id) => { suche(id); zurKarte(); }} land={(x) => (x.ebene === 'laender' ? '' : w.alle.get(x.id.slice(0, 2))!.name)} />}
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Deutschland verstehen" />
        <Koerper teile={deutschlandthemen.map((t) => ({ id: t.id, titel: t.titel, abschnitt: t.abschnitt, inhalt: <Themenseite thema={t}>{(t.zeige || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}</Themenseite> }))} />
      </section>
    </div>
  );
}

function Rang({ liste, feld, ebene, waehle, land }: { liste: Gebiet[]; feld: Feld; ebene: Gebietsebene; waehle: (id: string) => void; land: (g: Gebiet) => string }) {
  const teile: [string, Gebiet[], number][] = ebene === 'laender' ? [['Alle Länder', liste, 1]] : [['Die höchsten Werte', liste.slice(0, 12), 1], ['Die niedrigsten Werte', liste.slice(-12), liste.length - 11]];
  return (
    <div className="klima-paar">{teile.map(([titel, zeilen, ab]) => (
      <table key={titel} className="tabelle werte heimat-rang"><caption>{titel}</caption><thead><tr><th scope="col">Platz</th><th scope="col">Gebiet</th><th scope="col">Wert</th></tr></thead>
        <tbody>{zeilen.map((g, i) => <tr key={g.id}><td>{ganz(ab + i)}</td><th scope="row"><button type="button" className="textknopf" onClick={() => waehle(g.id)}>{g.langname}</button>{land(g) && <small>{land(g)}</small>}</th><td>{FELDINFO[feld].zeige(g.werte[feld]!)}</td></tr>)}</tbody></table>
    ))}</div>
  );
}
