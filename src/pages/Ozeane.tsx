import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { Linien, type Laengsachse } from '../components/Linien';
import { meeresthemen, stroemungen } from '../content';
import type { Meeresthema } from '../content/schema';
import { NBSP, ganz, himmelsrichtung } from '../geo/format';
import { koordinaten, type Punkt } from '../geo/geodaesie';
import { ladeHoehe, ladeJson, wertBei } from '../geo/raster';
import { alsText, liesMarke, type Marke } from '../karte/marke';
import { MONATE } from '../klima/daten';
import { klassenText } from '../klima/farben';
import { eins } from '../klima/Klimadiagramm';
import { atlasBei, ladeInfos, ladeNamen, ladeProfile, ladeSalz, ladeStrom, ladeTemperatur, nameBei, profilBei, stromBei, tempoUndRichtung } from '../meer/daten';
import { MEERESFELDER, Meereskarte, STROMART, type Meeresfeld } from '../meer/Meereskarte';
import { Tiefenprofil } from '../meer/Tiefenprofil';

const STANDARD: [string, string] = ['-25,0,Tropischer Atlantik', '0,-62,Südpolarmeer'];
const MONATSACHSE: Laengsachse = { kopf: 'Monat', achse: (m) => MONATE[m - 1].slice(0, 3), wert: (m) => MONATE[m - 1], luecke: 1 };
const ladeGrund = async () => { const [hoehe, namen, infos, jahr, monate, salz, profile, strom, punkte] = await Promise.all([ladeHoehe(), ladeNamen(), ladeInfos(), ladeTemperatur(0), Promise.all(MONATE.map((_, m) => ladeTemperatur(m + 1))), ladeSalz(), ladeProfile(), ladeStrom(0), ladeJson<[string, number, number, number, string][]>('karten/meere.json')]);
  // Die Auswahlliste enthält nur Meere, für deren Beschriftungspunkt der Atlas ein Tiefenprofil hat
  const auswahl = new Map<string, Punkt>(); for (const [name, lon, lat, , klasse] of punkte) if ((klasse === 'ocean' || klasse === 'sea') && !auswahl.has(name) && profilBei(profile, infos.tiefen, [lon, lat]).length) auswahl.set(name, [lon, lat]);
  return { hoehe, namen, infos, jahr, monate, salz, profile, strom, auswahl: [...auswahl].sort((a, b) => a[0].localeCompare(b[0], 'de')) }; };
type Grund = Awaited<ReturnType<typeof ladeGrund>>;
const tempoText = (v: [number, number] | null) => { if (!v) return 'kein Wert, dort trieben zu wenige Bojen'; const { cm, richtung } = tempoUndRichtung(v); return cm < 2 ? `unter 2${NBSP}cm/s` : `${ganz(cm)}${NBSP}cm/s nach ${himmelsrichtung(richtung)}`; };

export default function Ozeane() {
  useTitel('Ozeane');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), feld = ((q.get('feld') ?? '') in MEERESFELDER ? q.get('feld') : 'temperatur') as Meeresfeld, monatRoh = Number(q.get('monat') ?? 0), monat = Number.isInteger(monatRoh) && monatRoh >= 0 && monatRoh <= 12 ? monatRoh : 0, strom = q.get('strom') !== '0';
  const a = q.get('a') ?? STANDARD[0], b = q.get('b') ?? (q.has('a') ? '' : STANDARD[1]), marken = useMemo(() => [liesMarke(a), liesMarke(b)].filter((m) => !!m), [a, b]);
  const [zeiger, setZeiger] = useState<Punkt | null>(null), [ziel, setZiel] = useState<'a' | 'b'>('a'), [spielt, setSpielt] = useState(false), [wert, setWert] = useState(''), [meldung, setMeldung] = useState('');
  const { daten, fehler } = useDaten(ladeGrund);
  const setze = useCallback((neu: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  useEffect(() => { if (!spielt) return; const t = setTimeout(() => setze({ monat: String(monat >= 12 ? 1 : monat + 1) }), 1300); return () => clearTimeout(t); }, [spielt, monat, setze]);
  useEffect(() => {
    if (!zeiger || !daten) { setWert(''); return; } let an = true;
    void Promise.all([ladeTemperatur(monat), ladeStrom(monat)]).then(([t, s]) => {
      if (!an) return; const h = wertBei(daten.hoehe, ...zeiger); if (h >= 0) { setWert(`${koordinaten(zeiger)}: Land`); return; }
      const v = feld === 'tiefe' ? `${ganz(-h)}${NBSP}m tief` : ((x) => (x === null ? 'keine Werte' : `${eins(x)}${NBSP}${feld === 'salz' ? 'g/kg' : '°C'}`))(atlasBei(feld === 'salz' ? daten.salz : t, ...zeiger)), n = nameBei(daten.namen, daten.infos.namen, zeiger);
      setWert(`${n ? `${n}, ` : ''}${koordinaten(zeiger)}: ${v}${strom ? `, Strömung ${tempoText(stromBei(s, ...zeiger))}` : ''}`);
    }, () => {}); return () => { an = false; };
  }, [zeiger, daten, feld, monat, strom]);
  const waehle = (o: Punkt, name = '') => { if (!daten) return; if (!profilBei(daten.profile, daten.infos.tiefen, o).length) { setMeldung(wertBei(daten.hoehe, ...o) >= 0 ? 'Dort ist Land. Wähle eine Stelle im Meer.' : 'Für diese Stelle hat der Atlas keine Werte.'); return; } setMeldung(''); setze({ a, b, [ziel]: alsText(o, name || nameBei(daten.namen, daten.infos.namen, o)) }); };
  const wann = monat ? MONATE[monat - 1] : 'Jahresmittel', info = MEERESFELDER[feld];
  const zeige = (z: NonNullable<Meeresthema['zeige']>) => { setSpielt(false); setMeldung(''); setze({ feld: z.feld, monat: String(z.monat), strom: z.strom ? null : '0', ...(z.orte && { a: alsText([z.orte[0][0], z.orte[0][1]], z.orte[0][2]), b: alsText([z.orte[1][0], z.orte[1][1]], z.orte[1][2]) }) }); document.getElementById('meereskarte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' }); };
  return (
    <div className="seite breit">
      <div className="karten-titel" id="meereskarte"><h1>Ozeane</h1><p className="leise">Die Linien folgen den Strömungen. Ein Klick ins Meer zeigt, wie warm und salzig es dort bis in die Tiefe ist.</p></div>
      <div className="buehne klima">
        <div className="klima-bild">
          <Meereskarte feld={feld} monat={monat} strom={strom} marken={marken} onWahl={waehle} onZeiger={setZeiger} />
          <div className="klima-zeit">
            <button type="button" className="knopf klein" aria-pressed={spielt} onClick={() => { if (!monat) setze({ monat: '1' }); setSpielt(!spielt); }}>{spielt ? 'Anhalten' : 'Jahr abspielen'}</button>
            <div className="regler"><label htmlFor="monat">Zeitraum <output>{wann}</output></label><input id="monat" type="range" min={1} max={12} value={monat || 1} aria-valuetext={wann} onChange={(e) => { setSpielt(false); setze({ monat: e.target.value }); }} /></div>
            <button type="button" className="knopf klein" aria-pressed={monat === 0} onClick={() => { setSpielt(false); setze({ monat: monat ? '0' : '1' }); }}>Ganzes Jahr</button>
          </div>
        </div>
        <aside className="pult" aria-label="Einstellungen der Meereskarte" tabIndex={0}>
          <div className="regler"><label htmlFor="feld">Karte zeigt</label><select id="feld" value={feld} onChange={(e) => setze({ feld: e.target.value })}>{Object.entries(MEERESFELDER).map(([k, f]) => <option key={k} value={k}>{f.name}</option>)}</select></div>
          <label className="schalter"><input type="checkbox" checked={strom} onChange={() => setze({ strom: strom ? '0' : null })} />Strömungen an der Oberfläche</label>
          <div className="legende-block"><strong>{info.name} in {info.einheit}, {feld === 'temperatur' ? wann : feld === 'salz' ? 'Jahresmittel' : 'ohne Zeitbezug'}</strong><ul>{info.klassen.map((k, i) => <li key={k.farbe}><i style={{ background: k.farbe }} aria-hidden="true" />{klassenText(info.klassen, i, ganz)}</li>)}</ul></div>
          {strom && <div className="legende-block nur-gross"><ul>{Object.values(STROMART).map((s) => <li key={s.name}><i className="punkt" style={{ background: s.farbe }} aria-hidden="true" />{s.name}</li>)}</ul></div>}
          <output className="klima-wert">{wert || 'Zeiger auf das Meer halten oder tippen, um Werte zu lesen'}</output>
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>Temperatur und Salzgehalt: <QuellenLink id="woa" kurz="World Ocean Atlas 2023" />, Mittel 1991 bis 2020, aus Messungen auf 1 Grad berechnet. Strömungen: <QuellenLink id="drifter" kurz="Treibbojen der NOAA" />, Mittel aller Jahre, auf 0,5 Grad gemittelt. Schnelle Strömungen sind auf der Karte gestaucht dargestellt, das wahre Tempo steht in den Werten. Einzelne Wirbel und Tagesschwankungen sind darin nicht zu sehen. Unter dem Eis der Polarmeere fehlen Bojen. Meeresboden: <QuellenLink id="etopo" kurz="ETOPO 2022" />.</span></p>
      </div>

      <section className="abschnitt klima-orte" aria-labelledby="stellen-titel">
        <h2 id="stellen-titel">Zwei Stellen im Meer vergleichen</h2>
        <div className="klima-wahl">
          <div className="reihe" role="group" aria-label="Welche Stelle wird geändert?">{(['a', 'b'] as const).map((z) => <button key={z} type="button" className="knopf klein" aria-pressed={ziel === z} onClick={() => setZiel(z)}>Stelle {z.toUpperCase()} ändern</button>)}</div>
          {daten && <div className="regler"><label htmlFor="meer">Meer für Stelle {ziel.toUpperCase()}</label><select id="meer" value="" onChange={(e) => { const m = daten.auswahl.find((x) => x[0] === e.target.value); if (m) waehle(m[1], m[0]); }}><option value="">Meer wählen</option>{daten.auswahl.map(([n]) => <option key={n} value={n}>{n}</option>)}</select></div>}
        </div>
        <p className="klima-meldung" role="status">{meldung}</p>
        {daten ? <Stellen marken={marken} g={daten} /> : <Lade fehler={fehler} was="Meeresdaten" />}
      </section>

      <section className="abschnitt" aria-labelledby="strom-titel">
        <h2 id="strom-titel">Die großen Meeresströmungen</h2>
        <p className="vorspann">Tempo und Richtung stammen aus den Bojendaten an jeweils einer Stelle im Kern der Strömung, im Mittel des Jahres.</p>
        {daten ? <div className="rollbar" tabIndex={0} role="group" aria-label="Große Meeresströmungen"><table className="tabelle werte stroeme"><thead><tr><th scope="col">Strömung</th><th scope="col">Art</th><th scope="col">Tempo und Richtung</th><th scope="col">Lage</th></tr></thead>
          <tbody>{stroemungen.map((s) => <tr key={s.id}><th scope="row">{s.name}<small>{s.satz}</small></th><td>{{ warm: 'warm', kalt: 'kalt', aequator: 'am Äquator' }[s.art]}</td><td>{tempoText(stromBei(daten.strom, ...s.ort))}</td><td><button type="button" className="knopf klein" aria-label={`${s.name} auf der Karte zeigen`} onClick={() => zeige({ text: s.name, feld: 'temperatur', monat: 0, strom: true, orte: [[s.ort[0], s.ort[1], s.name], [marken[1]?.ort[0] ?? 0, marken[1]?.ort[1] ?? -62, marken[1]?.name ?? 'Südpolarmeer']] })}>Zeigen</button></td></tr>)}</tbody></table></div> : <Lade fehler={fehler} was="Strömungen" />}
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Ozeane verstehen" />
        <Koerper teile={meeresthemen.map((t) => ({ id: t.id, titel: t.titel, inhalt: <Themenseite thema={t}>
          {t.zusatz === 'spiegel' && daten && <><Linien titel="Mittlerer Meeresspiegel seit 1993" einheit="in Millimetern gegenüber 1993" abNull reihen={[{ name: 'Meeresspiegel', punkte: daten.infos.spiegel }]} zeige={(v) => `${eins(v)}${NBSP}mm`} /><p className="leise">Jahresmittel aus Satellitenmessungen zwischen 66° Süd und 66° Nord, ohne Korrektur für die Hebung nach der Eiszeit. Quelle: <QuellenLink id="meeresspiegel" /></p></>}
          {t.zusatz === 'boden' && daten && <Boden g={daten} />}
          {(t.zeige || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}
        </Themenseite> }))} />
      </section>
    </div>
  );
}

function Stellen({ marken, g }: { marken: Marke[]; g: Grund }) {
  const da = marken.map((m, i) => ({ ...m, name: `${'AB'[i]}: ${m.name}`, meer: nameBei(g.namen, g.infos.namen, m.ort), werte: profilBei(g.profile, g.infos.tiefen, m.ort), tiefe: -wertBei(g.hoehe, ...m.ort), strom: stromBei(g.strom, ...m.ort), jahr: g.monate.map((w, i): [number, number] | null => { const v = atlasBei(w, ...m.ort); return v === null ? null : [i + 1, Math.round(v * 10) / 10]; }).filter((x) => !!x) })).filter((m) => m.werte.length);
  if (!da.length) return <p className="leise">Noch keine Stelle gewählt.</p>;
  return (
    <>
      <div className="klima-paar">{da.map((m, i) => <div key={i} className="klima-ort"><h3><i className="farbfeld" style={{ background: `var(--reihe-${i + 1})` }} aria-hidden="true" /> {m.name}</h3><dl className="fakten eng"><dt>Lage</dt><dd>{m.meer && !m.name.includes(m.meer) ? `${m.meer}, ` : ''}{koordinaten(m.ort)}</dd><dt>Wassertiefe</dt><dd>{m.tiefe > 0 ? `${ganz(m.tiefe)}${NBSP}m` : 'an der Küste'}</dd><dt>Oberfläche</dt><dd>{eins(m.werte[0].t)}{NBSP}°C, {eins(m.werte[0].s)}{NBSP}g Salz je kg</dd><dt>Strömung</dt><dd>{tempoText(m.strom)}</dd></dl></div>)}</div>
      <div className="diagramme"><Tiefenprofil art="t" profile={da} /><Tiefenprofil art="s" profile={da} /><Linien titel="Oberfläche im Jahreslauf" einheit="in °C" abNull={false} laengs={MONATSACHSE} zeige={(v) => `${eins(v)}${NBSP}°C`} reihen={da.map((m) => ({ name: m.name, punkte: m.jahr }))} /></div>
      <p className="leise klima-hinweis">Die Tiefenachse ist oben gedehnt, weil sich dort auf kurzer Strecke viel ändert. Jedes Profil gilt für eine Zelle von 1 Grad, das sind bis zu 111 mal 111 Kilometer. An Küsten und Hängen kann es deshalb vor der Wassertiefe an der gewählten Stelle enden.</p>
    </>
  );
}
function Boden({ g }: { g: Grund }) {
  const { boden, mittlereTiefe, tiefste, anteil } = g.infos, unten = boden.slice(7).reduce((a, b) => a + b, 0), reihen = [...boden.slice(0, 7).map((v, i) => [`${ganz(i * 1000)} bis ${ganz((i + 1) * 1000)}${NBSP}m`, v] as const), [`über 7.000${NBSP}m`, unten] as const], max = Math.max(...boden);
  return <figure className="bodenanteile"><figcaption><strong>Anteil am Meeresboden nach Tiefe</strong> <span className="leise">in Prozent</span></figcaption><ul>{reihen.map(([n, v]) => <li key={n}><span>{n}</span><i style={{ width: `${(v / max) * 100}%` }} aria-hidden="true" /><b>{v < 0.1 ? 'unter 0,1' : eins(v)}</b></li>)}</ul><p className="leise">Berechnet aus <QuellenLink id="etopo" kurz="ETOPO 2022" />: Das Meer bedeckt {eins(anteil)}{NBSP}% der Erde und ist im Mittel {ganz(mittlereTiefe)}{NBSP}m tief. Die tiefste Zelle liegt bei {ganz(tiefste)}{NBSP}m. Weil jede Zelle über rund zwei Kilometer mittelt, sind Gräben etwas zu flach.</p></figure>;
}
