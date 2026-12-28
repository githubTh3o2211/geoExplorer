import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Land } from '../content/laender';
import { NBSP, ganz, zahl } from '../geo/format';
import { entfernung, type Punkt } from '../geo/geodaesie';
import { ladeStaatSucheFein } from '../geo/staaten';
import { Klimadiagramm, rahmen } from '../klima/Klimadiagramm';
import { Aufgabenkarte, type Loesung } from './Aufgabenkarte';
import { Umriss } from './Umriss';
import { liesZahl, textStimmt, type Aufgabe } from './aufgaben';
import { trifftForm } from './gelaende';
import { OZEANE, ozeanBei } from './meere';
import { trifftLand } from './quiz';

/** `text` sagt bei falschen Antworten, was daran falsch war. */
export interface Ergebnis { richtig: boolean; text?: string }
type Art<A extends Aufgabe['art']> = Extract<Aufgabe, { art: A }>;
type Teil<A extends Aufgabe['art']> = { a: Art<A>; fertig: Ergebnis | null; melde: (e: Ergebnis) => void };

/** Eine Aufgabe mit Eingabe, Auflösung und Erklärung. `onFertig` kommt genau einmal, bei der ersten gültigen Antwort. */
export function Aufgabenfeld({ aufgabe: a, laender, onFertig }: { aufgabe: Aufgabe; laender: Land[]; onFertig: (e: Ergebnis) => void }) {
  const [fertig, setFertig] = useState<Ergebnis | null>(null), kopf = useRef<HTMLHeadingElement>(null), t = { fertig, melde: (e: Ergebnis) => { if (fertig) return; setFertig(e); onFertig(e); } };
  useEffect(() => { kopf.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="aufgabe">
      <h2 ref={kopf} tabIndex={-1}>{a.frage}</h2>
      {a.bild?.art === 'flagge' && <img className="frageflagge" src={`/geo/flaggen/${a.bild.land}.svg`} alt="Flagge des gesuchten Landes" />}
      {a.bild?.art === 'umriss' && <Umriss land={a.bild.land} />}
      {a.bild?.art === 'klima' && <Klimadiagramm klima={a.bild.klima} name="Gesuchter Ort" r={rahmen([a.bild.klima])} />}
      {a.bild?.art === 'punkt' && <Aufgabenkarte name="Markierter Punkt im Gradnetz" bereich="welt" gradnetz klick={null} loesung={null} punkt={a.bild.ort} />}
      {a.bild?.art === 'form' && <Aufgabenkarte name="Karte ohne Namen mit einer Markierung" bereich={a.bild.bereich} gradnetz={false} klick={null} loesung={null} formen={a.bild.alle} form={a.bild.form} />}
      {a.art === 'wahl' && <Wahl a={a} {...t} />}{a.art === 'zuordnung' && <Zuordnung a={a} {...t} />}{a.art === 'folge' && <Folge a={a} {...t} />}{(a.art === 'zahl' || a.art === 'text') && <Eingabe a={a} {...t} />}{a.art === 'karte' && <Karte a={a} laender={laender} {...t} />}
      <div role="status" className={`aufloesung${fertig ? (fertig.richtig ? ' gut' : ' schlecht') : ''}`}>{fertig && <><p><strong>{fertig.richtig ? 'Richtig.' : 'Leider falsch.'}</strong> {fertig.text}</p><p>{a.erklaerung}</p>{a.mehr && <p><Link to={a.mehr.pfad} target="_blank">{a.mehr.text}</Link></p>}</>}</div>
    </div>
  );
}

function Wahl({ a, fertig, melde }: Teil<'wahl'>) {
  const [gewaehlt, setGewaehlt] = useState<number | null>(null), nimm = (i: number) => { if (fertig) return; const x = a.antworten[i]; setGewaehlt(i); melde({ richtig: !!x.richtig, text: x.warum }); };
  // Ziffern wählen eine Antwort, außer jemand schreibt gerade.
  useEffect(() => { const h = (e: KeyboardEvent) => { const i = Number(e.key) - 1; if (!e.ctrlKey && !e.metaKey && !e.altKey && i >= 0 && i < a.antworten.length && !(e.target as HTMLElement).closest?.('input, textarea, select, dialog')) nimm(i); }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); });
  return <ol className="antworten">{a.antworten.map((x, i) => <li key={x.text}><button type="button" aria-disabled={!!fertig} className={fertig ? (x.richtig ? 'gut' : i === gewaehlt ? 'schlecht' : '') : ''} onClick={() => nimm(i)}><span aria-hidden="true">{i + 1}</span>{x.text}{fertig && (x.richtig ? <em>richtig</em> : i === gewaehlt && <em>deine Antwort</em>)}</button></li>)}</ol>;
}
function Zuordnung({ a, fertig, melde }: Teil<'zuordnung'>) {
  const [wahl, setWahl] = useState<string[]>(() => a.paare.map(() => '')), id = useId();
  const pruefe = () => { const gut = a.paare.filter((p, i) => wahl[i] === p[1]).length; melde({ richtig: gut === a.paare.length, text: gut === a.paare.length ? undefined : `${gut} von ${a.paare.length} stimmen.` }); };
  return <div className="zuordnung">{a.paare.map(([l, r], i) => <div key={l}><label htmlFor={`${id}${i}`}>{l}</label><select id={`${id}${i}`} disabled={!!fertig} value={wahl[i]} onChange={(e) => setWahl(wahl.map((w, k) => (k === i ? e.target.value : w)))}><option value="">bitte wählen</option>{a.auswahl.map((x) => <option key={x}>{x}</option>)}</select>{fertig && <p className={wahl[i] === r ? 'gut' : 'schlecht'}>{wahl[i] === r ? 'richtig' : `richtig wäre: ${r}`}</p>}</div>)}
    {!fertig && <button type="button" className="knopf haupt" disabled={wahl.includes('')} onClick={pruefe}>Prüfen</button>}</div>;
}
function Folge({ a, fertig, melde }: Teil<'folge'>) {
  const [l, setL] = useState(a.gemischt), [ansage, setAnsage] = useState(''), schiebe = (i: number, d: number) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; setL(n); setAnsage(`${n[i + d]} steht jetzt an Stelle ${i + d + 1}.`); };
  const pruefe = () => { const gut = l.filter((x, i) => x === a.richtig[i]).length; melde({ richtig: gut === l.length, text: gut === l.length ? undefined : `${gut} von ${l.length} stehen an der richtigen Stelle.` }); };
  return <div className="folge"><p className="leise">{a.von} oben</p><ol>{l.map((x, i) => <li key={x} className={fertig ? (x === a.richtig[i] ? 'gut' : 'schlecht') : ''}><span>{x}</span>{fertig ? x !== a.richtig[i] && <em>gehört an Stelle {a.richtig.indexOf(x) + 1}</em> : <span className="schieber"><button type="button" className="knopf klein" disabled={!i} aria-label={`${x} nach oben`} onClick={() => schiebe(i, -1)}>↑</button><button type="button" className="knopf klein" disabled={i === l.length - 1} aria-label={`${x} nach unten`} onClick={() => schiebe(i, 1)}>↓</button></span>}</li>)}</ol><p className="leise">{a.bis} unten</p><p className="nur-vorlesen" role="status">{ansage}</p>{!fertig && <button type="button" className="knopf haupt" onClick={pruefe}>Prüfen</button>}</div>;
}
function Eingabe({ a, fertig, melde }: Teil<'zahl' | 'text'>) {
  const [t, setT] = useState(''), [hinweis, setHinweis] = useState(''), id = useId();
  const pruefe = () => {
    if (!t.trim()) return setHinweis('Gib zuerst eine Antwort ein.'); if (a.art === 'text') { const gut = textStimmt(t, a.loesungen); return melde({ richtig: gut, text: gut ? undefined : `Richtig ist: ${a.loesungen.join(' oder ')}.` }); }
    const n = liesZahl(t); if (n === null) return setHinweis('Gib eine Zahl ein, zum Beispiel 12,5.'); const gut = Math.abs(n - a.loesung) <= a.toleranz + 1e-9, z = Number.isInteger(a.loesung) ? ganz(a.loesung) : zahl(a.loesung); melde({ richtig: gut, text: `${gut ? 'Genauer Wert' : 'Richtig ist'}: ${z}${NBSP}${a.einheit}${a.toleranz && gut === false ? `, erlaubt war eine Abweichung bis ${zahl(a.toleranz)}` : ''}.` });
  };
  return <form className="eingabe" onSubmit={(e) => { e.preventDefault(); if (!fertig) pruefe(); }}><label htmlFor={id}>{a.art === 'zahl' ? `Antwort (${a.einheit})` : 'Antwort'}</label><div className="reihe"><input id={id} type="text" inputMode={a.art === 'zahl' ? 'decimal' : 'text'} autoComplete="off" autoCapitalize="off" spellCheck={false} readOnly={!!fertig} value={t} onChange={(e) => { setT(e.target.value); setHinweis(''); }} />{!fertig && <button type="submit" className="knopf haupt">Prüfen</button>}</div>{hinweis && <p role="alert">{hinweis}</p>}</form>;
}
function Karte({ a, laender, fertig, melde }: Teil<'karte'> & { laender: Land[] }) {
  const { ziel } = a, [klick, setKlick] = useState<Punkt | null>(null), [getroffen, setGetroffen] = useState<string | null>(null), [hinweis, setHinweis] = useState('');
  const loesung = useMemo((): Loesung | null => (!fertig ? null : 'land' in ziel ? { laender: [ziel.land], falsch: fertig.richtig ? null : getroffen, ort: fertig.richtig ? undefined : laender.find((l) => l.id === ziel.land)?.punkt } : 'erdteil' in ziel ? { laender: laender.filter((l) => l.kontinent === ziel.erdteil).map((l) => l.id) } : 'ozean' in ziel ? { ort: OZEANE[ziel.ozean].ort } : 'form' in ziel ? {} : { ort: ziel.ort, km: ziel.km }), [fertig, ziel, getroffen, laender]);
  const waehle = (p: Punkt) => {
    if (fertig) return; setHinweis('');
    if ('ort' in ziel) { const km = entfernung(p, ziel.ort) / 1000; setKlick(p); return melde({ richtig: km <= ziel.km, text: `Dein Klick liegt ${ganz(km < 100 ? Math.round(km) : Math.round(km / 10) * 10)}${NBSP}km entfernt.` }); }
    if ('form' in ziel) { const t = trifftForm(ziel.form, ziel.alle, p, ziel.km), was = ziel.form.art === 'fluss' ? 'vom Fluss' : 'vom Gebirge', weit = `${ganz(t.km < 100 ? Math.max(1, Math.round(t.km)) : Math.round(t.km / 10) * 10)}${NBSP}km`; setKlick(p); return melde({ richtig: t.richtig, text: t.richtig ? undefined : `Dein Klick liegt ${weit} ${was} entfernt.${t.naechste.id === ziel.form.id ? '' : ` Näher daran liegt: ${t.naechste.name}.`}` }); }
    void ladeStaatSucheFein().then((s) => {
      const id = s(p), l = laender.find((x) => x.id === id);
      if ('ozean' in ziel) { if (id) return setHinweis('Dort liegt Land. Klicke ins Meer.'); const o = ozeanBei(p); setKlick(p); return melde({ richtig: o === ziel.ozean, text: o === ziel.ozean ? undefined : `Du hast hier geklickt: ${OZEANE[o].name}.` }); }
      if ('erdteil' in ziel) { if (!l) return setHinweis('Dort liegt Meer. Klicke auf Land.'); const teile = erdteile(l, p); setKlick(p); return melde({ richtig: teile.includes(ziel.erdteil), text: teile.includes(ziel.erdteil) ? undefined : `Das angeklickte Land liegt auf einem anderen Kontinent: ${l.name}.` }); }
      const gesucht = laender.find((x) => x.id === ziel.land); if (!gesucht) return; const gut = trifftLand(gesucht, id, p); if (!gut && !l) return setHinweis('Dort liegt Meer. Klicke auf ein Land.');
      setKlick(p); setGetroffen(id); melde({ richtig: gut, text: gut ? undefined : `Du hast auf dieses Land geklickt: ${l!.name}.` });
    }, () => setHinweis('Die Ländergrenzen ließen sich nicht laden. Prüfe, ob der lokale Server läuft.'));
  };
  return <><Aufgabenkarte name={a.frage} bereich={a.bereich} gradnetz={'ort' in ziel} klick={klick} loesung={loesung} onWahl={waehle} formen={'form' in ziel ? ziel.alle : undefined} form={fertig && 'form' in ziel ? ziel.form : undefined} /><p className="kartenhinweis" role="status">{hinweis}</p></>;
}
/** Staaten auf zwei Kontinenten zählen je nach Stelle oder zu beiden. */
export function erdteile(l: Pick<Land, 'id' | 'kontinent'>, [lon]: Punkt): string[] {
  if (l.id === 'RUS') return lon > 62 || lon < 0 ? ['asien'] : lon < 56 ? ['europa'] : ['europa', 'asien'];
  if (['TUR', 'KAZ', 'GEO', 'AZE', 'ARM', 'CYP'].includes(l.id)) return ['europa', 'asien']; if (l.id === 'EGY') return ['afrika', ...(lon > 32.3 ? ['asien'] : [])]; if (l.id === 'IDN' && lon > 125) return ['asien', 'ozeanien']; if (l.id === 'FRA' && lon < -40) return ['suedamerika', 'nordamerika']; return [l.kontinent];
}
