import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { useNutzer, wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { Linien, type Laengsachse } from '../components/Linien';
import { SearchBox } from '../components/SearchBox';
import { arten, lebensraeume, lebensthemen } from '../content';
import { legendenfarbe } from '../karte/Weltbild';
import type { Lebensfeld, Lebensthema, Tierart } from '../content/schema';
import { NBSP, ganz, grob, gross, zahl } from '../geo/format';
import { koordinaten, type Punkt } from '../geo/geodaesie';
import { alsText, liesMarke, type Marke } from '../karte/marke';
import { OHNE, ladeMonat, zelle } from '../klima/daten';
import { klassenText } from '../klima/farben';
import { NUTZUNGEN, REICHE, SCHUTZSTUFEN, anteilBei, ladeFunde, ladeLeben, ladeNutzung, regionBei, trenneFunde, type Leben as Daten } from '../leben/daten';
import { Klimaraum } from '../leben/Klimaraum';
import { FREMD, HEIMAT, LEBENSFELD, Lebenskarte, RIFF, biomfarbe, istNutzung } from '../leben/Lebenskarte';

const STANDARD = '7.09,49.56,Bostalsee', HEUTE = 2024;
const JAHRE: Laengsachse = { kopf: 'Jahr', achse: String, wert: String, luecke: Infinity };
const raum = new Map(lebensraeume.map((l) => [l.nr, l])), prozent = (v: number | null) => (v === null ? 'kein Wert' : v > 0 && v < 1 ? `unter 1${NBSP}%` : `${ganz(v)}${NBSP}%`);
const HINWEIS = {
  biom: <>Lebensräume: <QuellenLink id="oekoregionen" kurz="Ecoregions 2017" />. Die Karte zeigt, was <b>ohne Eingriffe des Menschen</b> zu erwarten wäre. Wo sie Wald zeigt, können heute Felder und Städte liegen. Grenzen sind in Wirklichkeit fließende Übergänge.</>,
  reich: <>Reiche: <QuellenLink id="oekoregionen" kurz="Ecoregions 2017" />. Sie fassen Gebiete mit gemeinsamer Entwicklungsgeschichte zusammen. Andere Einteilungen ziehen die Grenzen etwas anders, vor allem in China, Arabien und Mexiko.</>,
  baum: <>Baumarten: <QuellenLink id="baumarten" kurz="EcoregionsTreeFinder" />, gezählt je Ökoregion aus belegten Funden. Große Regionen haben schon wegen ihrer Fläche mehr Arten, schlecht erforschte sind unterschätzt.</>,
  schutz: <>Einstufung der Ökoregionen: <QuellenLink id="oekoregionen" kurz="Ecoregions 2017" />, <b>Stand 2017</b>. Maßstab ist der Vorschlag von Fachleuten, die Hälfte jeder Region natürlich zu erhalten. Die Farbe gilt für die ganze Region, nicht für einzelne Orte.</>,
};
const ladeJahresklima = () => Promise.all([ladeMonat('t', 0), ladeMonat('p', 0)]);

export default function Leben() {
  useTitel('Lebensräume');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), feld = ((q.get('feld') ?? '') in LEBENSFELD ? q.get('feld') : 'biom') as Lebensfeld, ortText = q.get('ort') ?? STANDARD, marke = useMemo(() => liesMarke(ortText), [ortText]);
  const art = arten.find((a) => a.id === q.get('art')) ?? null, riffe = q.get('riffe') === '1', allein = q.get('nur') === '1', { daten, fehler } = useDaten(ladeLeben), jahre = daten?.t.jahre ?? [HEUTE], jahr = jahre.includes(Number(q.get('jahr'))) ? Number(q.get('jahr')) : HEUTE, stelle = jahre.indexOf(jahr);
  const [zeiger, setZeiger] = useState<Punkt | null>(null), [wert, setWert] = useState(''), [meldung, setMeldung] = useState(''), [spielt, setSpielt] = useState(false);
  const region = daten && marke ? regionBei(daten, marke.ort) : -1, biom = daten && region >= 0 ? daten.t.biom[region] : null, info = LEBENSFELD[feld], zeit = istNutzung(feld);
  const setze = useCallback((neu: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  // Das nächste Bild wird vorab geladen, damit die Reihe nicht stockt. Am letzten Jahr hält sie an.
  useEffect(() => { if (!spielt || !daten) return; const n = daten.t.jahre[stelle + 1]; if (!zeit || n === undefined) { setSpielt(false); return; } let an = true, uhr = 0; ladeNutzung(n).then(() => { if (an) uhr = window.setTimeout(() => setze({ jahr: String(n) }), 1100); }, () => { if (an) setSpielt(false); }); return () => { an = false; clearTimeout(uhr); }; }, [spielt, daten, stelle, zeit, setze]);
  useEffect(() => {
    if (!zeiger || !daten) { setWert(''); return; } const g = regionBei(daten, zeiger), { t } = daten; if (g < 0) { setWert(`${koordinaten(zeiger)}: Meer oder See`); return; } const name = raum.get(t.biom[g])!.name; let an = true;
    if (istNutzung(feld)) void ladeNutzung(jahr).then((n) => { if (an) setWert(`${name}, ${info.name} ${jahr}: ${prozent(anteilBei(n[feld], zeiger))}`); }, () => {});
    else setWert(feld === 'reich' ? `${name}, ${t.reich[g] < 0 ? 'keinem Reich zugeordnet' : REICHE[t.reich[g]].name}` : feld === 'baum' ? `${name}: ${t.baum[g] === null ? 'keine Angabe' : `${ganz(t.baum[g])} Baumarten`}` : feld === 'schutz' ? `${name}${t.schutz[g] ? `: ${SCHUTZSTUFEN[t.schutz[g] - 1].name}` : ''}` : name);
    return () => { an = false; };
  }, [zeiger, daten, feld, jahr, info]);
  const waehle = (o: Punkt, name = '') => { if (!daten) return; if (regionBei(daten, o) < 0) { setMeldung('Dort ist Wasser. Wähle eine Stelle an Land.'); return; } setMeldung(''); setze({ ort: alsText(o, name) }); };
  const zurKarte = () => document.getElementById('lebenskarte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' });
  const zeigeRaum = (nr: number) => { const o = raum.get(nr)!.ort; setMeldung(''); setze({ ort: alsText([o[0], o[1]], o[2]), nur: '1', art: null }); };
  const zeige = (z: NonNullable<Lebensthema['zeige']>) => { setSpielt(false); setMeldung(''); setze({ feld: z.feld, jahr: z.jahr ? String(z.jahr) : null, art: z.art ?? null, riffe: z.riffe ? '1' : null, nur: null, ...(z.ort && { ort: alsText([z.ort[0], z.ort[1]], z.ort[2]) }) }); zurKarte(); };
  return (
    <div className="seite breit">
      <div className="karten-titel" id="lebenskarte"><h1>Lebensräume</h1><p className="leise">Klicke auf eine Stelle an Land. Du siehst, was dort von Natur aus wächst und warum gerade dort.</p></div>
      <div className="buehne klima">
        <div className="klima-bild">
          <Lebenskarte feld={feld} jahr={jahr} nur={allein ? biom : null} art={art} riffe={riffe} marken={marke ? [marke] : []} onWahl={waehle} onZeiger={setZeiger} />
          {zeit && <div className="klima-zeit">
            <button type="button" className="knopf klein" aria-pressed={spielt} onClick={() => { if (!spielt && stelle === jahre.length - 1) setze({ jahr: String(jahre[0]) }); setSpielt(!spielt); }}>{spielt ? 'Anhalten' : 'Zeit abspielen'}</button>
            <div className="regler"><label htmlFor="jahr">Jahr <output>{jahr}</output></label><input id="jahr" type="range" min={0} max={jahre.length - 1} value={stelle} aria-valuetext={String(jahr)} onChange={(e) => { setSpielt(false); setze({ jahr: String(jahre[Number(e.target.value)]) }); }} /></div>
            <button type="button" className="knopf klein" disabled={jahr === HEUTE} onClick={() => { setSpielt(false); setze({ jahr: null }); }}>Heute</button>
          </div>}
          <div className="reihe wasser-knoepfe">
            <button type="button" className="knopf klein" aria-pressed={allein} disabled={biom === null} onClick={() => setze({ nur: allein ? null : '1' })}>{biom === null ? 'Lebensraum hervorheben' : `Nur ${raum.get(biom)!.name}`}</button>
            {art && <button type="button" className="knopf klein" onClick={() => setze({ art: null })}>Funde ausblenden: {art.name}</button>}
            <span className="klima-meldung" role="status">{meldung}</span>
          </div>
        </div>
        <aside className="pult" aria-label="Einstellungen der Karte" tabIndex={0}>
          <div className="regler"><label htmlFor="feld">Karte zeigt</label><select id="feld" value={feld} onChange={(e) => { setSpielt(false); setze({ feld: e.target.value }); }}>{Object.entries(LEBENSFELD).map(([k, f]) => <option key={k} value={k}>{f.name}</option>)}</select></div>
          <output className="klima-wert">{wert || 'Zeiger auf das Land halten oder tippen, um Werte zu lesen'}</output>
          <label className="schalter"><input type="checkbox" checked={riffe} onChange={() => setze({ riffe: riffe ? null : '1' })} />Korallenriffe</label>
          {(art || riffe) && <div className="legende-block"><strong>{art ? `Funde: ${art.name}` : 'Zusätzlich'}</strong><ul>{art && <li><i className="punkt" style={{ background: HEIMAT }} aria-hidden="true" />heimisch</li>}{art?.fremd && <li><i className="raute" style={{ background: FREMD }} aria-hidden="true" />vom Menschen gebracht</li>}{riffe && <li><i style={{ background: RIFF }} aria-hidden="true" />größere Korallenriffe</li>}</ul></div>}
          <Legende feld={feld} blass={art !== null} />
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>{zeit ? <>Landnutzung: <QuellenLink id="luh3" kurz="LUH3" />, ein <b>Rechenmodell</b> auf Zellen von 0,25 Grad. Vor 1961 ist es eine Rekonstruktion, je älter, desto unsicherer.</> : HINWEIS[feld as Exclude<Lebensfeld, 'acker' | 'weide'>]}{riffe && <> Riffe: <QuellenLink id="natural-earth" kurz="Natural Earth" />.</>}</span></p>
      </div>

      <section className="abschnitt" aria-labelledby="ort-titel">
        <h2 id="ort-titel">{biom === null ? 'Der Lebensraum am Ort' : `${marke!.name}: ${raum.get(biom)!.name}`}</h2>
        <div className="klima-wahl">
          <SearchBox schwebend name="Ort suchen" waehle={(t) => waehle(t.punkt!, t.art === 'Koordinaten' ? '' : t.titel)} />
          <div className="regler"><label htmlFor="raum">Beispielort für</label><select id="raum" value="" onChange={(e) => zeigeRaum(Number(e.target.value))}><option value="">Lebensraum wählen</option>{lebensraeume.map((l) => <option key={l.nr} value={l.nr}>{l.name}</option>)}</select></div>
        </div>
        {!daten ? <Lade fehler={fehler} was="Lebensräume" /> : marke && region >= 0 ? <Profil key={ortText} l={daten} region={region} marke={marke} /> : <p>An dieser Stelle gibt es keine Angabe. Klicke auf eine Stelle an Land.</p>}
      </section>

      <section className="abschnitt" aria-labelledby="arten"><h2 id="arten">Wo Arten leben</h2><p className="vorspann">Jede Art braucht ihren Lebensraum, manche kamen durch Menschen in andere Erdteile. Wähle eine Art, die Karte zeigt gemeldete Funde.</p><Arten daten={daten} art={art} onWahl={(id) => { setze({ art: id, nur: null }); }} zurKarte={zurKarte} /></section>

      <section className="abschnitt" aria-labelledby="vergleich-titel">
        <h2 id="vergleich-titel">Alle Lebensräume im Vergleich</h2>
        {daten ? <Vergleich l={daten} zeige={(nr) => { zeigeRaum(nr); zurKarte(); }} /> : <Lade fehler={fehler} was="Lebensräume" />}
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Lebensräume verstehen" />
        <Koerper teile={lebensthemen.map((t) => ({ id: t.id, titel: t.titel, abschnitt: t.abschnitt, inhalt: <Themenseite thema={t}>{t.zusatz && daten && <Landnutzung l={daten} />}{(t.zeige || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}</Themenseite> }))} />
      </section>
    </div>
  );
}

function Legende({ feld, blass }: { feld: Lebensfeld; blass: boolean }) {
  const info = LEBENSFELD[feld], zeilen = feld === 'biom' ? lebensraeume.map((l) => [l.farbe, l.name]) : feld === 'reich' ? REICHE.map((r) => [r.farbe, r.name]) : feld === 'schutz' ? [...SCHUTZSTUFEN.map((s) => [s.farbe, s.name]), [biomfarbe(0), 'Fels und Eis']] : info.klassen.map((k, i) => [k.farbe, klassenText(info.klassen, i, ganz)]);
  return <div className="legende-block"><strong>{info.name}{info.einheit && ` in ${info.einheit}`}</strong><ul>{zeilen.map(([f, n]) => <li key={n}><i style={{ background: legendenfarbe(f, blass && 0.5) }} aria-hidden="true" />{n}</li>)}</ul></div>;
}

function Profil({ l, region, marke }: { l: Daten; region: number; marke: Marke }) {
  const { t } = l, { stufe } = useNutzer(), b = raum.get(t.biom[region])!, w = t.biome[b.nr], { daten: klima } = useDaten(ladeJahresklima), { daten: nutzung } = useDaten(useCallback(() => ladeNutzung(HEUTE), []));
  const i = zelle(...marke.ort), tJahr = klima?.[0].werte[i], pJahr = klima?.[1].werte[i], start = tJahr === undefined || pJahr === undefined || tJahr === OHNE || pJahr === OHNE ? null : { t: tJahr / 10, p: pJahr }, heute = nutzung && NUTZUNGEN.map((n) => anteilBei(nutzung[n], marke.ort)), reich = REICHE[t.reich[region]];
  return (
    <div className="lebensprofil">
      <div className="lebenstext">
        <div className="lesetext"><p>{stufe === 'einfach' ? b.einfach : b.text}</p></div>
        <dl className="fakten eng"><dt>Pflanzen</dt><dd>{b.pflanzen}</dd><dt>Tiere</dt><dd>{b.tiere}</dd><dt>Bedrohung</dt><dd>{b.gefahr}</dd></dl>
        <h3>An diesem Ort</h3>
        <dl className="fakten eng">
          <dt>Ökoregion</dt><dd><span lang="en">{t.name[region]}</span>, {grob(t.flaeche[region])}{NBSP}km²</dd>
          {reich && <><dt>Reich</dt><dd>{reich.name} ({reich.satz})</dd></>}
          <dt>Heimische Baumarten</dt><dd>{t.baum[region] === null ? 'keine Angabe für diese Ökoregion' : `${ganz(t.baum[region])} in der ganzen Ökoregion`}</dd>
          {!!t.schutz[region] && <><dt>Natur in der Region</dt><dd>{SCHUTZSTUFEN[t.schutz[region] - 1].name}, Stand 2017</dd></>}
          <dt>Nutzung heute</dt><dd>{heute ? (heute[0] === null ? 'kein Wert' : `Acker ${prozent(heute[0])} und Weide ${prozent(heute[1])} der Umgebung`) : 'wird geladen …'}</dd>
        </dl>
        <ul className="quellen klein">{b.quellen.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.titel}</a></li>)}</ul>
      </div>
      {start ? <Klimaraum t={t} biom={b.nr} start={start} ortsname={marke.name} /> : <p className="leise">{klima ? 'Für diesen Ort gibt es keine Klimawerte. Die Klimakarte endet bei 84° Nord.' : 'Klimawerte werden geladen …'}</p>}
      <p className="leise breit-text">{b.name} würde rund {gross(Number(w.flaeche.toPrecision(3)))}{NBSP}km² bedecken, in {w.regionen === 1 ? 'einer Ökoregion' : `${w.regionen} Ökoregionen`}. Klimawerte: <QuellenLink id="chelsa" kurz="CHELSA" />, Mittel 1981 bis 2010.</p>
    </div>
  );
}

function Arten({ daten, art, onWahl, zurKarte }: { daten: Daten | null; art: Tierart | null; onWahl: (id: string | null) => void; zurKarte: () => void }) {
  const { daten: funde, fehler } = useDaten(art ? ladeFunde : null);
  const befund = useMemo(() => {
    if (!art || !funde || !daten) return null; const f = trenneFunde(art, funde[art.latein] ?? []), zahlen = new Map<number, number>(); let land = 0;
    for (const p of f.heimat) { const g = regionBei(daten, [p[0], p[1]]); if (g >= 0) { land++; zahlen.set(daten.t.biom[g], (zahlen.get(daten.t.biom[g]) ?? 0) + 1); } }
    return { ...f, land, biome: [...zahlen].sort((a, b) => b[1] - a[1]).slice(0, 3) };
  }, [art, funde, daten]);
  return (
    <div className="artenwahl">
      <div className="reihe" role="group" aria-label="Art wählen">{arten.map((a) => <button key={a.id} type="button" className="knopf klein" aria-pressed={art?.id === a.id} onClick={() => onWahl(art?.id === a.id ? null : a.id)}>{a.name}</button>)}</div>
      {art && <div className="block" aria-live="polite"><h3>{art.name} <i lang="la">{art.latein}</i></h3><div className="lesetext"><p>{art.text}</p></div>
        {befund ? <dl className="fakten eng"><dt>Funde auf der Karte</dt><dd>{ganz(befund.heimat.length)} Rasterfelder im natürlichen Gebiet{art.fremd && `, ${ganz(befund.fremd.length)} dort, wohin Menschen die Art brachten`}</dd>{befund.land >= 10 && <><dt>Häufige Lebensräume</dt><dd>{befund.biome.map(([b, n]) => `${raum.get(b)!.name} ${prozent((n / befund.land) * 100)}`).join(', ')} der Rasterfelder an Land</dd></>}</dl> : <Lade fehler={fehler} was="Funde" />}
        <div className="reihe"><button type="button" className="knopf klein" onClick={zurKarte}>Zur Karte</button></div>
        <ul className="quellen klein">{art.quellen.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.titel}</a></li>)}</ul></div>}
      <p className="leise breit-text">Funde: <QuellenLink id="gbif" kurz="GBIF" />, nur gemeinfreie Datensätze, abgerufen im Dezember 2026. Ein Rasterfeld ist rund 0,35 Grad breit, das sind höchstens 39 Kilometer. Leere Flächen heißen nicht, dass die Art dort fehlt. Die Trennung in heimisch und eingeführt folgt groben Rahmen um die Verbreitungsgebiete.</p>
    </div>
  );
}

function Vergleich({ l, zeige }: { l: Daten; zeige: (nr: number) => void }) {
  const { t } = l, i1700 = t.jahre.indexOf(1700), nach = [...lebensraeume].sort((a, b) => t.biome[b.nr].flaeche - t.biome[a.nr].flaeche);
  return (
    <><div className="rollbar" tabIndex={0} role="group" aria-label="Alle Lebensräume im Vergleich"><table className="tabelle werte raeume"><thead><tr><th scope="col">Lebensraum</th><th scope="col">Fläche in Mio. km²</th><th scope="col">Temperatur</th><th scope="col">Niederschlag</th><th scope="col">Baumarten</th><th scope="col">Acker, Kulturweide und Stadt 1700</th><th scope="col">{HEUTE}</th><th scope="col">Lage</th></tr></thead>
      <tbody>{nach.map((b) => { const w = t.biome[b.nr]; return <tr key={b.nr}><th scope="row"><i className="farbfeld" style={{ background: b.farbe }} aria-hidden="true" /> {b.name}</th><td>{zahl(w.flaeche / 1e6)}</td><td>{ganz(w.t[1])}{NBSP}°C<small>{ganz(w.t[0])} bis {ganz(w.t[2])}</small></td><td>{ganz(w.p[1])}{NBSP}mm<small>{ganz(w.p[0])} bis {ganz(w.p[2])}</small></td><td>{w.baum === null ? 'keine Angabe' : ganz(w.baum)}</td><td>{prozent(w.genutzt[i1700])}</td><td>{prozent(w.genutzt.at(-1) ?? null)}</td><td><button type="button" className="knopf klein" aria-label={`${b.name} auf der Karte zeigen`} onClick={() => zeige(b.nr)}>Zeigen</button></td></tr>; })}</tbody></table></div>
      <p className="leise breit-text">Temperatur und Niederschlag: Mittelwert der Fläche nach Rang, darunter die Spanne ohne das kühlste und wärmste, trockenste und nasseste Zehntel. Baumarten: heimische Arten in einer mittleren Ökoregion. Natürliche Weiden wie Savannen sind in den Nutzungsanteilen nicht enthalten. Quellen: <QuellenLink id="oekoregionen" kurz="Ecoregions 2017" />, <QuellenLink id="chelsa" kurz="CHELSA" />, <QuellenLink id="baumarten" kurz="EcoregionsTreeFinder" />, <QuellenLink id="luh3" kurz="LUH3" />.</p></>
  );
}

const REIHEN = { weide: 'Weide', acker: 'Acker' } as const;
function Landnutzung({ l }: { l: Daten }) {
  const { jahre, welt } = l.t;
  return <><Linien titel="Acker und Weide der Erde seit dem Jahr 850" einheit="Millionen km²" laengs={JAHRE} zeige={(v) => `${zahl(v)} Mio. km²`} reihen={(Object.keys(REIHEN) as (keyof typeof REIHEN)[]).map((k) => ({ name: REIHEN[k], punkte: jahre.map((j, i): [number, number] => [j, welt[k][i]]) }))} /><p className="leise">Rechenmodell <QuellenLink id="luh3" kurz="LUH3" />. Bis 1960 ist die Reihe rekonstruiert.</p></>;
}
