import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { aendere, useNutzer, wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, useDaten, useTitel } from '../components/Bausteine';
import { Linien } from '../components/Linien';
import { SearchBox } from '../components/SearchBox';
import { KLIMAGRUPPE, KLIMASTAENDE, klima as zonen, klimathemen } from '../content';
import type { Thema } from '../content/schema';
import { NBSP, ganz } from '../geo/format';
import { koordinaten, type Punkt } from '../geo/geodaesie';
import { MONATE, OHNE, feldBei, klimaBei, ladeKlimaanteile, ladeKlimareihen, ladeMonat, ladeWind, zelle, type Klima as Werte } from '../klima/daten';
import { FELDER, klassenText, type Feld } from '../klima/farben';
import { Klimadiagramm, eins, rahmen } from '../klima/Klimadiagramm';
import { Klimakarte, type Marke } from '../klima/Klimakarte';
import { koeppen } from '../klima/koeppen';

const STANDARD: [string, string] = ['7.09,49.56,Bostalsee', '-60.02,-3.1,Manaus'];
const liesMarke = (s: string | null): Marke | null => { const m = /^(-?[\d.]+),(-?[\d.]+)(?:,(.*))?$/s.exec(s ?? ''); if (!m) return null; const lon = Number(m[1]), lat = Number(m[2]); return Math.abs(lon) <= 180 && Math.abs(lat) <= 90 ? { ort: [lon, lat], name: (m[3] || koordinaten([lon, lat])).slice(0, 60) } : null; };
const alsText = (o: Punkt, name = '') => `${o[0].toFixed(2)},${o[1].toFixed(2)}${name && `,${name}`}`;

export default function Klima() {
  useTitel('Klima');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), { stufe } = useNutzer(), einfach = stufe === 'einfach';
  const feld = (q.get('feld') ?? '') in FELDER ? (q.get('feld') as Feld) : 't', monatRoh = Number(q.get('monat') ?? 1), monat = Number.isInteger(monatRoh) && monatRoh >= 0 && monatRoh <= 12 ? monatRoh : 1, mitWind = q.get('wind') === '1';
  const a = q.get('a') ?? STANDARD[0], b = q.get('b') ?? (q.has('a') ? '' : STANDARD[1]), marken = useMemo(() => [liesMarke(a), liesMarke(b)].filter((m) => !!m), [a, b]);
  const [zeiger, setZeiger] = useState<Punkt | null>(null), [ziel, setZiel] = useState<'a' | 'b'>('a'), [spielt, setSpielt] = useState(false), [wert, setWert] = useState('');
  const setze = useCallback((neu: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  // Beim ersten Setzen eines Orts bleibt der andere erhalten, auch wenn er noch die Vorgabe ist
  const waehle = useCallback((o: Punkt, name = '') => setze({ a, b, [ziel]: alsText(o, name) }), [a, b, ziel, setze]);
  useEffect(() => { if (!spielt) return; const t = setTimeout(() => setze({ monat: String(monat >= 12 ? 1 : monat + 1) }), 1300); return () => clearTimeout(t); }, [spielt, monat, setze]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);

  const info = FELDER[feld], klassen = info.klassen(monat === 0), wann = monat ? MONATE[monat - 1] : info.jahrText;
  useEffect(() => {
    if (!zeiger) { setWert(''); return; } let an = true;
    void (async () => { const v = feld === 'druck' ? feldBei((await ladeWind(monat)).druck, ...zeiger) / 10 : await ladeMonat(feld, monat).then((r) => { const w = r.werte[zelle(...zeiger)]; return w === OHNE ? null : feld === 'p' && !monat ? w : w / 10; });
      if (an) setWert(`${koordinaten(zeiger)}: ${v === null ? 'keine Werte' : `${feld === 'p' ? ganz(v) : eins(v)}${NBSP}${info.einheit}`}`); })().catch(() => {});
    return () => { an = false; };
  }, [zeiger, feld, monat, info]);
  const zeigeThema = (z: NonNullable<Thema['zeige']>) => { setSpielt(false); setze({ feld: z.feld, monat: String(z.monat), wind: z.wind ? '1' : null, ...(z.orte && { a: alsText([z.orte[0][0], z.orte[0][1]], z.orte[0][2]), b: z.orte[1] ? alsText([z.orte[1][0], z.orte[1][1]], z.orte[1][2]) : '' }) }); document.getElementById('klimakarte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' }); };
  return (
    <div className="seite breit">
      <div className="karten-titel" id="klimakarte"><h1>Klima</h1><p className="leise">Wähle Größe und Monat. Ein Klick auf die Karte zeigt das Klimadiagramm des Ortes.</p></div>
      <div className="buehne klima">
        <div className="klima-bild">
          <Klimakarte feld={feld} monat={monat} mitWind={mitWind} marken={marken} onWahl={waehle} onZeiger={setZeiger} />
          <div className="klima-zeit">
            <button type="button" className="knopf klein" aria-pressed={spielt} onClick={() => { if (!monat) setze({ monat: '1' }); setSpielt(!spielt); }}>{spielt ? 'Anhalten' : 'Jahr abspielen'}</button>
            <div className="regler"><label htmlFor="monat">Zeitraum <output>{wann}</output></label><input id="monat" type="range" min={1} max={12} value={monat || 1} aria-valuetext={wann} onChange={(e) => { setSpielt(false); setze({ monat: e.target.value }); }} /></div>
            <button type="button" className="knopf klein" aria-pressed={monat === 0} onClick={() => { setSpielt(false); setze({ monat: monat ? '0' : '1' }); }}>Ganzes Jahr</button>
          </div>
        </div>
        <aside className="pult" aria-label="Einstellungen der Klimakarte" tabIndex={0}>
          <div className="regler"><label htmlFor="feld">Karte zeigt</label><select id="feld" value={feld} onChange={(e) => setze({ feld: e.target.value })}>{Object.entries(FELDER).map(([k, f]) => <option key={k} value={k}>{f.name}</option>)}</select></div>
          <label className="schalter"><input type="checkbox" checked={mitWind} onChange={() => setze({ wind: mitWind ? null : '1' })} />Wind in 10 Meter Höhe</label>
          <div className="legende-block"><strong>{info.name} in {info.einheit}, {wann}</strong><ul>{klassen.map((k, i) => <li key={k.farbe}><i style={{ background: k.farbe }} aria-hidden="true" />{klassenText(klassen, i, ganz)}</li>)}</ul></div>
          <output className="klima-wert">{wert || 'Zeiger auf die Karte halten oder tippen, um Werte zu lesen'}</output>
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>Temperatur und Niederschlag: <QuellenLink id="chelsa" kurz="CHELSA" />, Mittel 1981 bis 2010, auf Zellen von 0,25 Grad gemittelt. Druck und Wind: <QuellenLink id="era5" kurz="ERA5" />, Mittel 1990 bis 2019, Raster von 1,5 Grad. Beides sind Modellergebnisse auf Grundlage von Messungen, keine Messwerte einer Station. Die Projektion ist flächentreu. <Link to="/globus?ebenen=grenzen,klima">Klimazonen auf dem Globus</Link></span></p>
      </div>

      <section className="abschnitt klima-orte" aria-labelledby="orte-titel">
        <h2 id="orte-titel">Zwei Orte vergleichen</h2>
        <div className="klima-wahl">
          <div className="reihe" role="group" aria-label="Welcher Ort wird geändert?">{(['a', 'b'] as const).map((z) => <button key={z} type="button" className="knopf klein" aria-pressed={ziel === z} onClick={() => setZiel(z)}>Ort {z.toUpperCase()} ändern</button>)}</div>
          <SearchBox schwebend name={`Ort ${ziel.toUpperCase()} suchen`} waehle={(t) => waehle(t.punkt!, t.art === 'Koordinaten' ? '' : t.titel)} />
        </div>
        <Orte marken={marken} />
      </section>

      <section className="abschnitt">
        <div className="reihe"><h2>Klima verstehen</h2><button type="button" className="knopf klein" aria-pressed={einfach} onClick={() => aendere({ stufe: einfach ? 'ausfuehrlich' : 'einfach' })}>Einfach erklärt</button></div>
        <Koerper teile={klimathemen.map((t) => ({ id: t.id, titel: t.titel, inhalt: (
          <div className="block">
            <div className="lesetext"><p>{einfach ? t.einfach : t.text}</p></div>
            {t.reihe && <Messreihe art={t.reihe} />}
            {t.id === 'klimawandel' && <Verschiebung />}
            {t.zeige && <div className="reihe"><button type="button" className="knopf klein" onClick={() => zeigeThema(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button></div>}
            <ul className="quellen klein">{t.quellen.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.titel}</a></li>)}</ul>
          </div>) }))} />
      </section>
    </div>
  );
}

function Orte({ marken }: { marken: Marke[] }) {
  const schluessel = marken.map((m) => m.ort.join()).join(';'), [stand, setStand] = useState<{ fuer: string; werte: (Werte | null)[] } | null>(null), [fehler, setFehler] = useState(false);
  useEffect(() => { let an = true; setFehler(false); Promise.all(marken.map((m) => klimaBei(m.ort))).then((werte) => { if (an) setStand({ fuer: schluessel, werte }); }, (e: unknown) => { console.error(e); if (an) setFehler(true); }); return () => { an = false; }; }, [schluessel]);
  if (!marken.length) return <p className="leise">Noch kein Ort gewählt.</p>;
  if (fehler || !stand || stand.fuer !== schluessel) return <Lade fehler={fehler} was="Klimawerte" />;
  const da = stand.werte.filter((w) => !!w), r = da.length ? rahmen(da) : { unten: 0, oben: 20 };
  return (
    <>
      <div className="klima-paar">{marken.map((m, i) => { const w = stand.werte[i], name = `${'AB'[i]}: ${m.name}`; if (!w) return <div key={i}><strong>{name}</strong><p className="leise">Für diesen Ort gibt es keine Werte. Die Karte endet bei 84° Nord.</p></div>;
        const k = koeppen(w.t, w.p), z = zonen.get(k.nr)!; return (
          <div key={i} className="klima-ort"><Klimadiagramm klima={w} name={name} r={r} />
            <div className="klima-befund"><h3><i className="farbfeld" style={{ background: z.farbe }} aria-hidden="true" /> {z.name} ({k.code})</h3><ul>{k.gruende.map((g) => <li key={g}>{g}</li>)}</ul></div>
          </div>); })}</div>
      <p className="leise klima-hinweis">Diagramm nach Walter und Lieth: 10{NBSP}°C stehen auf gleicher Höhe wie 20{NBSP}mm. Ragt der Balken über die Linie, gilt der Monat als feucht, sonst als trocken. Über 100{NBSP}mm ist die Skala zehnfach gestaucht, die gestrichelte Linie markiert den Wechsel. Die Werte gelten für eine Zelle von 0,25 Grad, das sind bis zu 28 mal 28 Kilometer. In Gebirgen und an Küsten weichen Stationen davon ab. Auch die Klimazone ist aus diesen Werten berechnet und kann von der Klimakarte auf Länderseiten abweichen, die einen anderen Zeitraum und ein feineres Raster nutzt.</p>
    </>
  );
}
const REIHE = {
  temp: { titel: 'Temperatur der Erdoberfläche', einheit: 'Abweichung vom Mittel 1951 bis 1980 in °C', quelle: 'gistemp', null: true }, co2: { titel: 'Kohlendioxid am Mauna Loa', einheit: 'Jahresmittel in ppm, Achse beginnt nicht bei null', quelle: 'co2', null: false }, oni: { titel: 'Oceanic Niño Index', einheit: 'Dezember bis Februar, Abweichung in °C', quelle: 'oni', null: true },
} as const;
function Messreihe({ art }: { art: keyof typeof REIHE }) {
  const { daten, fehler } = useDaten(ladeKlimareihen), r = REIHE[art]; if (!daten) return <Lade fehler={fehler} was="Messreihen" />;
  return <><Linien titel={r.titel} einheit={r.einheit} abNull={r.null} zeige={(v) => (art === 'co2' ? eins(v) : new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, signDisplay: 'exceptZero' }).format(v).replace('-', '−'))} reihen={[{ name: r.titel, punkte: daten[art] }]} /><p className="leise">{art === 'oni' ? 'Das Jahr bezeichnet Januar und Februar. ' : ''}Quelle: <QuellenLink id={r.quelle} /></p></>;
}
function Verschiebung() {
  const { daten, fehler } = useDaten(ladeKlimaanteile); if (!daten) return <Lade fehler={fehler} was="Flächenanteile" />;
  return (
    <div className="rollbar" tabIndex={0} role="group" aria-label="Flächenanteile der Klimagruppen">
      <table className="tabelle werte"><caption>Anteil an der Landfläche in Prozent</caption><thead><tr><th scope="col">Zeitraum</th>{Object.entries(KLIMAGRUPPE).map(([k, n]) => <th scope="col" key={k}>{n} ({k})</th>)}</tr></thead>
        <tbody>{KLIMASTAENDE.filter((s) => daten[s.id]).map((s) => <tr key={s.id}><th scope="row">{s.name}{s.projektion && <small>Projektion</small>}</th>{daten[s.id].map((v, i) => <td key={i}>{eins(v)}</td>)}</tr>)}</tbody></table>
      <p className="leise">Berechnet aus den Klimakarten von <QuellenLink id="koeppen" kurz="Beck et al." /></p>
    </div>
  );
}
