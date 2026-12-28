import { geoContains } from 'd3-geo';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { useNutzer, wenigBewegung } from '../app/store';
import { Flagge, Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { Linien } from '../components/Linien';
import { konflikte, organisationen, politikthemen } from '../content';
import { ladeLaender, type Land } from '../content/laender';
import type { Konflikt, Organisation, Politikthema } from '../content/schema';
import { NBSP, ganz, zahl } from '../geo/format';
import type { Punkt } from '../geo/geodaesie';
import { ladeJson } from '../geo/raster';
import { ladeStaatSuche, ladeStaatSucheFein, staatSuche } from '../geo/staaten';
import { FORMEN, GRENZEN_AB, GRENZEN_BIS, HEUTE, SEKTOREN, STATUS, ZONEN, aenderungen, amJahresende, anzahl, istBundesstaat, jahresende, ladeAntarktis, ladeGrenzen, ladeMeer, meeresflaeche, mitglieder, nameAm, statusText, zaehle, type Grenzdaten, type Politikfeld, type Status, type Zonenart } from '../politik/daten';
import { FARBEN, Politikkarte, hatJahre } from '../politik/Politikkarte';

const FELDER: Record<Politikfeld, string> = { bund: 'Bündnisse und Organisationen', form: 'Staatsformen heute', aufbau: 'Bundesstaaten', grenzen: 'Grenzen seit 1886', meer: 'Meereszonen', antarktis: 'Ansprüche in der Antarktis' };
const SUEDPOL: Punkt = [-30, -89], ladeGliederung = () => ladeJson<Record<string, number>>('adm1.json');
/** Flächen auf drei Stellen gerundet, genauer sind die vereinfachten Umrisse nicht */
const rund = (v: number) => ganz(Number(v.toPrecision(3))), mio = (v: number) => (v >= 1e6 ? `${zahl(v / 1e6)} Mio.` : rund(v));
const datum = (tag: number) => `${tag % 100}.${NBSP}${Math.floor(tag / 100) % 100}.${NBSP}${Math.floor(tag / 10000)}`;

export default function Politik() {
  useTitel('Politische Geografie');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), feld = ((q.get('feld') ?? '') in FELDER ? q.get('feld') : 'bund') as Politikfeld, bund = organisationen.find((o) => o.id === q.get('bund')) ?? organisationen[0], nah = q.get('nah') === '1';
  const [ab, bis] = feld === 'grenzen' ? [GRENZEN_AB, GRENZEN_BIS] : [bund.seit, HEUTE], wunsch = Number(q.get('jahr') ?? NaN), jahr = hatJahre(feld) && Number.isInteger(wunsch) ? Math.min(bis, Math.max(ab, wunsch)) : bis;
  const { daten, fehler } = useDaten(ladeLaender), { daten: grenzen, fehler: ohneGrenzen } = useDaten(ladeGrenzen), { daten: meer } = useDaten(ladeMeer), { daten: gliederung } = useDaten(ladeGliederung), laender = daten?.laender ?? null, land = laender?.find((l) => l.id === (q.get('land') ?? 'DEU')) ?? null, gebiet = q.get('gebiet');
  const [blick, setBlick] = useState<Punkt>(SUEDPOL), [zeiger, setZeiger] = useState<Punkt | null>(null), [wert, setWert] = useState(''), [meldung, setMeldung] = useState(''), [spielt, setSpielt] = useState(false);
  const setze = useCallback((neu: Record<string, string | null>) => { setMeldung(''); setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }); }, [setQ]);
  useEffect(() => { if (!hash) return; const d = document.getElementById(hash.slice(1)); if (d instanceof HTMLDetailsElement) d.open = true; d?.scrollIntoView(); }, [hash]);
  useEffect(() => { if (!spielt) return; if (jahr >= bis) { setSpielt(false); return; } const t = setTimeout(() => setze({ jahr: String(jahr + 1) }), 450); return () => clearTimeout(t); }, [spielt, jahr, bis, setze]);

  const name = useMemo(() => { const m = new Map((laender ?? []).map((l) => [l.id, l.name])); return (id: string) => m.get(id) ?? id; }, [laender]), stand = useMemo(() => (laender ? mitglieder(bund, laender, jahr) : null), [bund, laender, jahr]);
  const damals = useMemo(() => (grenzen && feld === 'grenzen' ? amJahresende(grenzen.gebiete, jahr) : null), [grenzen, feld, jahr]), sucheDamals = useMemo(() => damals && staatSuche(damals), [damals]);
  // Kleine Zonen liegen auf der Karte über großen, deshalb sucht der Zeiger von hinten.
  const sucheMeer = useMemo(() => meer && staatSuche([...meer].reverse()), [meer]), sucheLand = nah && feld !== 'antarktis' ? ladeStaatSucheFein : ladeStaatSuche;
  const lies = useCallback(async (o: Punkt): Promise<string> => {
    if (feld === 'grenzen') { const g = damals?.find((x) => x.properties.id === sucheDamals!(o)); return !grenzen || !g ? 'Meer oder nicht erfasst' : `${nameAm(grenzen.namen, g.properties.id, jahresende(jahr))}: ${statusText(grenzen, g.properties, jahresende(jahr))}`; }
    if (feld === 'antarktis') { const a = (await ladeAntarktis()).features.filter((f) => geoContains(f, o)).map((f) => name(f.properties.id)); return a.length > 1 ? `Überlappende Ansprüche: ${a.join(', ')}` : a.length ? `Anspruch: ${a[0]}` : o[1] < -60 ? 'Hier erhebt kein Staat Anspruch' : 'Außerhalb des Vertragsgebiets'; }
    const id = (await sucheLand())(o), da = laender?.find((x) => x.id === id);
    if (!da) { if (feld !== 'meer') return 'Meer'; const z = meer?.find((x) => x.properties.id === sucheMeer!(o))?.properties; if (!z) return 'Hohe See oder keine Angabe'; const wer = z.staaten.map(name).join(', '), vor = z.orte.filter((x) => !z.staaten.includes(x)).map(name).join(', '); return z.art === 'eigen' ? `Meereszone: ${wer}${vor && ` (vor: ${vor})`}, ${mio(z.km2)} km²` : `${z.art === 'streit' ? 'Überlappende Ansprüche' : 'Gemeinsam verwaltet'}: ${wer}`; }
    if (feld === 'bund') { const m = stand?.get(da.id); return `${da.name}: ${!m ? (da.art === 'gebiet' ? 'eigenes oder abhängiges Gebiet, kein Mitglied' : 'kein Mitglied') : m.lage === 'ehemals' ? `${m.seit} ausgeschieden` : `Mitglied seit ${m.seit}`}`; }
    if (feld === 'form') return `${da.name}: ${da.staatsform ?? 'keine eigene Staatsform angegeben'}`;
    if (feld === 'aufbau') return `${da.name}: ${!da.staatsform ? 'kein eigener Staat' : istBundesstaat(da) ? 'Bundesstaat' : 'kein Bundesstaat'}`;
    return da.name;
  }, [feld, damals, sucheDamals, grenzen, jahr, name, laender, sucheLand, meer, sucheMeer, stand]);
  useEffect(() => { if (!zeiger) { setWert(''); return; } let an = true; lies(zeiger).then((t) => { if (an) setWert(t); }, () => {}); return () => { an = false; }; }, [zeiger, lies]);

  const waehle = (o: Punkt) => {
    if (feld === 'grenzen') { const id = sucheDamals?.(o); if (id) setze({ gebiet: id }); else setMeldung('Dort liegt kein erfasstes Gebiet. Klicke auf eine Landfläche.'); return; }
    if (feld === 'antarktis') { void ladeAntarktis().then((a) => { const f = a.features.find((x) => geoContains(x, o)); if (f) setze({ land: f.properties.id }); else setMeldung('Hier erhebt kein Staat Anspruch.'); }, () => setMeldung('Die Ansprüche ließen sich nicht laden.')); return; }
    void sucheLand().then((s) => {
      const id = s(o); if (id && laender?.some((l) => l.id === id)) { setze({ land: id }); return; }
      const z = feld === 'meer' ? meer?.find((x) => x.properties.id === sucheMeer!(o))?.properties : null; if (z?.art === 'eigen') { setze({ land: z.staaten[0] }); return; }
      setMeldung(feld === 'meer' ? 'Diese Stelle gehört nicht zu einer Zone eines einzelnen Staates.' : 'Dort liegt kein Land. Klicke auf eine Landfläche.');
    }, () => setMeldung('Die Ländergrenzen ließen sich nicht laden.'));
  };
  const zurKarte = () => document.getElementById('politikkarte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' });
  const zeige = (z: NonNullable<Politikthema['zeige']>) => { setSpielt(false); if (z.feld === 'antarktis') setBlick(SUEDPOL); setze({ feld: z.feld, bund: z.bund ?? null, jahr: z.jahr ? String(z.jahr) : null, nah: z.nah ? '1' : null, gebiet: null, ...(z.land && { land: z.land }) }); zurKarte(); };
  const nach = useMemo(() => [...(laender ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de')), [laender]);
  const kartenname = feld === 'bund' ? `Weltkarte: Mitglieder von ${bund.name}, ${jahr}` : feld === 'grenzen' ? `Weltkarte: Grenzen Ende ${jahr}` : feld === 'antarktis' ? 'Globus: Ansprüche in der Antarktis' : `Weltkarte: ${FELDER[feld]}`;

  return (
    <div className="seite breit">
      <div className="karten-titel" id="politikkarte"><h1>Politische Geografie</h1><p className="leise">Wer gehört zusammen, wer regiert wo, und worüber wird gestritten? Klicke auf die Karte.</p></div>
      <div className="buehne klima">
        <div className="klima-bild">
          <Politikkarte feld={feld} jahr={jahr} bund={bund} laender={laender} land={land} gebiet={gebiet} nah={nah} blick={blick} setzeBlick={setBlick} name={kartenname} onWahl={waehle} onZeiger={setZeiger} />
          {hatJahre(feld) && <div className="klima-zeit">
            <button type="button" className="knopf klein" aria-pressed={spielt} onClick={() => { if (!spielt && jahr >= bis) setze({ jahr: String(ab) }); setSpielt(!spielt); }}>{spielt ? 'Anhalten' : 'Zeit abspielen'}</button>
            <div className="regler"><label htmlFor="jahr">Jahr <output>{jahr}</output></label><input id="jahr" type="range" min={ab} max={bis} value={jahr} onChange={(e) => { setSpielt(false); setze({ jahr: e.target.value }); }} /></div>
            <button type="button" className="knopf klein" disabled={jahr === bis} onClick={() => { setSpielt(false); setze({ jahr: null }); }}>{bis}</button>
          </div>}
          <div className="reihe wasser-knoepfe">{feld === 'antarktis' ? <button type="button" className="knopf klein" onClick={() => setBlick(SUEDPOL)}>Südpol in die Mitte</button> : <button type="button" className="knopf klein" aria-pressed={nah} disabled={!land} onClick={() => setze({ nah: nah ? null : '1' })}>{nah ? 'Ganze Welt zeigen' : `${land?.name ?? 'Land'} heranholen`}</button>}<span className="klima-meldung" role="status">{meldung}</span></div>
        </div>
        <aside className="pult" aria-label="Einstellungen der Karte" tabIndex={0}>
          <div className="regler"><label htmlFor="feld">Karte zeigt</label><select id="feld" value={feld} onChange={(e) => { setSpielt(false); setze({ feld: e.target.value, jahr: null }); }}>{Object.entries(FELDER).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
          {feld === 'bund' && <div className="regler"><label htmlFor="bund">Organisation</label><select id="bund" value={bund.id} onChange={(e) => { setSpielt(false); setze({ bund: e.target.value, jahr: null }); }}>{organisationen.map((o) => <option key={o.id} value={o.id}>{o.kurz === o.name ? o.name : `${o.kurz}: ${o.name}`}</option>)}</select></div>}
          {feld === 'grenzen' && grenzen && damals && <div className="regler"><label htmlFor="gebiet">Gebiet hervorheben</label><select id="gebiet" value={damals.some((g) => g.properties.id === gebiet) ? gebiet! : ''} onChange={(e) => setze({ gebiet: e.target.value || null })}><option value="">keines</option>{damals.map((g) => [g.properties.id, nameAm(grenzen.namen, g.properties.id, jahresende(jahr))]).sort((a, b) => a[1].localeCompare(b[1], 'de')).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></div>}
          <output className="klima-wert">{wert || 'Zeiger auf die Karte halten oder tippen, um Namen zu lesen'}</output>
          <Legende feld={feld} jahr={jahr} bund={bund} land={land} hatNeue={!!stand && [...stand.values()].some((m) => m.lage === 'neu')} hatEhemalige={!!stand && [...stand.values()].some((m) => m.lage === 'ehemals')} arten={new Set(damals?.map((g) => g.properties.art))} name={name} />
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span><Hinweis feld={feld} jahr={jahr} bund={bund} /></span></p>
      </div>

      {feld === 'bund' && stand && <Verband bund={bund} jahr={jahr} stand={stand} name={name} />}
      <section className="abschnitt" aria-labelledby="wandel-titel"><h2 id="wandel-titel">Wie sich Grenzen verändern</h2>
        {!grenzen ? <Lade fehler={ohneGrenzen} was="Die historischen Grenzen" /> : <Grenzwandel daten={grenzen} jahr={feld === 'grenzen' ? jahr : 1960} gebiet={gebiet} onJahr={(j) => { setSpielt(false); setze({ feld: 'grenzen', jahr: String(j) }); }} onGebiet={(id, j) => { setSpielt(false); setze({ feld: 'grenzen', gebiet: id, jahr: String(j) }); zurKarte(); }} />}
      </section>

      <section className="abschnitt" aria-labelledby="staat-titel"><h2 id="staat-titel">Staat im Überblick</h2>
        <div className="klima-wahl"><div className="regler"><label htmlFor="wahl-land">Land</label><select id="wahl-land" value={land?.id ?? ''} onChange={(e) => setze({ land: e.target.value })}>{nach.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div></div>
        {!laender || !land ? <Lade fehler={fehler} was="Die Länderdaten" /> : <Steckbrief land={land} laender={laender} name={name} meer={meer ? meeresflaeche(meer, land.id) : null} einheiten={gliederung?.[land.id] ?? 0} onLand={(id) => setze({ land: id })} />}
      </section>

      <section className="abschnitt" aria-labelledby="streit-titel">
        <div id="streit-titel"><Stufenwahl titel="Umstrittene Gebiete" /></div>
        <p className="breit-text">Hier sagen mehrere Seiten: Das gehört uns, oder: Wir wollen ein eigener Staat sein. Die Übersicht nennt die Sicht der Beteiligten und danach, was Vereinte Nationen oder Gerichte dazu festgestellt haben. Sie ist eine Auswahl. <strong>Stand: Dezember 2026</strong>, die Lage kann sich seitdem geändert haben.</p>
        <Koerper name="Umstrittene Gebiete" teile={konflikte.map((k, i) => ({ id: k.id, titel: k.name, zu: i > 0, inhalt: <Streit k={k} /> }))} />
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Politische Geografie verstehen" />
        <Koerper teile={politikthemen.map((t) => ({ id: t.id, titel: t.titel, inhalt: <Themenseite thema={t}>{(t.zeige || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}</Themenseite> }))} />
      </section>
    </div>
  );
}

function Legende({ feld, jahr, bund, land, hatNeue, hatEhemalige, arten, name }: { feld: Politikfeld; jahr: number; bund: Organisation; land: Land | null; hatNeue: boolean; hatEhemalige: boolean; arten: Set<Status>; name: (id: string) => string }) {
  const zeilen: [string, string][] = feld === 'bund' ? [[FARBEN.mitglied, 'Mitglied'], ...(hatNeue ? [[FARBEN.neu, `${jahr} beigetreten`] as [string, string]] : []), ...(hatEhemalige ? [[FARBEN.ehemals, 'ausgeschieden'] as [string, string]] : []), [FARBEN.sonst, 'kein Mitglied']]
    : feld === 'form' ? [...FORMEN.map((f): [string, string] => [f.farbe, f.name]), [FARBEN.gebiet, 'kein eigener Staat']]
      : feld === 'aufbau' ? [[FARBEN.bund, 'Bundesstaat'], [FARBEN.einheit, 'kein Bundesstaat'], [FARBEN.gebiet, 'kein eigener Staat']]
        : feld === 'grenzen' ? (Object.keys(STATUS) as Status[]).filter((s) => arten.has(s)).map((s) => [STATUS[s].farbe, STATUS[s].name])
          : feld === 'meer' ? [...(land ? [[FARBEN.wahl, `Zone: ${land.name}`] as [string, string]] : []), ...(Object.keys(ZONEN) as Zonenart[]).map((z): [string, string] => [ZONEN[z].farbe, ZONEN[z].name])]
            : Object.entries(SEKTOREN).map(([id, s]) => [s.farbe, name(id)]);
  return <div className="legende-block"><strong>{feld === 'bund' ? `${bund.kurz}, Ende ${jahr}` : feld === 'grenzen' ? `Status Ende ${jahr}` : feld === 'antarktis' ? 'Anspruch von' : FELDER[feld]}</strong><ul>{zeilen.map(([f, t]) => <li key={t}><i style={{ background: f }} aria-hidden="true" />{t}</li>)}</ul></div>;
}

function Hinweis({ feld, jahr, bund }: { feld: Politikfeld; jahr: number; bund: Organisation }) {
  if (feld === 'bund') return <>Mitglieder am Ende des Jahres, <a href={bund.url} target="_blank" rel="noreferrer">Quelle zu {bund.kurz}</a>. <b>Alle Jahre stehen auf heutigen Grenzen.</b> {bund.hinweis}</>;
  if (feld === 'grenzen') return <><QuellenLink id="cshapes" kurz="CShapes 2.0" />, ein Forschungsdatensatz der ETH Zürich. Er zeigt Grenzen am Jahresende und erfasst Veränderungen ab etwa 10.000{NBSP}km², <b>kleine Gebiete wie das Saarland fehlen</b>. Die Zuordnung folgt der Forschung und sagt nichts darüber, wer im Recht ist. {jahr >= 2014 && <>Der Datensatz führt die <b>Krim ab 2014 bei Russland</b>. Völkerrechtlich gehört sie zur Ukraine, die Vollversammlung der Vereinten Nationen hat die Annexion für ungültig erklärt.</>}</>;
  if (feld === 'meer') return <><QuellenLink id="marineregions" kurz="Marine Regions" />, Zonen bis 200 Seemeilen vor der Küste, vereinfacht. <b>Ohne rechtliche Verbindlichkeit:</b> Viele Grenzen im Meer sind nicht vereinbart, dort steht die Mittellinie. Im Südchinesischen Meer erheben mehr Staaten Anspruch, als die Karte nennt.</>;
  if (feld === 'antarktis') return <>Ansprüche nach <QuellenLink id="natural-earth" kurz="Natural Earth" />. <b>Der Antarktisvertrag lässt sie ruhen:</b> Er erkennt sie weder an, noch bestreitet er sie, und neue sind nicht erlaubt. Norwegen beansprucht zusätzlich die Peter-I.-Insel.</>;
  return <>Staatsformen nach <QuellenLink id="factbook" kurz="World Factbook" />, <b>zu Gruppen zusammengefasst</b>. Die Karte zeigt die Form auf dem Papier. Wie frei Wahlen und Gerichte sind, lässt sich daraus nicht ablesen.</>;
}

function Verband({ bund, jahr, stand, name }: { bund: Organisation; jahr: number; stand: ReturnType<typeof mitglieder>; name: (id: string) => string }) {
  const { stufe } = useNutzer(), da = [...stand].filter(([, m]) => m.lage !== 'ehemals').sort((a, b) => a[1].seit - b[1].seit || name(a[0]).localeCompare(name(b[0]), 'de')), weg = [...stand].filter(([, m]) => m.lage === 'ehemals'), jahre = [...new Set(da.map(([, m]) => m.seit))];
  return (
    <section className="abschnitt" aria-labelledby="verband-titel"><h2 id="verband-titel">{bund.name}</h2>
      <p className="breit-text">{stufe === 'einfach' ? bund.einfach : bund.text}</p>
      <p>Ende {jahr}: <strong>{anzahl(stand)} Mitgliedsländer</strong>. Seit {bund.seit}{bund.sitz && `, Sitz: ${bund.sitz}`}.</p>
      <details className="als-tabelle"><summary>Mitglieder nach Beitrittsjahr</summary><div><table className="tabelle"><thead><tr><th scope="col">Jahr</th><th scope="col">Länder</th></tr></thead><tbody>{jahre.map((j) => <tr key={j}><th scope="row">{j}</th><td>{da.filter(([, m]) => m.seit === j).map(([id]) => name(id)).join(', ')}</td></tr>)}{weg.length > 0 && <tr><th scope="row">ausgeschieden</th><td>{weg.map(([id, m]) => `${name(id)} (${m.seit})`).join(', ')}</td></tr>}</tbody></table></div></details>
    </section>
  );
}

function Grenzwandel({ daten, jahr, gebiet, onJahr, onGebiet }: { daten: Grenzdaten; jahr: number; gebiet: string | null; onJahr: (j: number) => void; onGebiet: (id: string, jahr: number) => void }) {
  const zaehlung = useMemo(() => zaehle(daten), [daten]), liste = useMemo(() => aenderungen(daten, jahr, rund), [daten, jahr]), jetzt = zaehlung.find((z) => z.jahr === jahr)!;
  const jahre = useMemo(() => { const j = new Set(daten.gebiete.flatMap(({ properties: p }) => [Math.floor(p.von / 10000), Math.floor(p.bis / 10000)])); return [...j].filter((x) => x > GRENZEN_AB && x <= GRENZEN_BIS && aenderungen(daten, x, rund).length > 0).sort((a, b) => a - b); }, [daten]);
  const vor = jahre.filter((j) => j < jahr).at(-1), danach = jahre.find((j) => j > jahr), phasen = gebiet ? daten.gebiete.map((g) => g.properties).filter((p) => p.id === gebiet).sort((a, b) => a.von - b.von) : [];
  return (
    <>
      <p className="breit-text">Ende {jahr} zählt der Datensatz {jetzt.frei} unabhängige Staaten und {jetzt.abhaengig} abhängige Gebiete. Sehr kleine Staaten fehlen.</p>
      <div className="klima-paar">
        <Linien titel="Staaten und abhängige Gebiete" einheit="Anzahl am Jahresende" zeige={ganz} reihen={[{ name: 'unabhängige Staaten', punkte: zaehlung.map((z): [number, number] => [z.jahr, z.frei]) }, { name: 'abhängige Gebiete', punkte: zaehlung.map((z): [number, number] => [z.jahr, z.abhaengig]) }]} />
        <div className="klima-ort">
          <div className="reihe"><h3>Was sich {jahr} änderte</h3><button type="button" className="knopf klein" disabled={!vor} onClick={() => onJahr(vor!)}>{vor ? `Zurück zu ${vor}` : 'Kein früheres Jahr'}</button><button type="button" className="knopf klein" disabled={!danach} onClick={() => onJahr(danach!)}>{danach ? `Weiter zu ${danach}` : 'Kein späteres Jahr'}</button></div>
          {liste.length === 0 ? <p className="leise">{jahr === GRENZEN_AB ? 'Mit diesem Jahr beginnt der Datensatz.' : 'Keine Veränderung in diesem Datensatz.'}</p> : <ul className="wandel" tabIndex={0} aria-label={`Veränderungen ${jahr}`}>{liste.map((a) => <li key={a.id + a.art}><button type="button" className="textknopf" onClick={() => onGebiet(a.id, a.art === 'weg' ? jahr - 1 : jahr)}>{a.name}</button> {a.text}</li>)}</ul>}
        </div>
      </div>
      {phasen.length > 0 && <><h3>Geschichte dieses Gebiets: {nameAm(daten.namen, gebiet!, Math.min(phasen.at(-1)!.bis, Math.max(phasen[0].von, jahresende(jahr))))}</h3>
        <table className="tabelle"><thead><tr><th scope="col">Ab</th><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Fläche in km²</th></tr></thead><tbody>{phasen.map((p) => <tr key={p.von}><th scope="row">{p.von <= GRENZEN_AB * 10000 + 101 ? `${GRENZEN_AB} oder früher` : datum(p.von)}</th><td>{nameAm(daten.namen, p.id, p.von)}</td><td>{statusText(daten, p, p.von)}{p.unscharf === 1 && <small> Grenzen damals nicht genau festgelegt</small>}</td><td>{rund(p.km2)}</td></tr>)}</tbody></table>
        {phasen.at(-1)!.bis < jahresende(GRENZEN_BIS) && <p className="leise">Als eigenes Gebiet im Datensatz bis {datum(phasen.at(-1)!.bis)}.</p>}</>}
    </>
  );
}

function Steckbrief({ land, laender, name, meer, einheiten, onLand }: { land: Land; laender: Land[]; name: (id: string) => string; meer: number | null; einheiten: number; onLand: (id: string) => void }) {
  const dabei = organisationen.map((o) => ({ o, m: mitglieder(o, laender, HEUTE).get(land.id) })).filter((x) => x.m);
  const reihe = (l: typeof dabei) => l.map(({ o, m }, i) => <span key={o.id}>{i > 0 && ', '}<abbr title={o.name}>{o.kurz}</abbr> ({m!.seit})</span>), heute = dabei.filter((x) => x.m!.lage !== 'ehemals'), frueher = dabei.filter((x) => x.m!.lage === 'ehemals');
  return (
    <>
      <div className="reihe"><Flagge land={land} /><h3><Link to={`/land/${land.id}`}>{land.name}</Link></h3></div>
      <dl className="fakten">
        <dt>Staatsform</dt><dd>{land.staatsform ?? land.status ?? 'keine Angabe'}</dd>
        <dt>Mitglied in</dt><dd>{heute.length ? <>{reihe(heute)}. In Klammern steht das Beitrittsjahr.</> : 'keiner der zwölf Organisationen auf dieser Seite'}{frueher.length > 0 && <> Ausgeschieden: {reihe(frueher)}.</>}</dd>
        <dt>Landgrenzen</dt><dd>{land.nachbarn.length ? land.nachbarn.map(([id, km], i) => <span key={id}>{i > 0 && ', '}<button type="button" className="textknopf" onClick={() => onLand(id)}>{name(id)}</button> {ganz(km)}{NBSP}km</span>) : 'keine'}{land.nachbarnHinweis && <small> {land.nachbarnHinweis}</small>}</dd>
        <dt>Meereszone</dt><dd>{meer === null ? 'wird geladen' : meer > 0 ? <>{mio(meer)}{NBSP}km², zusammen mit Überseegebieten und ohne umstrittene Teile (<QuellenLink id="marineregions" kurz="Marine Regions" />)</> : 'keine eigene Zone im Datensatz'}</dd>
        <dt>Verwaltungsgebiete</dt><dd>{einheiten > 0 ? <>{einheiten} auf der Weltkarte, je nach Land die oberste oder die zweite Ebene. <Link to={`/karte?ebenen=grenzen,namen,regionen&land=${land.id}`}>Auf der Weltkarte ansehen</Link></> : 'keine Angabe'}</dd>
      </dl>
    </>
  );
}

function Streit({ k }: { k: Konflikt }) {
  const { stufe } = useNutzer();
  return (
    <div className="block">
      <div className="lesetext"><p>{stufe === 'einfach' ? k.einfach : k.text}</p></div>
      <dl className="fakten">{k.sichten.map((s) => <div key={s.wer} className="sicht"><dt>{s.wer}</dt><dd>{s.sicht}</dd></div>)}</dl>
      <div className="reihe"><Link className="knopf klein" to={`/karte?ebenen=grenzen,namen,umstritten&ort=${k.ort.join(',')}`}>Auf der Weltkarte ansehen</Link></div>
      <ul className="quellen klein">{k.quellen.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.titel}</a></li>)}</ul>
    </div>
  );
}
