import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { Linien } from '../components/Linien';
import { wirtschaftsthemen } from '../content';
import { ladeLaender, type Land } from '../content/laender';
import type { Wirtschaftsthema } from '../content/schema';
import { NBSP, ganz, zahl } from '../geo/format';
import type { Punkt } from '../geo/geodaesie';
import { ladeStaatSuche, ladeStaatSucheFein } from '../geo/staaten';
import { legendenfarbe } from '../karte/Weltbild';
import { klassenText } from '../klima/farben';
import { eins } from '../klima/Klimadiagramm';
import { Dreieck } from '../wirtschaft/Dreieck';
import { AB, ARBEIT, STROM, ladeKarte, ladeProfile, type Wirtschaftsfeld } from '../wirtschaft/daten';
import { Stapel } from '../wirtschaft/Stapel';
import { BLASS, FELDER, WEGE, Wirtschaftskarte, type Weg } from '../wirtschaft/Wirtschaftskarte';

const NETZE = Object.keys(WEGE) as Weg[], OHNE_WERT = '#3b4745';
export default function Wirtschaft() {
  useTitel('Wirtschaft und Verkehr');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), feld = ((q.get('feld') ?? '') in FELDER ? q.get('feld') : 'bipp') as Wirtschaftsfeld, info = FELDER[feld], wunsch = Number(q.get('jahr') ?? NaN), jahr = Number.isInteger(wunsch) ? Math.min(info.bis, Math.max(info.ab, wunsch)) : info.bis;
  const nah = q.get('nah') === '1', netze = NETZE.filter((w) => (q.get('wege') ?? '').split(',').includes(w)), wege = netze.join(','), { daten, fehler } = useDaten(ladeLaender), { daten: werte } = useDaten(ladeKarte), { daten: profile, fehler: ohneProfile } = useDaten(ladeProfile);
  const land = daten?.laender.find((l) => l.id === (q.get('land') ?? 'DEU')) ?? null, mit = daten?.laender.find((l) => l.id === (q.get('mit') ?? 'IND')) ?? null, [zeiger, setZeiger] = useState<Punkt | null>(null), [wert, setWert] = useState(''), [meldung, setMeldung] = useState(''), [spielt, setSpielt] = useState(false);
  const setze = useCallback((neu: Record<string, string | null>) => { setMeldung(''); setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }); }, [setQ]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  useEffect(() => { if (!spielt) return; if (jahr >= info.bis) { setSpielt(false); return; } const t = setTimeout(() => setze({ jahr: String(jahr + 1) }), 350); return () => clearTimeout(t); }, [spielt, jahr, info, setze]);
  useEffect(() => {
    if (!zeiger || !daten || !werte) { setWert(''); return; } let an = true;
    void (nah ? ladeStaatSucheFein : ladeStaatSuche)().then((s) => { const id = s(zeiger), name = daten.laender.find((l) => l.id === id)?.name, v = id ? (werte.felder[feld][id]?.[jahr - AB] ?? null) : null; if (an) setWert(!name ? 'Meer' : `${name}: ${v === null ? `kein Wert für ${jahr}` : `${zahl(v)} ${info.einheit}`}`); }, () => {});
    return () => { an = false; };
  }, [zeiger, daten, werte, feld, jahr, nah, info]);
  const waehle = (o: Punkt) => { void (nah ? ladeStaatSucheFein : ladeStaatSuche)().then((s) => { const id = s(o); if (!id || !daten?.laender.some((l) => l.id === id)) { setMeldung('Dort liegt kein Land. Klicke auf eine Landfläche.'); return; } setze({ land: id }); }, () => setMeldung('Die Ländergrenzen ließen sich nicht laden.')); };
  const zeige = (z: NonNullable<Wirtschaftsthema['zeige']>) => { setSpielt(false); setze({ feld: z.feld, jahr: z.jahr ? String(z.jahr) : null, wege: z.wege ?? null, nah: z.nah ? '1' : null, ...(z.land && { land: z.land }), ...(z.mit && { mit: z.mit }) }); document.getElementById('wirtschaftskarte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' }); };
  const nach = useMemo(() => [...(daten?.laender ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de')), [daten]), paar = land && mit ? (land.id === mit.id ? [land] : [land, mit]) : [];
  const linie = (l: Land) => ({ name: l.name, punkte: (werte?.felder[feld][l.id] ?? []).flatMap((v, i): [number, number][] => (v === null || AB + i > info.bis ? [] : [[AB + i, v]])) });
  return (
    <div className="seite breit">
      <div className="karten-titel" id="wirtschaftskarte"><h1>Wirtschaft und Verkehr</h1><p className="leise">Wovon leben Menschen, woher kommt der Strom, wie reisen Waren? Klicke auf ein Land.</p></div>
      <div className="buehne klima">
        <div className="klima-bild">
          <Wirtschaftskarte feld={feld} jahr={jahr} land={land} nah={nah} wege={wege} onWahl={waehle} onZeiger={setZeiger} />
          <div className="klima-zeit">
            <button type="button" className="knopf klein" aria-pressed={spielt} onClick={() => { if (!spielt && jahr >= info.bis) setze({ jahr: String(info.ab) }); setSpielt(!spielt); }}>{spielt ? 'Anhalten' : 'Zeit abspielen'}</button>
            <div className="regler"><label htmlFor="jahr">Jahr <output>{jahr}</output></label><input id="jahr" type="range" min={info.ab} max={info.bis} value={jahr} onChange={(e) => { setSpielt(false); setze({ jahr: e.target.value }); }} /></div>
            <button type="button" className="knopf klein" disabled={jahr === info.bis} onClick={() => { setSpielt(false); setze({ jahr: null }); }}>{info.bis}</button>
          </div>
          <div className="reihe wasser-knoepfe"><button type="button" className="knopf klein" aria-pressed={nah} disabled={!land} onClick={() => setze({ nah: nah ? null : '1' })}>{nah ? 'Ganze Welt zeigen' : `${land?.name ?? 'Land'} heranholen`}</button><span className="klima-meldung" role="status">{meldung}</span></div>
        </div>
        <aside className="pult" aria-label="Einstellungen der Karte" tabIndex={0}>
          <div className="regler"><label htmlFor="feld">Karte zeigt</label><select id="feld" value={feld} onChange={(e) => { setSpielt(false); setze({ feld: e.target.value }); }}>{Object.entries(FELDER).map(([k, f]) => <option key={k} value={k}>{f.name}</option>)}</select></div>
          <output className="klima-wert">{wert || 'Zeiger auf die Karte halten oder tippen, um Werte zu lesen'}</output>
          <fieldset className="ebenen"><legend>Verkehr</legend>{NETZE.map((w) => <label key={w} className="schalter"><input type="checkbox" checked={netze.includes(w)} onChange={() => setze({ wege: NETZE.filter((x) => (x === w ? !netze.includes(w) : netze.includes(x))).join(',') || null })} />{WEGE[w].name}</label>)}</fieldset>
          <div className="legende-block"><strong>{info.legende}</strong><ul>{info.klassen.map((k, i) => <li key={k.farbe}><i style={{ background: legendenfarbe(k.farbe, netze.length > 0 && BLASS) }} aria-hidden="true" />{klassenText(info.klassen, i, zahl)}</li>)}<li><i style={{ background: legendenfarbe(OHNE_WERT, netze.length > 0 && BLASS) }} aria-hidden="true" />kein Wert</li>{netze.map((w) => <li key={w}><i style={{ background: WEGE[w].farbe }} aria-hidden="true" />{WEGE[w].name}</li>)}</ul></div>
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>Kennzahlen: <QuellenLink id="weltbank" kurz="Weltbank" />, gesammelt aus Meldungen der Staaten und <b>Schätzungen</b>. {HINWEIS[feld]}{netze.length > 0 && <> Verkehr: <QuellenLink id="natural-earth" kurz="Natural Earth" />, eine Auswahl großer Strecken und Orte, <b>nicht überall gleich vollständig</b>. Heutiger Stand, unabhängig vom gewählten Jahr.</>}</span></p>
      </div>

      <section className="abschnitt" aria-labelledby="vergleich-titel"><h2 id="vergleich-titel">Zwei Länder im Vergleich</h2>
        <div className="klima-wahl">{([['land', 'Land', land], ['mit', 'Vergleichen mit', mit]] as const).map(([k, n, l]) => <div className="regler" key={k}><label htmlFor={`wahl-${k}`}>{n}</label><select id={`wahl-${k}`} value={l?.id ?? ''} onChange={(e) => setze({ [k]: e.target.value })}>{nach.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>)}</div>
        {!daten || !werte || !profile ? <Lade fehler={fehler || ohneProfile} was="Wirtschaftsdaten" /> : <>
          <Linien titel={info.name} einheit={info.legende} zeige={(v) => zahl(v)} reihen={paar.map(linie)} />
          <h3 id="arbeit-titel">Wovon Menschen leben</h3>
          <div className="klima-paar">{paar.map((l) => <div key={l.id} className="klima-ort">{profile.arbeit[l.id] ? <><Stapel titel={`Beschäftigte: ${l.name}`} zusatz="in % aller Beschäftigten" teile={ARBEIT} daten={profile.arbeit[l.id]} von={1991} bis={2025} /><Beitrag land={l} anteil={profile.arbeit[l.id].at(-1)![1]} /></> : <p className="leise">Für {l.name} nennt die Quelle keine Beschäftigten.</p>}</div>)}</div>
          <h3 id="strom-titel">Woraus Strom entsteht</h3>
          <div className="klima-paar">{paar.map((l) => <div key={l.id} className="klima-ort">{profile.strom[l.id] ? <Stapel titel={`Strom: ${l.name}`} zusatz="Erzeugung in %" teile={STROM} daten={profile.strom[l.id]} von={1990} bis={2021} /> : <p className="leise">Für {l.name} gibt es keine vollständigen Angaben zum Strom.</p>}</div>)}</div>
          <p className="leise breit-text">Quelle: <QuellenLink id="weltbank" kurz="Weltbank" />, Beschäftigte nach Modellrechnungen der Internationalen Arbeitsorganisation, Strom nach Daten der Internationalen Energieagentur. Jahre, in denen sich die Anteile nicht zu 100{NBSP}% ergänzen, sind weggelassen. Eingeführter Strom ist nicht enthalten.</p>
        </>}
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Wirtschaft und Verkehr verstehen" />
        <Koerper teile={wirtschaftsthemen.map((t) => ({ id: t.id, titel: t.titel, abschnitt: t.abschnitt, inhalt: <Themenseite thema={t}>{t.zusatz && profile && <Dreieck laender={paar.flatMap((l) => (profile.arbeit[l.id] ? [{ name: l.name, daten: profile.arbeit[l.id] }] : []))} />}{(t.zeige || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}</Themenseite> }))} />
      </section>
    </div>
  );
}

const HINWEIS: Record<Wirtschaftsfeld, string> = {
  bipp: 'Dollar mit gleicher Kaufkraft, aber in laufenden Preisen: Ein Teil des Anstiegs über die Jahre ist Preissteigerung.', bauern: 'Modellrechnung der Internationalen Arbeitsorganisation, mitgezählt ist auch Arbeit auf dem eigenen Hof.', energie: 'Daten der Internationalen Energieagentur, umgerechnet aus Kilogramm Öl. Verluste in Kraftwerken zählen mit.',
  fossil: 'Daten der Internationalen Energieagentur. Nach 2021 sind sie in dieser Quelle unvollständig.', handel: 'Werte über 100 entstehen, wenn viele Waren nur durchlaufen.', gaeste: 'Je nach Land zählen Übernachtungsgäste oder alle Einreisen. Nach 2019 melden zu wenige Länder.',
};
/** Vergleicht Arbeitskräfte mit dem Beitrag zur Wirtschaftsleistung. Beide Zahlen können aus verschiedenen Jahren stammen. */
function Beitrag({ land, anteil }: { land: Land; anteil: number }) {
  const s = land.werte.s1; if (!s) return null;
  return <p>In der Landwirtschaft arbeiten {eins(anteil)}{NBSP}% der Beschäftigten. Sie trägt {eins(s[1])}{NBSP}% zur Wirtschaftsleistung bei ({ganz(s[0]).replace('.', '')}).{anteil > 2 * s[1] && anteil > 5 && ' Eine Arbeitskraft erwirtschaftet dort also weit weniger als in anderen Bereichen.'}</p>;
}
