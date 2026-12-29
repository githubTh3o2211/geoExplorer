import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { wenigBewegung } from '../app/store';
import { Koerper, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { kartenthemen } from '../content';
import type { Kartenthema } from '../content/schema';
import { NBSP, ganz, meter, strecke } from '../geo/format';
import { entfernung, koordinaten, type Punkt } from '../geo/geodaesie';
import { liesMarke, type Marke } from '../karte/marke';
import { ABSTAENDE, ALLE, ARTEN, B, BLAETTER, LAGEN, fehlendes, lage, massstabszahl, profil, type Art, type Lage } from '../werkstatt/blatt';
import { ladeBlatt, type Blattdaten } from '../werkstatt/daten';
import { Kartenblatt } from '../werkstatt/Kartenblatt';

const LADER = new Map(BLAETTER.map((b) => [b.id, () => ladeBlatt(b)])), N = 240;

export default function Karten() {
  useTitel('Karte und Erde');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), blatt = BLAETTER.find((b) => b.id === q.get('blatt')) ?? BLAETTER[0], art = ((q.get('art') ?? '') in ARTEN ? q.get('art') : 'hoehen') as Art, abstand = ABSTAENDE.includes(Number(q.get('abstand'))) ? Number(q.get('abstand')) : blatt.abstand;
  const roh = q.get('lagen'), lagen = useMemo(() => new Set(roh === null ? ALLE.filter((l) => l !== 'netz') : ALLE.filter((l) => roh.split(',').includes(l))), [roh]), { daten, fehler } = useDaten(LADER.get(blatt.id)!);
  const [breite, setBreite] = useState(B), [ziel, setZiel] = useState<'a' | 'b'>('a'), [i, setI] = useState(N / 2);
  const setze = useCallback((neu: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  const { zuBild, vonBild, m } = useMemo(() => lage(blatt), [blatt]), a = q.get('a'), b = q.get('b');
  const marken = useMemo((): Marke[] => {
    const drin = (x: Marke | null) => (x && ((p) => p[0] >= 0 && p[0] <= B && p[1] >= 0 && p[1] <= 720)(zuBild(x.ort)) ? x : null), vor = (n: string): Marke | null => { const z = daten?.zeichen.find((x) => x.name === n); return z ? { name: n, ort: z.p } : null; };
    return [drin(liesMarke(a ?? '')) ?? vor(blatt.von), drin(liesMarke(b ?? '')) ?? vor(blatt.nach)].filter((x) => !!x);
  }, [a, b, blatt, daten, zuBild]);
  const orte = useMemo(() => [...(daten?.zeichen ?? [])].sort((x, y) => x.name.localeCompare(y.name, 'de')), [daten]);
  const waehle = (z: 'a' | 'b', o: Punkt, name: string) => setze({ [z]: `${o[0].toFixed(4)},${o[1].toFixed(4)},${name}` });
  const tippe = (o: Punkt) => { const p = zuBild(o), nah = daten?.zeichen.map((z) => ({ z, d: Math.hypot(zuBild(z.p)[0] - p[0], zuBild(z.p)[1] - p[1]) })).sort((x, y) => x.d - y.d)[0]; if (nah && nah.d < 18 * (B / breite)) waehle(ziel, nah.z.p, nah.z.name); else waehle(ziel, o, koordinaten(o)); setZiel(ziel === 'a' ? 'b' : 'a'); };
  const schalte = (l: Lage) => setze({ lagen: ALLE.filter((x) => (x === l ? !lagen.has(x) : lagen.has(x))).join(',') || 'leer' }), fehlt = fehlendes(lagen, art);
  const zeige = (z: NonNullable<Kartenthema['zeige']>) => { setze({ blatt: z.blatt, art: z.art, lagen: z.lagen, abstand: z.abstand ? String(z.abstand) : null, a: null, b: null }); document.getElementById('werkstatt')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' }); };
  const paar = marken.length === 2 ? marken.map((x) => zuBild(x.ort)) : null, stelle = paar && vonBild([0, 1].map((k) => paar[0][k] + ((paar[1][k] - paar[0][k]) * i) / N) as Punkt);
  return (
    <div className="seite breit">
      <div className="karten-titel" id="werkstatt"><h1>Karte und Erde</h1><p className="leise">Baue aus Höhenmessungen selbst eine Karte des Saarlands und miss darauf Entfernungen und Höhen.</p></div>
      <div className="buehne klima werkstatt">
        <div className="klima-bild"><Kartenblatt blatt={blatt} daten={daten} fehler={fehler} art={art} lagen={lagen} abstand={abstand} marken={marken} stelle={stelle} onWahl={tippe} onBreite={setBreite} /></div>
        <aside className="pult" aria-label="Werkzeuge der Kartenwerkstatt" tabIndex={0}>
          <div className="regler"><label htmlFor="blatt">Ausschnitt</label><select id="blatt" value={blatt.id} onChange={(e) => setze({ blatt: e.target.value === BLAETTER[0].id ? null : e.target.value, a: null, b: null, abstand: null })}>{BLAETTER.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
          <div className="regler"><label htmlFor="art">Flächenfarben</label><select id="art" value={art} onChange={(e) => setze({ art: e.target.value })}>{Object.entries(ARTEN).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
          <fieldset className="werkstatt-teile"><legend>Teile der Karte</legend>{ALLE.map((l) => <label key={l} className="schalter"><input type="checkbox" checked={lagen.has(l)} onChange={() => schalte(l)} />{LAGEN[l]}</label>)}</fieldset>
          <div className="regler"><label htmlFor="abstand">Abstand der Höhenlinien</label><select id="abstand" value={abstand} disabled={!lagen.has('linien')} onChange={(e) => setze({ abstand: e.target.value })}>{ABSTAENDE.filter((x) => blatt.z === 11 || x >= 50).map((x) => <option key={x} value={x}>{x} Meter</option>)}</select></div>
          <div className="reihe"><button type="button" className="knopf klein" onClick={() => setze({ art: 'ohne', lagen: 'leer' })}>Leeres Blatt</button><button type="button" className="knopf klein" onClick={() => setze({ art: null, lagen: null, abstand: null })}>Fertige Karte</button></div>
          <p role="status" className="werkstatt-pruefung">{fehlt.length ? <><strong>Es fehlt noch:</strong> {fehlt.join(', ')}.</> : <strong>Diese Karte ist vollständig.</strong>}</p>
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>Höhen: <QuellenLink id="copernicus-dem" kurz="Copernicus" />, gemessen von Satelliten aus, mit Baumkronen und Dächern. Die Höhenlinien berechnet diese Seite daraus, geglättet über etwa {blatt.z === 11 ? '100' : '200'} Meter. Sie taugen zum Lernen, nicht zum Wandern. Gewässer, Orte und Nutzung: <QuellenLink id="bkg-dlm250" kurz="© BKG 2026, dl-de/by-2-0" />, vereinfacht. Entwurf: Mercator, auf so kleinem Raum fast ohne Verzerrung.</span></p>
      </div>

      <section className="abschnitt" aria-labelledby="messen-titel">
        <h2 id="messen-titel">Entfernung und Höhe messen</h2>
        <p className="vorspann">Tippe zwei Stellen auf der Karte an oder wähle zwei Orte.</p>
        <div className="messwahl">{(['a', 'b'] as const).map((z, k) => <div key={z} className="regler"><label htmlFor={`ort-${z}`}>Punkt {z.toUpperCase()}</label><select id={`ort-${z}`} value={orte.some((o) => o.name === marken[k]?.name) ? marken[k].name : ''} onChange={(e) => { const o = orte.find((x) => x.name === e.target.value); if (o) waehle(z, o.p, o.name); }}><option value="">{marken[k]?.name ?? 'Ort wählen'}</option>{orte.map((o) => <option key={`${o.name}${o.p[0]}`} value={o.name}>{o.name}{o.art === 'berg' ? ' (Berg)' : ''}</option>)}</select></div>)}<p role="status" className="leise">Der nächste Tipp auf die Karte setzt Punkt {ziel.toUpperCase()}.</p></div>
        {daten && paar && stelle && <Messung daten={daten} marken={marken} paar={paar} m={(m * B) / breite} i={i} setI={setI} stelle={stelle} />}
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Karten und die Erde verstehen" />
        <Koerper teile={kartenthemen.map((t) => ({ id: t.id, titel: t.titel, abschnitt: t.abschnitt, inhalt: <Themenseite thema={t}>{(t.zeige || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}</Themenseite> }))} />
      </section>
    </div>
  );
}

/** Luftlinie, Maßstab und Höhenprofil zwischen den beiden Punkten */
function Messung({ daten, marken, paar, m, i, setI, stelle }: { daten: Blattdaten; marken: Marke[]; paar: Punkt[]; /** Meter in der Natur je Bildpunkt auf dem Bildschirm */ m: number; i: number; setI: (i: number) => void; stelle: Punkt }) {
  const weit = entfernung(marken[0].ort, marken[1].ort), h = useMemo(() => profil(daten.hoehen, paar[0], paar[1], N), [daten, paar[0][0], paar[0][1], paar[1][0], paar[1][1]]);
  if (weit < 50) return <p className="hinweis">Beide Punkte liegen aufeinander. Wähle für einen davon eine andere Stelle.</p>;
  const lo = Math.floor(Math.min(...h) / 50) * 50, hi = Math.max(Math.ceil(Math.max(...h) / 50) * 50, lo + 100), W = 720, T = 190, y = (v: number) => T - ((v - lo) / (hi - lo)) * T, linie = h.map((v, k) => `${k ? 'L' : 'M'}${((k / N) * W).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const ueber = T / (hi - lo) / (W / weit), cm = (weit / m / 96) * 2.54, schritt = hi - lo > 250 ? 100 : 50, stufen: number[] = []; for (let v = lo; v <= hi; v += schritt) stufen.push(v);
  return (
    <div className="messung">
      <dl className="fakten"><dt>Luftlinie</dt><dd>{strecke(weit)}</dd><dt>Höhe bei A</dt><dd>{meter(h[0])}</dd><dt>Höhe bei B</dt><dd>{meter(h[N])}</dd><dt>Höchste Stelle dazwischen</dt><dd>{meter(Math.max(...h))}</dd><dt>Tiefste Stelle dazwischen</dt><dd>{meter(Math.min(...h))}</dd></dl>
      <p className="breit-text">Auf deinem Bildschirm ist die Linie rund {ganz(Math.max(1, cm))}{NBSP}cm lang. Der Maßstab der Karte ist also etwa 1{NBSP}:{NBSP}{ganz(massstabszahl(m))}: Ein Zentimeter steht für {strecke(massstabszahl(m) / 100)}. Auf einem anderen Gerät ist er anders. Die Maßstabsleiste wächst mit und stimmt immer.</p>
      <figure className="messprofil dunkel"><figcaption><strong>Höhenprofil von A nach B</strong></figcaption>
        <div><svg viewBox={`0 0 ${W} ${T}`} preserveAspectRatio="none" role="img" aria-label={`Höhenprofil von ${marken[0].name} nach ${marken[1].name}, zwischen ${meter(Math.min(...h))} und ${meter(Math.max(...h))}`}>{stufen.map((v) => <line key={v} x1="0" x2={W} y1={y(v)} y2={y(v)} className="raster" vectorEffect="non-scaling-stroke" />)}<path d={`${linie}L${W} ${T}L0 ${T}Z`} className="boden" /><path d={linie} className="grat" vectorEffect="non-scaling-stroke" /><line x1={(i / N) * W} x2={(i / N) * W} y1="0" y2={T} className="faden" vectorEffect="non-scaling-stroke" /></svg>{stufen.slice(1).map((v) => <span key={v} style={{ top: `${(y(v) / T) * 100}%` }}>{meter(v)}</span>)}</div>
        <div className="regler"><label htmlFor="stelle">Stelle auf der Linie <output>{strecke((weit * i) / N)} nach A, {meter(h[i])} hoch</output></label><input id="stelle" type="range" min={0} max={N} value={i} aria-valuetext={`${strecke((weit * i) / N)} nach A, ${meter(h[i])} hoch, ${koordinaten(stelle)}`} onChange={(e) => setI(Number(e.target.value))} /></div>
        <p className="leise">{ueber >= 1.5 ? `Die Höhe ist etwa ${ganz(ueber)}-fach überhöht, sonst wäre das Profil fast eine flache Linie. In der Natur sind die Hänge entsprechend flacher.` : 'Höhe und Länge sind etwa gleich stark verkleinert.'}</p>
      </figure>
    </div>
  );
}
