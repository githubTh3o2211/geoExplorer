import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { useNutzer, wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { Linien, type Laengsachse } from '../components/Linien';
import { SearchBox } from '../components/SearchBox';
import { ereignisse, zeitabschnitte, zeitthemen } from '../content';
import type { Ereignis, Zeitthema } from '../content/schema';
import { AELTESTE, RANGNAME, SCHRITT, einheitenBei, heuteBei, hoeheFrueher, ladeFrueher, ladeZeittafel, lageDamals, plattenstueck, type Einheit } from '../erde/daten';
import { Urkarte, useFrueher } from '../erde/Urkarte';
import { Zeitband, Zeitleiste, vorText } from '../erde/Zeitleiste';
import { NBSP, ganz, hoehenText } from '../geo/format';
import { breitenText, koordinaten, type Punkt } from '../geo/geodaesie';
import { alsText, liesMarke } from '../karte/marke';

const STANDARD = '7.09,49.56,Bostalsee';
const zahl = (v: number) => v.toLocaleString('de-DE', { maximumFractionDigits: 4 });
/** Vor 538,8 Millionen Jahren, vor 4,54 Milliarden Jahren, vor 20.000 Jahren */
const alter = (ma: number) => (ma >= 1000 ? `${zahl(ma / 1000)} Milliarden` : ma < 0.1 ? ganz(ma * 1e6) : `${zahl(ma)} Millionen`);
const MIO: Laengsachse = { kopf: 'Zeitpunkt', achse: (v) => (v ? `−${-v} Mio.` : 'heute'), wert: (v) => vorText(-v), luecke: SCHRITT };

export default function Erdgeschichte() {
  useTitel('Erdgeschichte');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), maRoh = Number(q.get('ma') ?? 250), ma = Number.isFinite(maRoh) ? Math.min(AELTESTE, Math.max(0, Math.round(maRoh / SCHRITT) * SCHRITT)) : 250;
  const kugel = q.get('kugel') === '1', kuesten = q.get('kuesten') !== '0', ortText = q.get('ort') ?? STANDARD, marke = useMemo(() => liesMarke(ortText), [ortText]);
  const [blick, setBlick] = useState<Punkt>([10, 10]), [spielt, setSpielt] = useState(false), [zeiger, setZeiger] = useState<Punkt | null>(null), [meldung, setMeldung] = useState(''), [gelaende, setGelaende] = useState<{ ma: number; w: Int16Array } | null>(null);
  const { daten: tafel, fehler: ohneTafel } = useDaten(ladeZeittafel), { daten: frueher } = useFrueher(), { stufe } = useNutzer();
  const setze = useCallback((neu: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  const setzeZeit = useCallback((t: number) => { setSpielt(false); setMeldung(''); setze({ ma: String(t) }); }, [setze]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  useEffect(() => { let an = true; ladeFrueher(ma).then((w) => { if (an) setGelaende({ ma, w }); }, () => {}); return () => { an = false; }; }, [ma]);
  // Beim Abspielen erst weiter, wenn die nächste Zeitscheibe da ist
  useEffect(() => { if (!spielt) return; if (ma === 0) { setSpielt(false); return; } let an = true; const t = setTimeout(() => { void ladeFrueher(ma - SCHRITT).catch(() => {}).then(() => { if (an) setze({ ma: String(ma - SCHRITT) }); }); }, 170); return () => { an = false; clearTimeout(t); }; }, [spielt, ma, setze]);

  const waehle = useCallback((o: Punkt, name = '') => { setMeldung(''); setze({ ort: alsText(o, name) }); }, [setze]);
  const klick = (p: Punkt) => { if (!frueher) return; const h = heuteBei(frueher, p, ma); if (h) waehle(h); else setMeldung('Dort lag Ozeanboden, den es heute nicht mehr gibt. Wähle eine Stelle auf einem Kontinent.'); };
  const einheiten = tafel?.einheiten ?? [], jetzt = einheitenBei(einheiten, ma), abschnitt = zeitabschnitte.find((z) => jetzt.some((e) => e.id === z.id));
  const land = useMemo(() => { if (!gelaende) return null; let l = 0, alle = 0; const w = gelaende.w; for (let y = 0; y < 181; y++) { const g = Math.cos(((90 - y) * Math.PI) / 180); for (let x = 0; x < 360; x++) { alle += g; if (w[y * 360 + x] >= 0) l += g; } } return Math.round((l / alle) * 100); }, [gelaende]);
  const wert = useMemo(() => { if (!zeiger || !frueher || gelaende?.ma !== ma) return ''; const h = heuteBei(frueher, zeiger, ma); return `${koordinaten(zeiger)}: ${hoehenText(Math.round(hoeheFrueher(gelaende.w, ...zeiger) / 10) * 10)}. ${h ? (ma ? `Heute bei ${koordinaten(h)}.` : '') : 'Kruste heute nicht mehr vorhanden.'}`; }, [zeiger, frueher, gelaende, ma]);
  const zeige = (z: { ma: number; ort?: [number, number, string] }) => { setSpielt(false); setMeldung(''); setze({ ma: String(z.ma), ...(z.ort && { ort: alsText([z.ort[0], z.ort[1]], z.ort[2]) }) }); document.getElementById('urkarte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' }); };
  return (
    <div className="seite breit">
      <div className="karten-titel" id="urkarte"><h1>Erdgeschichte</h1><p className="leise">Verschiebe die Zeit und sieh, wo die Kontinente lagen. Ein Klick auf die Karte verfolgt diese Stelle bis heute.</p></div>
      <div className="buehne klima">
        <div className="klima-bild">
          <Urkarte ma={ma} kuesten={kuesten} ort={marke?.ort ?? null} blick={kugel ? blick : undefined} setzeBlick={kugel ? setBlick : undefined} onWahl={klick} onZeiger={setZeiger} />
          {tafel ? <Zeitleiste ma={ma} setze={setzeZeit} einheiten={einheiten} /> : <Lade fehler={ohneTafel} was="Zeitabschnitte" />}
        </div>
        <aside className="pult" aria-label="Zeitpunkt und Einstellungen" tabIndex={0}>
          <div className="zeitpunkt"><p className="messwert">{ma ? `Vor ${ma} Millionen Jahren` : 'Heute'}</p><p>{jetzt.filter((e) => e.rang === 'periode' || e.rang === 'epoche').map((e) => e.name).join(', ')}</p></div>
          {abschnitt && <p>{stufe === 'einfach' ? abschnitt.einfach : abschnitt.text}</p>}
          <div className="reihe"><button type="button" className="knopf klein" aria-pressed={spielt} onClick={() => { if (!spielt && ma === 0) setze({ ma: String(AELTESTE) }); setSpielt(!spielt); }}>{spielt ? 'Anhalten' : 'Bis heute abspielen'}</button><button type="button" className="knopf klein" aria-pressed={kugel} onClick={() => setze({ kugel: kugel ? null : '1' })}>Als Globus</button></div>
          <div className="regler"><label htmlFor="sprung">Zeitabschnitt</label><select id="sprung" value={jetzt.find((e) => e.rang === 'periode')?.id ?? ''} onChange={(e) => { const x = einheiten.find((y) => y.id === e.target.value); if (x) setzeZeit(Math.min(AELTESTE, Math.max(0, Math.round((Math.min(x.von, AELTESTE) + x.bis) / 2 / SCHRITT) * SCHRITT))); }}>{einheiten.filter((e) => e.rang === 'periode' && e.bis < AELTESTE).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
          <label className="schalter"><input type="checkbox" checked={kuesten} onChange={() => setze({ kuesten: kuesten ? '0' : null })} />Heutige Küstenlinien</label>
          {land !== null && <p className="leise">Land über dem Meer: rund {land}{NBSP}% der Erde (Modell)</p>}
          <output className="klima-wert">{meldung || wert || 'Zeiger auf die Karte halten oder tippen, um Höhe und heutige Lage zu lesen'}</output>
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>Rekonstruktion aus dem <QuellenLink id="paleomap" kurz="Modell PALEOMAP" /> von Scotese und Wright, Raster 1 Grad, alle fünf Millionen Jahre. Höhen und Tiefen sind geschätzt. Je älter die Karte, desto unsicherer ist sie. Andere Forschungsgruppen kommen vor allem vor dem Perm zu anderen Lagen. Eis ist nicht dargestellt.</span></p>
      </div>

      <section className="abschnitt klima-orte" aria-labelledby="weg-titel">
        <h2 id="weg-titel">Wo lag dieser Ort?</h2>
        <div className="klima-wahl"><SearchBox schwebend name="Heutigen Ort suchen" waehle={(t) => waehle(t.punkt!, t.art === 'Koordinaten' ? '' : t.titel)} /></div>
        {marke && frueher && <Weg name={marke.name} ort={marke.ort} ma={ma} frueher={frueher} />}
      </section>

      <section className="abschnitt"><h2>Viereinhalb Milliarden Jahre</h2>
        <p className="vorspann">Das Band ist maßstäblich. Die Karte oben zeigt nur das letzte Achtel davon, das Phanerozoikum.</p>
        {tafel && <div className="zeitleiste"><Zeitband einheiten={einheiten.filter((e) => e.rang === 'aeon')} von={4567} /><div className="zeitskala" aria-hidden="true">{[4000, 3000, 2000, 1000, 0].map((t) => <span key={t} style={{ left: `${(1 - t / 4567) * 100}%` }}>{t ? `${t / 1000} Mrd.` : 'heute'}</span>)}</div></div>}
        <Ereignisse zeige={(e) => zeige({ ma: Math.round(e.ma / SCHRITT) * SCHRITT })} />
        {tafel && <Tafel einheiten={einheiten} stand={tafel.stand} />}
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Erdgeschichte verstehen" />
        <Koerper teile={zeitthemen.map((t: Zeitthema) => ({ id: t.id, titel: t.titel, inhalt: <Themenseite thema={t}>{t.zeige && <div className="reihe"><button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button></div>}</Themenseite> }))} />
      </section>
    </div>
  );
}

function Weg({ name, ort, ma, frueher }: { name: string; ort: Punkt; ma: number; frueher: NonNullable<ReturnType<typeof useFrueher>['daten']> }) {
  const punkte = useMemo(() => { const aus: [number, number][] = []; for (let t = AELTESTE; t >= 0; t -= SCHRITT) { const p = lageDamals(frueher, ort, t); if (p) aus.push([-t, Math.round(p[1] * 10) / 10]); } return aus; }, [frueher, ort]);
  const da = lageDamals(frueher, ort, ma), seit = plattenstueck(frueher, ort)?.seit;
  if (!punkte.length) return <p className="leise">Für {name} enthält das Plattenmodell keine Kruste. Meist liegt der Ort auf jungem Ozeanboden.</p>;
  return (
    <>
      <p><strong>{name}</strong>, {ma ? `${vorText(ma)}: ` : 'heute: '}{da ? koordinaten(da) : `Die Kruste entstand laut Modell erst vor rund ${seit} Millionen Jahren.`}</p>
      <Linien titel={`Geografische Breite von ${name}`} einheit="in Grad, negativ ist südlich des Äquators" abNull reihen={[{ name, punkte }]} zeige={breitenText} laengs={MIO} />
      <p className="leise klima-hinweis">Berechnet aus den Plattendrehungen des Modells PALEOMAP. Bewegungen innerhalb eines Kontinents, etwa bei einer Gebirgsbildung, sind nur grob enthalten. Die geografische Länge ist für alte Zeiten kaum zu bestimmen, deshalb zeigt das Diagramm die Breite.</p>
    </>
  );
}
const ART: Record<Ereignis['art'], string> = { erde: 'Erde', leben: 'Leben', klima: 'Klima', sterben: 'Massenaussterben' };
function Ereignisse({ zeige }: { zeige: (e: Ereignis) => void }) {
  const [art, setArt] = useState<Ereignis['art'] | ''>('');
  return (
    <>
      <div className="regler schmal"><label htmlFor="art">Ereignisse</label><select id="art" value={art} onChange={(e) => setArt(e.target.value as Ereignis['art'] | '')}><option value="">Alle</option>{Object.entries(ART).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
      <ol className="ereignisse">{ereignisse.filter((e) => !art || e.art === art).map((e) => <li key={e.titel}><span className="wann">Vor {alter(e.ma)}{e.bis !== undefined && ` bis ${alter(e.bis)}`} Jahren</span><div><strong>{e.titel}</strong><p>{e.text} <a href={e.quelle.url} target="_blank" rel="noreferrer">{e.quelle.titel}</a></p>{e.ma <= AELTESTE && e.ma >= SCHRITT && <button type="button" className="knopf klein" aria-label={`Auf der Karte zeigen: ${e.titel}`} onClick={() => zeige(e)}>Auf der Karte zeigen</button>}</div></li>)}</ol>
    </>
  );
}
function Tafel({ einheiten, stand }: { einheiten: Einheit[]; stand: string }) {
  const reihen = einheiten.filter((e) => ['aeon', 'aera', 'periode', 'epoche'].includes(e.rang)).sort((a, b) => a.bis - b.bis || b.von - a.von);
  return (
    <details className="als-tabelle"><summary>Vollständige Zeittafel</summary><div tabIndex={0} role="group" aria-label="Zeittafel">
      <table className="tabelle"><caption>Zeittafel, Stand {stand}, Alter in Millionen Jahren. Quelle: <QuellenLink id="zeittafel" kurz="Internationale Kommission für Stratigraphie" /></caption><thead><tr><th scope="col">Abschnitt</th><th scope="col">Rang</th><th scope="col">Beginn</th><th scope="col">Ende</th></tr></thead>
        <tbody>{reihen.map((e) => <tr key={e.id}><th scope="row"><i className="farbfeld" style={{ background: e.farbe }} aria-hidden="true" /> {e.name}</th><td>{RANGNAME[e.rang]}</td><td>{zahl(e.von)}{e.ungenau ? ` ± ${zahl(e.ungenau)}` : ''}</td><td>{e.bis ? zahl(e.bis) : 'heute'}</td></tr>)}</tbody></table></div></details>
  );
}
