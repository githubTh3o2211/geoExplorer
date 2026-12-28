import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { Linien, type Laengsachse } from '../components/Linien';
import { bevoelkerungsthemen } from '../content';
import { ladeLaender, type Land } from '../content/laender';
import type { Bevoelkerungsthema } from '../content/schema';
import { NBSP, ganz, grob, gross, zahl } from '../geo/format';
import { koordinaten, type Punkt } from '../geo/geodaesie';
import { ladeStaatSuche, ladeStaatSucheFein } from '../geo/staaten';
import { klassenText } from '../klima/farben';
import { eins } from '../klima/Klimadiagramm';
import { BIS, DICHTEJAHRE, HEUTE, LETZTE, VON, altersanteile, balken, dichteBei, istProjektion, ladeDichte, ladeKartendaten, ladeLand, ladeLandwerte, ladeRasterjahre, ladeStaedte, naechstes, type Landwerte, type Stadt } from '../mensch/daten';
import { legendenfarbe } from '../karte/Weltbild';
import { HER, HIN, MENSCHENFELDER, Menschenkarte, STADT, type Menschenfeld, type Wege } from '../mensch/Menschenkarte';
import { Pyramide } from '../mensch/Pyramide';

const FUENF = Array.from({ length: 31 }, (_, i) => VON + i * 5), ALLE = Array.from({ length: BIS - VON + 1 }, (_, i) => VON + i), JAHRE: Laengsachse = { kopf: 'Jahr', achse: String, wert: (j) => `${j}${istProjektion(j) ? ', Projektion' : ''}`, luecke: Infinity };
const jahrVon = (s: string | null, vorgabe: number) => { const j = Number(s); return Number.isInteger(j) && j >= VON && j <= BIS ? j : vorgabe; }, mensch = (tausend: number) => gross(tausend * 1000);
const dichteText = (d: number | null) => (d === null ? 'Meer' : d < 0.05 ? 'unbewohnt' : `rund ${d < 1 ? eins(d) : ganz(Number(d.toPrecision(2)))} Einwohner je km²`);

export default function Menschen() {
  useTitel('Bevölkerung');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), feld = ((q.get('feld') ?? '') in MENSCHENFELDER ? q.get('feld') : 'dichte') as Menschenfeld, jahre = feld === 'dichte' ? DICHTEJAHRE : FUENF, jahr = naechstes(jahre, jahrVon(q.get('jahr'), HEUTE)), stelle = jahre.indexOf(jahr);
  const nah = q.get('nah') === '1', staedte = q.get('staedte') === '1', wege = (['her', 'hin'].includes(q.get('wege') ?? '') ? q.get('wege') : null) as Wege, { daten, fehler } = useDaten(ladeLaender);
  const land = daten?.laender.find((l) => l.id === (q.get('land') ?? 'DEU')) ?? null, mit = daten?.laender.find((l) => l.id === (q.get('mit') ?? 'NGA')) ?? null, [zeiger, setZeiger] = useState<Punkt | null>(null), [wert, setWert] = useState(''), [meldung, setMeldung] = useState(''), [spielt, setSpielt] = useState(false);
  const setze = useCallback((neu: Record<string, string | null>) => { setMeldung(''); setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }); }, [setQ]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  useEffect(() => { if (!spielt) return; const n = jahre[stelle + 1]; if (n === undefined) { setSpielt(false); return; } let an = true, uhr = 0; (feld === 'dichte' ? ladeDichte(n) : ladeKartendaten()).then(() => { if (an) uhr = window.setTimeout(() => setze({ jahr: String(n) }), feld === 'dichte' ? 1400 : 600); }, () => { if (an) setSpielt(false); }); return () => { an = false; clearTimeout(uhr); }; }, [spielt, jahre, stelle, feld, setze]);
  useEffect(() => {
    if (!zeiger || !daten) { setWert(''); return; } let an = true;
    void (async () => { const id = (await (nah ? ladeStaatSucheFein : ladeStaatSuche)())(zeiger), name = daten.laender.find((l) => l.id === id)?.name, v = feld === 'dichte' ? dichteBei(await ladeDichte(jahr), zeiger) : id ? ((await ladeKartendaten())[feld][id]?.[FUENF.indexOf(jahr)] ?? null) : null;
      if (an) setWert(feld === 'dichte' ? `${name ?? koordinaten(zeiger)}: ${dichteText(v)}` : name ? `${name}: ${v === null ? 'kein Wert' : `${zahl(v)} ${MENSCHENFELDER[feld].einheit}`}` : `${koordinaten(zeiger)}: Meer`); })().catch(() => {});
    return () => { an = false; };
  }, [zeiger, daten, feld, jahr, nah]);
  const waehle = (o: Punkt) => { void (nah ? ladeStaatSucheFein : ladeStaatSuche)().then((s) => { const id = s(o); if (!id || !daten?.laender.some((l) => l.id === id)) { setMeldung('Dort liegt kein Land. Klicke auf eine Landfläche.'); return; } setze({ land: id }); }, () => setMeldung('Die Ländergrenzen ließen sich nicht laden.')); };
  const zurKarte = () => document.getElementById('menschenkarte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' });
  const zeige = (z: NonNullable<Bevoelkerungsthema['zeige']>) => { setSpielt(false); setze({ feld: z.feld, jahr: z.jahr ? String(z.jahr) : null, staedte: z.staedte ? '1' : null, wege: z.wege ?? null, nah: z.nah ? '1' : null, ...(z.land && { land: z.land }), ...(z.mit && { mit: z.mit }) }); zurKarte(); };
  const info = MENSCHENFELDER[feld], ohneStaedte = staedte && (jahr < 1975 || jahr > 2050), nach = useMemo(() => [...(daten?.laender ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de')), [daten]);
  return (
    <div className="seite breit">
      <div className="karten-titel" id="menschenkarte"><h1>Bevölkerung</h1><p className="leise">Wo leben Menschen, wie alt sind sie, wohin ziehen sie? Klicke auf ein Land.</p></div>
      <div className="buehne klima">
        <div className="klima-bild">
          <Menschenkarte feld={feld} jahr={jahr} land={land} nah={nah} staedte={staedte && !ohneStaedte} wege={wege} onWahl={waehle} onZeiger={setZeiger} />
          <div className="klima-zeit">
            <button type="button" className="knopf klein" aria-pressed={spielt} onClick={() => { if (!spielt && stelle === jahre.length - 1) setze({ jahr: String(jahre[0]) }); setSpielt(!spielt); }}>{spielt ? 'Anhalten' : 'Zeit abspielen'}</button>
            <div className="regler"><label htmlFor="jahr">Jahr <output>{jahr}{istProjektion(jahr) && ' (Projektion)'}</output></label><input id="jahr" type="range" min={0} max={jahre.length - 1} value={stelle} aria-valuetext={String(jahr)} onChange={(e) => { setSpielt(false); setze({ jahr: String(jahre[Number(e.target.value)]) }); }} /></div>
            <button type="button" className="knopf klein" disabled={jahr === HEUTE} onClick={() => { setSpielt(false); setze({ jahr: null }); }}>{HEUTE}</button>
          </div>
          <div className="reihe wasser-knoepfe"><button type="button" className="knopf klein" aria-pressed={nah} disabled={!land} onClick={() => setze({ nah: nah ? null : '1' })}>{nah ? 'Ganze Welt zeigen' : `${land?.name ?? 'Land'} heranholen`}</button><span className="klima-meldung" role="status">{meldung || (ohneStaedte ? 'Städte gibt es nur für 1975 bis 2050.' : '')}</span></div>
        </div>
        <aside className="pult" aria-label="Einstellungen der Karte" tabIndex={0}>
          <div className="regler"><label htmlFor="feld">Karte zeigt</label><select id="feld" value={feld} onChange={(e) => { setSpielt(false); setze({ feld: e.target.value }); }}>{Object.entries(MENSCHENFELDER).map(([k, f]) => <option key={k} value={k}>{f.name}</option>)}</select></div>
          <output className="klima-wert">{wert || 'Zeiger auf die Karte halten oder tippen, um Werte zu lesen'}</output>
          <label className="schalter"><input type="checkbox" checked={staedte} onChange={() => setze({ staedte: staedte ? null : '1' })} />Städte ab {nah ? '750.000 Einwohnern' : '1 Million Einwohnern'}</label>
          <div className="regler"><label htmlFor="wege">Wanderung</label><select id="wege" value={wege ?? ''} onChange={(e) => setze({ wege: e.target.value || null })}><option value="">nicht zeigen</option><option value="her">Woher Menschen kamen</option><option value="hin">Wohin Menschen gingen</option></select></div>
          <div className="legende-block"><strong>{info.legende}</strong><ul>{info.klassen.map((k, i) => <li key={k.farbe}><i style={{ background: legendenfarbe(k.farbe, wege !== null && 0.5) }} aria-hidden="true" />{klassenText(info.klassen, i, zahl)}</li>)}{staedte && <li><i className="punkt" style={{ background: STADT }} aria-hidden="true" />Stadt, Fläche nach Einwohnern</li>}{wege && <li><i style={{ background: wege === 'her' ? HER : HIN }} aria-hidden="true" />{wege === 'her' ? `Geburtsländer von Zugewanderten in ${land?.name ?? 'diesem Land'}` : `Wohnländer von Menschen aus ${land?.name ?? 'diesem Land'}`}</li>}</ul></div>
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>{feld === 'dichte' ? <>Dichte: <QuellenLink id="ghs-pop" kurz="GHS-POP" />. Zählungen der Länder sind mit Satellitenbildern <b>auf bebaute Flächen verteilt</b>, hier auf Felder von 0,1 Grad gemittelt. {jahr === HEUTE ? '2025 ist fortgeschrieben.' : ''}</> : <>Kennzahlen: <QuellenLink id="un-wpp" kurz="Vereinte Nationen" />. Bis {LETZTE} sind es Schätzungen, <b>danach Projektionen</b> unter Annahmen zu Geburten, Sterblichkeit und Wanderung.</>}{staedte && <> Städte: <QuellenLink id="un-wup" kurz="Vereinte Nationen" />, abgegrenzt nach dichter Bebauung und nicht nach Stadtgrenzen.</>}{wege && <> Wanderung: <QuellenLink id="un-migration" kurz="Vereinte Nationen" />, Stand 2024. Die Linien verbinden Länder, sie zeigen keine Reisewege.</>}</span></p>
      </div>

      <section className="abschnitt" aria-labelledby="alter-titel"><h2 id="alter-titel">Der Altersaufbau im Wandel</h2>
        <div className="klima-wahl">{([['land', 'Land', land], ['mit', 'Vergleichen mit', mit]] as const).map(([k, n, l]) => <div className="regler" key={k}><label htmlFor={`wahl-${k}`}>{n}</label><select id={`wahl-${k}`} value={l?.id ?? ''} onChange={(e) => setze({ [k]: e.target.value })}>{nach.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>)}</div>
        {!daten ? <Lade fehler={fehler} was="Länderdaten" /> : land && mit && <Alter a={land} b={mit} />}
      </section>

      <section className="abschnitt" aria-labelledby="wanderung-titel"><h2 id="wanderung-titel">Wanderung: {land?.name}</h2>{daten && land && <Wanderung land={land} alle={daten.laender} zeige={(w) => { setze({ wege: w, nah: null }); zurKarte(); }} />}</section>

      <section className="abschnitt" aria-labelledby="staedte-titel"><h2 id="staedte-titel">Die größten Städte</h2><Staedte alle={daten?.laender ?? []} zeige={(id) => { setze({ land: id, nah: '1', staedte: '1', feld: 'dichte', jahr: null, wege: null }); zurKarte(); }} /></section>

      <section className="abschnitt">
        <Stufenwahl titel="Bevölkerung verstehen" />
        <Koerper teile={bevoelkerungsthemen.map((t) => ({ id: t.id, titel: t.titel, abschnitt: t.abschnitt, inhalt: <Themenseite thema={t}>{t.zusatz === 'welt' && <Welt />}{t.zusatz === 'uebergang' && land && <Uebergang land={land} />}{t.zusatz === 'verteilung' && <Verteilung />}{(t.zeige || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}</Themenseite> }))} />
      </section>
    </div>
  );
}

const OHNE_DATEN = (n: string) => `Für ${n} veröffentlichen die Vereinten Nationen keine eigenen Bevölkerungszahlen.`;
/** `daten.werte` ist null, wenn die Quelle das Gebiet nicht führt. Scheitert das Laden, ist `fehler` gesetzt. */
const useLandwerte = (l: Land) => useDaten(useCallback(async () => ({ werte: await ladeLandwerte(l.id) }), [l.id]));

function Alter({ a, b }: { a: Land; b: Land }) {
  const { daten: A, fehler: fa } = useLandwerte(a), { daten: C, fehler: fc } = useLandwerte(b), [jahr, setJahr] = useState(HEUTE), [spielt, setSpielt] = useState(false);
  useEffect(() => { if (!spielt) return; if (jahr >= BIS) { setSpielt(false); return; } const t = setTimeout(() => setJahr(jahr + 1), 110); return () => clearTimeout(t); }, [spielt, jahr]);
  const paar = [{ l: a, w: A }, { l: b, w: C }], j = jahr - VON, max = useMemo(() => Math.max(6, ...[A, C].flatMap((w) => w?.werte?.pyramide.flatMap((p, i) => (i % 5 ? [] : [Math.max(...balken(p))])) ?? [])) * 1.02, [A, C]);
  if (!A || !C) return <Lade fehler={fa || fc} was="Altersdaten" />;
  return (
    <>
      <div className="klima-zeit alterszeit">
        <button type="button" className="knopf klein" aria-pressed={spielt} onClick={() => { if (!spielt && jahr >= BIS) setJahr(VON); setSpielt(!spielt); }}>{spielt ? 'Pause' : 'Altersaufbau abspielen'}</button>
        <div className="regler"><label htmlFor="alterjahr">Altersaufbau im Jahr <output>{jahr}{istProjektion(jahr) && ' (Projektion)'}</output></label><input id="alterjahr" type="range" min={VON} max={BIS} value={jahr} onChange={(e) => { setSpielt(false); setJahr(Number(e.target.value)); }} /></div>
        <button type="button" className="knopf klein" onClick={() => { setSpielt(false); setJahr(VON); }}>{VON}</button>
      </div>
      <div className="klima-paar">{paar.map(({ l, w }, i) => <div key={i} className="klima-ort">{w?.werte ? <><Pyramide name={l.name} jahr={jahr} werte={w.werte.pyramide[j]} umriss={w.werte.pyramide[(jahr === HEUTE ? VON : HEUTE) - VON]} umrissJahr={jahr === HEUTE ? VON : HEUTE} max={max} /><Steckbrief w={w.werte} j={j} /></> : <p className="leise">{OHNE_DATEN(l.name)}</p>}</div>)}</div>
      <p className="leise breit-text">Quelle: <QuellenLink id="un-wpp" kurz="Vereinte Nationen, World Population Prospects 2024" />. Ab {LETZTE + 1} gilt die mittlere Projektion. Sie ist keine Vorhersage: Schon kleine Änderungen bei den Geburten ergeben bis 2100 große Unterschiede.</p>
    </>
  );
}
function Steckbrief({ w, j }: { w: Landwerte; j: number }) {
  const [jung, mitte, alt] = altersanteile(w.pyramide[j]);
  return <dl className="fakten eng"><dt>Einwohner</dt><dd>{mensch(w.bev[j])}</dd><dt>Mittleres Alter</dt><dd>{eins(w.median[j])} Jahre: Die Hälfte ist jünger, die Hälfte älter</dd><dt>Unter 15, ab 65</dt><dd>{eins(jung)}{NBSP}%, {eins(alt)}{NBSP}%</dd><dt>Auf 100 von 15 bis 64</dt><dd>{ganz((jung / mitte) * 100)} Jüngere und {ganz((alt / mitte) * 100)} Ältere</dd><dt>Kinder je Frau</dt><dd>{zahl(w.kinder[j])}</dd><dt>Lebenserwartung</dt><dd>{eins(w.leben[j])} Jahre</dd></dl>;
}

function Wanderung({ land, alle, zeige }: { land: Land; alle: Land[]; zeige: (w: Wege) => void }) {
  const { daten: d, fehler } = useLandwerte(land), name = (id: string) => alle.find((l) => l.id === id)?.name ?? id; if (!d) return <Lade fehler={fehler} was="Wanderungsdaten" />;
  const w = d.werte?.wanderung; if (!w) return <p>{OHNE_DATEN(land.name)}</p>;
  const bev = d.werte!.bev[2024 - VON] * 1000;
  return (
    <>
      <div className="klima-paar">{([['her', 'Woher Menschen kamen', w.hier, w.von, 'leben hier und sind anderswo geboren', 'Geburtsland'], ['hin', 'Wohin Menschen gingen', w.fort, w.nach, 'sind hier geboren und leben anderswo', 'Wohnland']] as const).map(([art, titel, ges, l, satz, kopf]) => (
        <div key={art} className="klima-ort"><h3>{titel}</h3>{ges ? <p><strong>{grob(ges[1])} Menschen</strong> {satz}{art === 'her' && `, das sind ${eins((ges[1] / bev) * 100)}${NBSP}% der Bevölkerung`}. 1990 waren es {grob(ges[0])}.</p> : <p>Keine Angaben.</p>}
          {l.length > 0 && <><table className="tabelle werte wanderung"><thead><tr><th scope="col">{kopf}</th><th scope="col">1990</th><th scope="col">2024</th></tr></thead><tbody>{l.slice(0, 8).map(([id, x, y]) => <tr key={id}><th scope="row"><span>{name(id)}</span><i style={{ width: `${(y / l[0][2]) * 100}%`, background: `var(--reihe-${art === 'her' ? 1 : 3})` }} aria-hidden="true" /></th><td>{grob(x)}</td><td>{grob(y)}</td></tr>)}</tbody></table><div><button type="button" className="knopf klein" onClick={() => zeige(art)}>{art === 'her' ? 'Herkunft auf der Karte zeigen' : 'Ziele auf der Karte zeigen'}</button></div></>}
        </div>))}</div>
      <p className="leise breit-text">Quelle: <QuellenLink id="un-migration" kurz="Vereinte Nationen, International Migrant Stock 2024" />. Gezählt sind Menschen, die am Stichtag in einem anderen Land leben als dem, in dem sie geboren sind, in einigen Ländern stattdessen Menschen mit fremder Staatsangehörigkeit. Wer vor einer Grenzänderung geboren ist, kann mitzählen, ohne je umgezogen zu sein. Saisonarbeit fehlt meist, Geflüchtete sind teils geschätzt.</p>
    </>
  );
}

const VORGABE = ['Tokio', 'Jakarta', 'Lagos', 'New York City'];
function Staedte({ alle, zeige }: { alle: Land[]; zeige: (id: string) => void }) {
  const { daten, fehler } = useDaten(ladeStaedte), [gewaehlt, setGewaehlt] = useState(VORGABE), [jahr, setJahr] = useState(HEUTE); if (!daten) return <Lade fehler={fehler} was="Städte" />;
  const j = daten.jahre.indexOf(jahr), liste = [...daten.staedte].sort((a, b) => b[5][j] - a[5][j]), schl = (s: Stadt) => s[0], reihen = gewaehlt.flatMap((n) => { const s = daten.staedte.find((x) => schl(x) === n); return s ? [{ name: s[0], punkte: daten.jahre.map((x, i): [number, number] => [x, s[5][i] * 1000]) }] : []; }), name = (id: string) => alle.find((l) => l.id === id)?.name ?? id;
  return (
    <>
      <div className="klima-wahl"><div className="regler"><label htmlFor="stadtjahr">Rangliste für</label><select id="stadtjahr" value={jahr} onChange={(e) => setJahr(Number(e.target.value))}>{[1975, 2000, 2025, 2050].map((x) => <option key={x} value={x}>{x}{x > 2025 ? ' (Projektion)' : ''}</option>)}</select></div>
        <div className="regler"><label htmlFor="stadtdazu">Stadt in das Diagramm aufnehmen</label><select id="stadtdazu" value="" disabled={gewaehlt.length >= 5} onChange={(e) => setGewaehlt([...gewaehlt, e.target.value])}><option value="">{gewaehlt.length >= 5 ? 'Fünf Städte sind das Höchste' : 'Stadt wählen'}</option>{[...daten.staedte].filter((s) => !gewaehlt.includes(s[0])).sort((a, b) => a[0].localeCompare(b[0], 'de')).map((s, i) => <option key={i} value={s[0]}>{s[0]}, {name(s[1])}</option>)}</select></div></div>
      <div className="reihe" role="group" aria-label="Städte im Diagramm">{gewaehlt.map((n) => <button key={n} type="button" className="knopf klein" aria-label={`${n} entfernen`} onClick={() => setGewaehlt(gewaehlt.filter((x) => x !== n))}>{n}<span aria-hidden="true"> ×</span></button>)}</div>
      {reihen.length > 0 && <Linien titel="Einwohner der Städte" einheit="1975 bis 2050, ab 2026 Projektion" laengs={{ ...JAHRE, wert: (x) => `${x}${x > 2025 ? ', Projektion' : ''}` }} reihen={reihen} zeige={gross} />}
      <div className="rollbar" tabIndex={0} role="group" aria-label={`Die 20 größten Städte ${jahr}`}><table className="tabelle werte"><thead><tr><th scope="col">Stadt</th><th scope="col">Land</th>{[1975, 2000, 2025, 2050].map((x) => <th scope="col" key={x}>{x}</th>)}<th scope="col">Lage</th></tr></thead>
        <tbody>{liste.slice(0, 20).map((s, i) => <tr key={i}><th scope="row">{i + 1}. {s[0]}</th><td>{name(s[1])}</td>{[1975, 2000, 2025, 2050].map((x) => <td key={x}>{eins(s[5][daten.jahre.indexOf(x)] / 1000)}{NBSP}Mio.</td>)}<td><button type="button" className="knopf klein" aria-label={`${s[0]} auf der Karte zeigen`} onClick={() => zeige(s[1])}>Zeigen</button></td></tr>)}</tbody></table></div>
      <p className="leise breit-text">Quelle: <QuellenLink id="un-wup" kurz="Vereinte Nationen, World Urbanization Prospects 2025" />. Als Stadt gilt weltweit gleich ein zusammenhängendes Gebiet mit mindestens 1.500 Menschen je km² und 50.000 Einwohnern. Amtliche Einwohnerzahlen richten sich nach Verwaltungsgrenzen und sind deshalb oft kleiner oder größer.</p>
    </>
  );
}

function Welt() { const { daten, fehler } = useDaten(useCallback(() => ladeLand('WLD'), [])); return daten ? <><Linien titel="Weltbevölkerung" einheit={`1950 bis 2100, ab ${LETZTE + 1} Projektion`} laengs={JAHRE} zeige={gross} reihen={[{ name: 'Weltbevölkerung', punkte: ALLE.map((j, i): [number, number] => [j, daten.bev[i] * 1000]) }]} /><p className="leise">Quelle: <QuellenLink id="un-wpp" kurz="Vereinte Nationen" /></p></> : <Lade fehler={fehler} was="Weltbevölkerung" />; }
function Uebergang({ land }: { land: Land }) {
  const { daten: d, fehler } = useLandwerte(land); if (!d) return <Lade fehler={fehler} was="Zeitreihen" />; if (!d.werte) return <p className="leise">{OHNE_DATEN(land.name)}</p>;
  return <><Linien titel={`Geburten und Sterbefälle: ${land.name}`} einheit={`je 1000 Einwohner im Jahr, ab ${LETZTE + 1} Projektion`} laengs={JAHRE} zeige={eins} reihen={[{ name: 'Geburten', punkte: ALLE.map((j, i): [number, number] => [j, d.werte!.geburten[i]]) }, { name: 'Sterbefälle', punkte: ALLE.map((j, i): [number, number] => [j, d.werte!.sterbe[i]]) }]} /><p className="leise">Das Land wählst du oben auf der Karte. Quelle: <QuellenLink id="un-wpp" kurz="Vereinte Nationen" /></p></>;
}
function Verteilung() {
  const { daten, fehler } = useDaten(ladeRasterjahre); if (!daten) return <Lade fehler={fehler} was="Verteilung" />; const h = daten.at(-1)!;
  return <p>Im Raster dieser Karte lebt {h.jahr} die Hälfte der Menschheit auf {eins(h.haelfte)}{NBSP}% der Landfläche ohne Antarktis. Auf {ganz(h.leer)}{NBSP}% des Landes kommt weniger als ein Mensch auf einen Quadratkilometer. Mit feineren Rastern wird der Anteil der dicht bewohnten Fläche noch kleiner.</p>;
}
