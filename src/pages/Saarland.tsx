import type { Position } from 'geojson';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { SearchBox } from '../components/SearchBox';
import { saarlandthemen } from '../content';
import type { Heimatthema } from '../content/schema';
import { NBSP, ganz, meter, strecke, zahl } from '../geo/format';
import { einmal, ladeJson } from '../geo/raster';
import { sucheAus, type Heimatverzeichnis } from '../geo/suche';
import { FELDER, FELDINFO, FELDNAMEN, ladeNamen, ladeReihen, ladeSaarland, ladeWerte, mitEinheit, type Feld, type Gebiet, type Ortsteil } from '../heimat/daten';
import { Heimatkarte } from '../heimat/Heimatkarte';
import { LAGEN_VON } from '../heimat/Heimatwerk';
import { abstandZumUfer, uferVon } from '../heimat/ufer';
import { Entwicklung, Feldwahl, Gebietsblatt, Kartenlegende, Lagenwahl, einwohner, farbenVon, lesetext, type Kartenfeld } from '../heimat/Teile';
import { liesZiel } from './Deutschland';

const NUR_GEMEINDEN = FELDNAMEN.filter((f) => !FELDINFO[f].grob);
/** Ausschnitte, die ohne Suche erreichbar sein sollen */
const AUSSCHNITTE = [
  { name: 'Ganzes Saarland', gebiet: null, ort: '6.93,49.39,8.7', lagen: null }, { name: 'Landkreis St. Wendel', gebiet: '10046', ort: null, lagen: 'gewaesser,orte,strassen' }, { name: 'Bostalsee', gebiet: null, ort: '7.073,49.562,12.3', lagen: 'gewaesser,orte,nutzung,strassen,bahnen,punkte' },
  { name: 'Saarschleife', gebiet: null, ort: '6.55,49.5,12.2', lagen: 'gewaesser,orte,punkte' }, { name: 'Bergbau und Industrie', gebiet: null, ort: '6.93,49.3,9.9', lagen: 'gewaesser,nutzung,bahnen,punkte' },
];
/** Orte rund um den Bostalsee, alle in der Gemeinde Nohfelden */
export const SEEORTE = ['Bosen', 'Eckelhausen', 'Gonnesweiler', 'Neunkirchen', 'Türkismühle'];
const ladeSuche = () => einmal('saarland-suche', async () => { const v = await ladeJson<Heimatverzeichnis>('deutschland/suche.json'); return sucheAus([], [], [], [], [], [], { gebiete: v.gebiete.filter((g) => g[0].startsWith('10') && g[0].length > 2), ortsteile: v.ortsteile }); });
const ladeSee = () => einmal('bostalsee', async () => uferVon(await ladeSaarland(), 'Bostalsee'));

export default function Saarland() {
  useTitel('Saarland');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), { daten: w, fehler } = useDaten(ladeWerte), { daten: reihen, fehler: ohneReihen } = useDaten(ladeReihen), { daten: namen, fehler: ohneNamen } = useDaten(ladeNamen), { daten: see } = useDaten(ladeSee);
  const feld: Kartenfeld = (q.get('feld') ?? '') in FELDER && !FELDINFO[q.get('feld') as Feld].grob ? (q.get('feld') as Feld) : 'relief', gebiet = q.get('gebiet')?.startsWith('10') ? q.get('gebiet') : null, g = (gebiet && w?.alle.get(gebiet)) || null;
  const lagen = LAGEN_VON.saarland.filter((l) => (q.get('lagen') ?? 'gewaesser,orte').split(',').includes(l)), ziel = useMemo(() => liesZiel(q), [q]);
  const [rahmen, setRahmen] = useState<{ id: string; nr: number } | null>(() => (gebiet && !q.get('ort') ? { id: gebiet, nr: 0 } : null)), [zeichen, setZeichen] = useState<{ art: string; name: string }[]>([]);
  const setze = useCallback((neu: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  const gemeinden = useMemo(() => w?.ebenen.gemeinden.filter((x) => x.id.startsWith('10')) ?? [], [w]), kreise = useMemo(() => w?.ebenen.kreise.filter((x) => x.id.startsWith('10')) ?? [], [w]), farben = useMemo(() => farbenVon(gemeinden, feld), [gemeinden, feld]);
  const rahme = (id: string) => setRahmen((r) => ({ id, nr: (r?.nr ?? 0) + 1 })), zurKarte = () => document.getElementById('karte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' });
  const waehle = (id: string | null) => { setZeichen([]); setze({ gebiet: id, ort: null, name: null }); }, holeHeran = (id: string) => { waehle(id); rahme(id); };
  const ortZeigen = (o: Ortsteil) => { setZeichen([]); setze({ gebiet: o[3], ort: `${o[1]},${o[2]},13`, name: o[0] }); zurKarte(); };
  const zeige = (z: NonNullable<Heimatthema['zeige']>) => { setZeichen([]); setze({ feld: z.feld ?? null, lagen: z.lagen ?? null, gebiet: z.gebiet ?? null, ort: z.ort ? z.ort.join(',') : null, name: z.name ?? null }); if (!z.ort) rahme(z.gebiet ?? '10'); zurKarte(); };
  const kreisId = (g?.id.slice(0, 5).length === 5 && g.id.slice(0, 5)) || '10046', kreis = w?.alle.get(kreisId) ?? null, imKreis = gemeinden.filter((x) => x.id.startsWith(kreisId)).sort((a, b) => b.einwohner - a.einwohner), gemeinde = g?.id.length === 8 ? g : null, land = w?.alle.get('10') ?? null;
  const teile = (id: string) => namen?.ortsteile.filter((o) => o[3] === id && o[4] === 1) ?? [], seeorte = SEEORTE.flatMap((n) => namen?.ortsteile.filter((o) => o[0] === n && o[3] === '10046114').slice(0, 1) ?? []);
  return (
    <div className="seite breit">
      <div className="karten-titel" id="karte"><h1>Saarland</h1><p className="leise">Vom Dollberg bis zum Bliesgau: 52 Gemeinden mit ihren Ortsteilen, Flüssen, Wäldern und Straßen.</p></div>
      <div className="buehne gross">
        <Heimatkarte bereich="saarland" ebene="gemeinden" farben={farben} lagen={lagen.join(',')} wahl={gebiet} ziel={ziel} rahmen={rahmen} lesen={(id) => lesetext(w, id, feld)} onWahl={(id, z) => { waehle(id); setZeichen(z); }} />
        <aside className="pult" aria-label="Einstellungen der Karte" tabIndex={0}>
          <SearchBox schwebend lade={ladeSuche} name="Gemeinde oder Ortsteil suchen" beispiel="Gemeinde oder Ortsteil" leer="Im Saarland gibt es keinen Ort mit diesem Namen in den amtlichen Daten." waehle={(t) => { if (t.id) { holeHeran(t.id); return; } const p = new URLSearchParams(t.url.split('?')[1]); setZeichen([]); setze({ gebiet: p.get('gebiet'), ort: p.get('ort'), name: p.get('name') }); }} />
          <div className="reihe heimat-ziele" role="group" aria-label="Ausschnitt wählen">{AUSSCHNITTE.map((a) => <button key={a.name} type="button" className="knopf klein" onClick={() => { setZeichen([]); setze({ gebiet: a.gebiet, ort: a.ort, name: null, lagen: a.lagen, ...(a.lagen && { feld: null }) }); if (a.gebiet) rahme(a.gebiet); }}>{a.name}</button>)}</div>
          <Feldwahl feld={feld} felder={NUR_GEMEINDEN} setze={(f) => setze({ feld: f === 'relief' ? null : f })} />
          {!w ? <Lade fehler={fehler} was="Kennwerte" /> : g && <Gebietsblatt w={w} g={g} feld={feld} zeichen={zeichen} waehle={holeHeran} rahme={rahme} />}
          <Kartenlegende bereich="saarland" feld={feld} lagen={lagen} />
          <Lagenwahl bereich="saarland" lagen={lagen} setze={(l) => setze({ lagen: l })} />
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>{feld !== 'relief' && <>{FELDINFO[feld].name}: <QuellenLink id={FELDINFO[feld].quelle} />. {FELDINFO[feld].hinweis} </>}Grenzen, Namen, Gewässer, Straßen und Nutzung: <QuellenLink id="bkg-dlm250" kurz="© BKG 2026, dl-de/by-2-0" />, vereinfacht. Höhen: <QuellenLink id="copernicus-dem" kurz="Copernicus" />, Baumkronen und Dächer zählen mit. <b>Wanderwege fehlen</b>, weil die amtlichen Daten in diesem Maßstab für das Saarland keine enthalten.</span></p>
      </div>

      <section className="abschnitt" aria-labelledby="kreis-titel"><h2 id="kreis-titel">Kreise, Gemeinden und Ortsteile</h2>
        {!w || !kreis ? <Lade fehler={fehler} was="Kennwerte" /> : <>
          <div className="regler heimat-kreis"><label htmlFor="kreis">Kreis</label><select id="kreis" value={kreisId} onChange={(e) => holeHeran(e.target.value)}>{kreise.map((k) => <option key={k.id} value={k.id}>{k.langname}</option>)}</select></div>
          <Kreissatz kreis={kreis} land={land!} n={imKreis.length} />
          <div className="tabellen-rahmen" tabIndex={0} role="group" aria-label={`Gemeinden: ${kreis.langname}`}><table className="tabelle werte heimat-werte"><caption>{kreis.langname}: Städte und Gemeinden</caption><thead><tr><th scope="col">Gemeinde</th><th scope="col">Einwohner</th><th scope="col">Je km²</th><th scope="col">67 und älter</th><th scope="col">Wald</th><th scope="col">Mittlere Höhe</th><th scope="col">Ortsteile</th></tr></thead>
            <tbody>{imKreis.map((x) => <tr key={x.id}><th scope="row"><button type="button" className="textknopf" aria-pressed={x.id === g?.id} onClick={() => holeHeran(x.id)}>{x.name}</button><small>{x.art}</small></th><td>{einwohner(x)}</td><td>{ganz(x.werte.dichte!)}</td><td>{FELDINFO.alt.zeige(x.werte.alt!)}{NBSP}%</td><td>{ganz(x.werte.wald!)}{NBSP}%</td><td>{meter(x.werte.hoehe!)}</td><td>{namen ? teile(x.id).length || '–' : '…'}</td></tr>)}</tbody></table></div>
          {gemeinde && <><h3>Ortsteile: {gemeinde.name}</h3>{!namen ? <Lade fehler={ohneNamen} was="Ortsnamen" /> : teile(gemeinde.id).length ? <ul className="heimat-orte">{teile(gemeinde.id).sort((a, b) => a[0].localeCompare(b[0], 'de')).map((o) => <li key={o[0]}><button type="button" className="textknopf" onClick={() => ortZeigen(o)}>{o[0]}</button>{o[5] !== null && <span className="leise">{meter(o[5])}</span>}</li>)}</ul> : <p className="leise">In den amtlichen Daten sind für {gemeinde.name} keine Ortsteile verzeichnet.</p>}</>}
          <p className="leise breit-text">{gemeinde ? 'Die Zahlen geben die Höhe über dem Meeresspiegel an.' : 'Wähle eine Gemeinde, um ihre Ortsteile zu sehen.'} Einwohnerzahlen einzelner Ortsteile stehen in keiner der hier genutzten Quellen. Quellen: <QuellenLink id="bkg-gn250" kurz="BKG, Geographische Namen" />, <QuellenLink id="bkg-vg250" kurz="BKG, Verwaltungsgebiete" />, <QuellenLink id="zensus2022" kurz="Zensus 2022" />.</p>
        </>}
      </section>

      <section className="abschnitt" aria-labelledby="see-titel"><h2 id="see-titel">Der Bostalsee und seine Dörfer</h2>
        <p className="vorspann">Der See entstand ab 1973 hinter einem Damm im Tal des Bosbachs. {see && <>In den amtlichen Geodaten ist er {ganz(see.ha)}{NBSP}Hektar groß, so viel wie {ganz(see.ha / 0.714)} Fußballfelder.</>}</p>
        {!namen || !see ? <Lade fehler={ohneNamen} was="Ortsnamen" /> : <table className="tabelle werte heimat-werte"><caption>Orte am See, alle in der Gemeinde Nohfelden</caption><thead><tr><th scope="col">Ort</th><th scope="col">Höhe</th><th scope="col">Luftlinie zum Ufer</th></tr></thead><tbody>{seeorte.map((o) => <tr key={o[0]}><th scope="row"><button type="button" className="textknopf" onClick={() => ortZeigen(o)}>{o[0] === 'Neunkirchen' ? 'Neunkirchen/Nahe' : o[0]}</button></th><td>{o[5] === null ? '–' : meter(o[5])}</td><td>{strecke(Math.round(abstandZumUfer([o[1], o[2]] as Position, see.ringe) / 100) * 100)}</td></tr>)}</tbody></table>}
        <p className="leise breit-text">Gemessen vom Namenspunkt in der Ortsmitte, auf 100{NBSP}m gerundet. Wer am Ortsrand wohnt, hat es näher.</p>
        <div className="reihe"><button type="button" className="knopf" onClick={() => { const a = AUSSCHNITTE[2]; setze({ gebiet: null, ort: a.ort, name: null, lagen: a.lagen, feld: null }); zurKarte(); }}>See auf der Karte zeigen</button><Link className="knopf" to="/wasser?ort=7.09,49.56,Bostalsee&nah=1">Wohin sein Wasser fließt</Link><Link className="knopf" to="/leben?ort=7.09,49.56,Bostalsee&nur=1">Was hier ohne Menschen wüchse</Link></div>
      </section>

      <section className="abschnitt" aria-labelledby="zeit-titel"><h2 id="zeit-titel">Bevölkerung und Arbeit im Wandel</h2>
        <p className="vorspann">{kreis ? `Gezeigt ist: ${kreis.langname}. ` : ''}Einen anderen Kreis wählst du oben oder auf der Karte.</p>
        {!w || !reihen || !kreis || !land ? <Lade fehler={fehler || ohneReihen} was="Zeitreihen" /> : <Entwicklung w={w} reihen={reihen} gebiete={[land, kreis]} />}
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Das Saarland verstehen" />
        <Koerper teile={saarlandthemen.map((t) => ({ id: t.id, titel: t.titel, abschnitt: t.abschnitt, inhalt: <Themenseite thema={t}>{(t.zeige || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}</Themenseite> }))} />
      </section>
    </div>
  );
}

/** Ordnet den Kreis mit wenigen Zahlen ins Land ein. */
function Kreissatz({ kreis, land, n }: { kreis: Gebiet; land: Gebiet; n: number }) {
  const v = kreis.werte, l = land.werte;
  return <p className="breit-text">{kreis.langname}: {ganz(kreis.einwohner)} Menschen in {n} Städten und Gemeinden auf {zahl(kreis.km2)}{NBSP}km². Das sind {ganz(v.dichte!)} je km², im ganzen Land {ganz(l.dichte!)}. Im Mittel liegt die Fläche {meter(v.hoehe!)} hoch, es fallen {mitEinheit('regen', v.regen!)}, und {ganz(v.wald!)}{NBSP}% sind Wald.</p>;
}
