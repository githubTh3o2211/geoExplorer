import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { aendere, useNutzer } from '../app/store';
import { MODULE, aufgabensaetze, klima, quelle } from '../content';
import { KENNZAHLEN, wertText } from '../content/kennzahlen';
import type { Kennzahl, Land, Wert } from '../content/laender';
import type { Thema } from '../content/schema';
import { NBSP, zahl } from '../geo/format';

export const useTitel = (t: string) => useEffect(() => { document.title = t === 'Geography Explorer' ? t : `${t} | Geography Explorer`; }, [t]);

/** Lädt Daten nach dem ersten Bild. `lade` muss eine feste Funktion sein, sonst beginnt das Laden bei jedem Bild neu. */
export function useDaten<T>(lade: (() => Promise<T>) | null): { daten: T | null; fehler: boolean } {
  const [stand, setStand] = useState<{ von: unknown; daten: T | null; fehler: boolean }>({ von: null, daten: null, fehler: false });
  useEffect(() => {
    if (!lade) return; let an = true;
    lade().then((daten) => an && setStand({ von: lade, daten, fehler: false }), (e: unknown) => { console.error(e); if (an) setStand({ von: lade, daten: null, fehler: true }); });
    return () => { an = false; };
  }, [lade]);
  return stand.von === lade ? stand : { daten: null, fehler: false };
}
export const Lade = ({ fehler, was }: { fehler: boolean; was: string }) => (fehler
  ? <div role="alert" className="hinweis"><p>{was} ließen sich nicht laden. Prüfe, ob der lokale Server läuft und der Ordner „geodaten“ vollständig ist.</p><button type="button" className="knopf klein" onClick={() => location.reload()}>Neu laden</button></div>
  : <p role="status" className="leise">{was} werden geladen …</p>);

export function Teil({ id, titel, zu = false, children }: { id: string; titel: string; zu?: boolean; children: ReactNode }) {
  return <details className="teil" id={id} open={!zu}><summary><h2>{titel}</h2></summary>{children}</details>;
}
export function Koerper({ teile, name = 'Auf dieser Seite' }: { name?: string; teile: ({ id: string; titel: string; abschnitt?: string; zu?: boolean; inhalt: ReactNode } | false)[] }) {
  const da = teile.filter((t) => !!t), [auf, setAuf] = useState(false);
  return (
    <div className="thema-koerper">
      <nav className={auf ? 'inhalt auf' : 'inhalt'} aria-label={name}>
        <button type="button" className="knopf" aria-expanded={auf} onClick={() => setAuf(!auf)}>{name}</button>
        {da.map((t) => <Fragment key={t.id}>{t.abschnitt && <strong>{t.abschnitt}</strong>}<a href={`#${t.id}`} onClick={() => { const d = document.getElementById(t.id); if (d instanceof HTMLDetailsElement) d.open = true; setAuf(false); }}>{t.titel}</a></Fragment>)}
      </nav>
      <div>{da.map((t) => <Teil key={t.id} id={t.id} titel={t.titel} zu={t.zu}>{t.inhalt}</Teil>)}</div>
    </div>
  );
}

/** Überschrift eines Textteils mit Umschalter für die einfache Fassung. Die Wahl gilt überall. */
export function Stufenwahl({ titel }: { titel: string }) {
  const { stufe } = useNutzer(), einfach = stufe === 'einfach';
  return <div className="reihe"><h2>{titel}</h2><button type="button" className="knopf klein" aria-pressed={einfach} onClick={() => aendere({ stufe: einfach ? 'ausfuehrlich' : 'einfach' })}>Einfach erklärt</button></div>;
}
/** Text eines Themas in der gewählten Stufe, dann Zusätze des Moduls, dann Quellen */
export function Themenseite({ thema, children }: { thema: Thema; children?: ReactNode }) {
  const { stufe } = useNutzer(), modul = MODULE.find((m) => (m.themen as Thema[]).includes(thema))?.pfad, satz = aufgabensaetze.find((s) => s.modul === modul && s.aufgaben.some((a) => a.thema === thema.id)), n = satz?.aufgaben.filter((a) => a.thema === thema.id).length;
  return <div className="block"><div className="lesetext"><p>{stufe === 'einfach' ? thema.einfach : thema.text}</p></div>{children}{satz && <p><Link to={`/quiz/${satz.id}?thema=${thema.id}`}>{n === 1 ? 'Eine Aufgabe' : `${n} Aufgaben`} zu diesem Thema</Link></p>}<ul className="quellen klein">{thema.quellen.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.titel}</a></li>)}</ul></div>;
}

export const Flagge = ({ land, gross = false }: { land: Pick<Land, 'id' | 'name' | 'ohneFlagge'>; gross?: boolean }) => (land.ohneFlagge ? null : <img className={gross ? 'flagge gross' : 'flagge'} src={`/geo/flaggen/${land.id}.svg`} alt={gross ? `Flagge: ${land.name}` : ''} loading={gross ? 'eager' : 'lazy'} />);

export const QUELLENKURZ: Record<string, string> = { weltbank: 'Weltbank', factbook: 'World Factbook', undp: 'UNDP' };
export const quelleVon = (w: Wert) => (w[2] ? { f: 'factbook', u: 'undp' }[w[2]] : 'weltbank');
export const QuellenLink = ({ id, kurz }: { id: string; kurz?: string }) => <Link to={`/quellen#${id}`}>{kurz ?? QUELLENKURZ[id] ?? quelle.get(id)?.anbieter}</Link>;
export const jahrText = (j: number) => (j ? String(j) : 'ohne Jahresangabe');
/** Ab so vielen Jahren Abstand zum jüngsten Wert des Landes gilt eine Angabe als alt und wird gekennzeichnet. */
export const ALT_AB = 4;
export const juengstes = (l: Land) => Math.max(...Object.values(l.werte).map((w) => w[0]));

/** Tabelle mit Wert, Bezugsjahr und Quelle. Fehlende Werte stehen als fehlend da. */
export function WerteTabelle({ land, keys }: { land: Land; keys: Kennzahl[] }) {
  const neu = juengstes(land);
  return (
    <table className="tabelle werte">
      <thead><tr><th scope="col">Kennzahl</th><th scope="col">Wert</th><th scope="col">Jahr</th><th scope="col">Quelle</th></tr></thead>
      <tbody>{keys.map((k) => { const w = land.werte[k], i = KENNZAHLEN[k]; return (
        <tr key={k}><th scope="row">{i.name}<small>{i.erklaerung}</small></th>
          {w ? <><td>{wertText(k, w[1])}{!i.zeige && <small>{i.einheit}</small>}</td><td className={w[0] && neu - w[0] >= ALT_AB ? 'alt' : ''}>{jahrText(w[0])}{!!w[0] && neu - w[0] >= ALT_AB && <small>älterer Stand</small>}</td><td><QuellenLink id={quelleVon(w)} /></td></> : <td colSpan={3} className="leise">Kein Wert in den verwendeten Quellen</td>}
        </tr>); })}
      </tbody>
    </table>
  );
}

/** Anteile der Klimazonen als gestapelter Balken mit Liste. Anteile unter 0,5 % sind schon beim Bauen weggefallen. */
export function Klimaanteile({ anteile }: { anteile: [number, number][] }) {
  const rest = 100 - anteile.reduce((s, a) => s + a[1], 0);
  return (
    <div className="klimaanteile">
      <div className="balken" aria-hidden="true">{anteile.map(([k, p]) => <span key={k} style={{ flexGrow: p, background: klima.get(k)!.farbe }} />)}</div>
      <ul>{anteile.map(([k, p]) => { const z = klima.get(k)!; return <li key={k}><i style={{ background: z.farbe }} aria-hidden="true" /><span><strong>{z.name}</strong> <span className="leise">({z.code})</span><small>{z.kurz}</small></span><b>{zahl(p)}{NBSP}%</b></li>; })}</ul>
      {rest > 0.6 && <p className="leise">Übrige {zahl(rest)}{NBSP}%: weitere Zonen mit jeweils sehr kleinem Anteil.</p>}
    </div>
  );
}
