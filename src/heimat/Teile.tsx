import { useMemo } from 'react';
import { QuellenLink } from '../components/Bausteine';
import { Linien } from '../components/Linien';
import { NBSP, ganz } from '../geo/format';
import { sucheAus, type Heimatverzeichnis } from '../geo/suche';
import { einmal } from '../geo/raster';
import { klassenText } from '../klima/farben';
import { STROM, type Anteile, type Teil } from '../wirtschaft/daten';
import { Stapel } from '../wirtschaft/Stapel';
import { BEREICHE, EBENEN, FELDINFO, FELDNAMEN, PUNKTARTEN, flaechenText, ladeReihen, ladeWerte, mitEinheit, platz, uebergeordnet, type Feld, type Gebiet, type Heimatwerte, type Paare } from './daten';
import { HOEHENFARBEN, LAGEN, LAGEN_VON, NUTZUNG, OHNE_WERT, SCHUTZARTEN, STRASSENARTEN, type Bereich, type Lage } from './Heimatwerk';

export type Kartenfeld = Feld | 'relief';
const klasseVon = (f: Feld, v: number) => FELDINFO[f].klassen.find((k) => v < k.bis)!.farbe;
export const farbenVon = (liste: Gebiet[], f: Kartenfeld) => (f === 'relief' ? null : new Map(liste.flatMap((g): [string, string][] => { const v = g.werte[f]; return v === null ? [] : [[g.id, klasseVon(f, v)]]; })));
export const lesetext = (w: Heimatwerte | null, id: string | null, f: Kartenfeld) => { const g = id ? w?.alle.get(id) : null; if (!g) return 'Zeiger auf ein Gebiet halten oder tippen'; if (f === 'relief') return g.langname; const v = g.werte[f]; return `${g.langname}: ${v === null ? 'keine Angabe' : mitEinheit(f, v)}`; };
export const einwohner = (g: Gebiet) => (g.einwohner ? ganz(g.einwohner) : 'unbewohnt');

export function Lagenwahl({ bereich, lagen, setze }: { bereich: Bereich; lagen: Lage[]; setze: (l: string) => void }) {
  return <fieldset className="ebenen"><legend>Dazu einblenden</legend>{LAGEN_VON[bereich].map((l) => <label key={l} className="schalter"><input type="checkbox" checked={lagen.includes(l)} onChange={() => setze(LAGEN_VON[bereich].filter((x) => (x === l ? !lagen.includes(l) : lagen.includes(x))).join(','))} />{LAGEN[l]}</label>)}</fieldset>;
}
export function Feldwahl({ feld, felder, setze }: { feld: Kartenfeld; felder: Feld[]; setze: (f: Kartenfeld) => void }) {
  return <div className="regler"><label htmlFor="feld">Karte zeigt</label><select id="feld" value={feld} onChange={(e) => setze(e.target.value as Kartenfeld)}><option value="relief">Höhen und Landschaft</option>{felder.map((f) => <option key={f} value={f}>{FELDINFO[f].name}</option>)}</select></div>;
}
const Zeichen = ({ was }: { was: readonly (readonly [string, string])[] }) => <>{was.map(([name, farbe]) => <li key={name}><i style={{ background: farbe }} aria-hidden="true" />{name}</li>)}</>;
export function Kartenlegende({ bereich, feld, lagen }: { bereich: Bereich; feld: Kartenfeld; lagen: Lage[] }) {
  const info = feld === 'relief' ? null : FELDINFO[feld], hoehen = HOEHENFARBEN.filter(([m]) => (bereich === 'saarland' ? m >= 150 && m <= 800 : m >= 0)), hat = (l: Lage) => lagen.includes(l);
  return (
    <div className="legende-block"><strong>{info ? info.einheit.replace(/^%/, 'in %') : 'Höhe über dem Meeresspiegel'}</strong>
      <ul>{info ? <>{info.klassen.map((k, i) => <li key={k.farbe}><i style={{ background: k.farbe }} aria-hidden="true" />{klassenText(info.klassen, i, info.zeige)}</li>)}<li><i style={{ background: OHNE_WERT }} aria-hidden="true" />keine Angabe</li></> : hoehen.map(([m, farbe]) => <li key={m}><i style={{ background: farbe }} aria-hidden="true" />{ganz(m)}{NBSP}m</li>)}
        {hat('nutzung') && <Zeichen was={Object.values(NUTZUNG)} />}{hat('schutz') && <Zeichen was={Object.values(SCHUTZARTEN)} />}{hat('strassen') && <Zeichen was={Object.values(STRASSENARTEN).slice(0, bereich === 'saarland' ? 4 : 2)} />}{hat('bahnen') && <Zeichen was={[['Bahnstrecke', '#f3f1ff']]} />}{hat('punkte') && <Zeichen was={Object.values(PUNKTARTEN)} />}
      </ul>
      {(lagen.some((l) => ['strassen', 'orte', 'punkte', 'gewaesser', 'landschaften'].includes(l))) && <small>Beim Vergrößern erscheinen mehr Einzelheiten.</small>}
    </div>
  );
}

/** Angaben zum gewählten Gebiet neben der Karte */
export function Gebietsblatt({ w, g, feld, zeichen, waehle, rahme }: { w: Heimatwerte; g: Gebiet; feld: Kartenfeld; zeichen: { art: string; name: string }[]; waehle: (id: string) => void; rahme: (id: string) => void }) {
  const f = feld === 'relief' ? null : feld, v = f && g.werte[f], ueber = uebergeordnet(w, g), p = f && v !== null && g.ebene !== 'bund' ? platz(w.ebenen[g.ebene], f, v!) : null;
  return (
    <section className="heimat-blatt" aria-label="Gewähltes Gebiet" aria-live="polite">
      <h2>{g.name}</h2>
      <p className="leise">{g.art}{ueber.map((u) => <span key={u.id}>, <button type="button" className="textknopf" onClick={() => waehle(u.id)}>{u.langname}</button></span>)}</p>
      <dl className="fakten"><dt>Einwohner</dt><dd>{einwohner(g)}</dd><dt>Fläche</dt><dd>{flaechenText(g.km2)}</dd>
        {f && <><dt>{FELDINFO[f].name}</dt><dd>{v === null ? 'keine Angabe' : mitEinheit(f, v!)}{p && <small className="leise">Platz {ganz(p.platz)} von {ganz(p.von)} {g.ebene === 'laender' ? 'Ländern' : g.ebene === 'kreise' ? 'Kreisen' : 'Gemeinden'}. Deutschland: {FELDINFO[f].zeige(w.bund.werte[f]!)}</small>}</dd></>}
      </dl>
      {zeichen.length > 0 && <ul className="heimat-zeichen">{zeichen.map((z) => <li key={z.art + z.name}><b>{z.name}</b> <span className="leise">{z.art}</span></li>)}</ul>}
      <div className="reihe"><button type="button" className="knopf klein" onClick={() => rahme(g.id)}>Heranholen</button></div>
    </section>
  );
}

/** Alle Kennwerte mehrerer Gebiete nebeneinander, Deutschland als Maßstab */
export function Kennwerttabelle({ w, gebiete, titel }: { w: Heimatwerte; gebiete: Gebiet[]; titel: string }) {
  const spalten = [...gebiete, w.bund];
  return (
    <div className="tabellen-rahmen" tabIndex={0} role="group" aria-label={titel}><table className="tabelle werte heimat-werte"><caption>{titel}</caption><thead><tr><th scope="col">Kennwert</th>{spalten.map((g) => <th scope="col" key={g.id}>{g.langname}</th>)}</tr></thead>
      <tbody><tr><th scope="row">Einwohner</th>{spalten.map((g) => <td key={g.id}>{einwohner(g)}</td>)}</tr><tr><th scope="row">Fläche<small>km²</small></th>{spalten.map((g) => <td key={g.id}>{ganz(g.km2)}</td>)}</tr>
        {FELDNAMEN.map((f) => <tr key={f}><th scope="row">{FELDINFO[f].name}<small>{FELDINFO[f].einheit}</small></th>{spalten.map((g) => <td key={g.id}>{g.werte[f] === null ? '–' : FELDINFO[f].zeige(g.werte[f]!)}</td>)}</tr>)}</tbody></table></div>
  );
}

type Reihen = Awaited<ReturnType<typeof ladeReihen>>;
/** Für Gemeinden gibt es keine Zeitreihe. Dann steht ihr Kreis an ihrer Stelle. */
export const mitReihe = (w: Heimatwerte, g: Gebiet) => (g.id.length === 8 ? w.alle.get(g.id.slice(0, 5))! : g);
/** Bezieht jede Reihe auf ihren Wert im ersten gemeinsamen Jahr. So lassen sich große und kleine Gebiete vergleichen. */
export function alsIndex(reihen: { name: string; punkte: Paare }[]): { jahr: number; reihen: { name: string; punkte: Paare }[] } {
  const jahr = Math.max(...reihen.map((r) => r.punkte[0]?.[0] ?? -Infinity));
  return { jahr, reihen: reihen.map((r) => { const basis = r.punkte.find((p) => p[0] === jahr)?.[1]; return { name: r.name, punkte: basis ? r.punkte.filter((p) => p[0] >= jahr).map(([j, v]): [number, number] => [j, (100 * v) / basis]) : [] }; }) };
}
const eins = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const SEKTOREN: Teil[] = BEREICHE.map(([, name], i) => ({ name, farbe: STROM[i].farbe }));
/** Erwerbstätige je Bereich in Prozent. Jahre, in denen ein Bereich fehlt, bleiben weg. */
export function anteile(r: Reihen[string]['arbeit']): Anteile {
  const nach = BEREICHE.map(([k]) => new Map(r[k])); return [...nach[0].keys()].filter((j) => nach.every((n) => n.has(j))).map((j) => { const v = nach.map((n) => n.get(j)!), s = v.reduce((a, b) => a + b, 0); return [j, ...v.map((x) => (100 * x) / s)]; });
}
export function Entwicklung({ w, reihen, gebiete }: { w: Heimatwerte; reihen: Reihen; gebiete: Gebiet[] }) {
  const da = [...new Map(gebiete.map((g) => mitReihe(w, g)).map((g) => [g.id, g])).values()], alle = [...da.filter((g) => g !== w.bund), w.bund], ew = useMemo(() => alsIndex(alle.map((g) => ({ name: g.langname, punkte: reihen[g.id].ew }))), [reihen, alle.map((g) => g.id).join()]);
  const stapel = da.map((g) => ({ g, daten: anteile(reihen[g.id].arbeit) }));
  return (
    <>
      <div className="klima-paar"><Linien titel="Bevölkerung im Vergleich" einheit={`Einwohner, ${ew.jahr} = 100`} zeige={eins} abNull={false} reihen={ew.reihen} /><Linien titel="Wirtschaftsleistung" einheit="Euro je Einwohner, in Preisen des jeweiligen Jahres" zeige={ganz} reihen={alle.map((g) => ({ name: g.langname, punkte: reihen[g.id].bip }))} /></div>
      <p className="leise breit-text">Quelle: <QuellenLink id="eurostat-kreise" kurz="Eurostat" />, Einwohner am 1. Januar. Der Sprung um 2022 entsteht zum Teil durch den Zensus, mit dem die Einwohnerzahlen neu bestimmt wurden.{gebiete.some((g) => g.id.length === 8) && ' Für Gemeinden gibt es dort keine Zeitreihen. Gezeigt ist jeweils der Kreis.'}</p>
      <h3>Wo Menschen arbeiten</h3>
      <div className="klima-paar">{stapel.map(({ g, daten }) => <div key={g.id} className="klima-ort">{daten.length ? <Stapel titel={g.langname} zusatz="Erwerbstätige am Arbeitsort in %" teile={SEKTOREN} daten={daten} von={daten[0][0]} bis={daten.at(-1)![0]} /> : <p className="leise">Für {g.langname} fehlen Angaben.</p>}</div>)}</div>
    </>
  );
}

/** Suche über alle Länder, Kreise und Gemeinden, auch die kleinen */
export const ladeGebietssuche = () => einmal('heimat-suche', async () => { const w = await ladeWerte(), nurEine = (g: Gebiet) => g.ebene === 'laender' || (g.ebene === 'kreise' ? g.name !== w.alle.get(g.id.slice(0, 2))!.name : w.alle.get(g.id.slice(0, 5))!.name !== g.name || !/Stadt/.test(w.alle.get(g.id.slice(0, 5))!.art)); const v: Heimatverzeichnis = { gebiete: [...w.alle.values()].filter((g) => g !== w.bund && nurEine(g)).map((g) => [g.id, g.name, g.art, g.einwohner]), ortsteile: [] }; return sucheAus([], [], [], [], [], [], v); });
export const ebenenName = (g: Gebiet) => (g.ebene === 'bund' ? 'Staat' : EBENEN[g.ebene]);
