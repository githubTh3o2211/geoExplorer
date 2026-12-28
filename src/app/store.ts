import { useSyncExternalStore } from 'react';
import { naechste, heute, type Bildung, type Kartei } from '../lernen/aufgaben';

export type Darstellung = 'dunkel' | 'hell';
export type Stufe = 'einfach' | 'ausfuehrlich';
export interface Kartenansicht { name: string; lon: number; lat: number; zoom: number; drehung: number; neigung: number; kugel: boolean; stil: string; ebenen: string[]; wert: string }
export interface Merkpunkt { id: string; name: string; lon: number; lat: number }
/** Alles, was die Anwendung speichert. Liegt als data/nutzer.json auf diesem Rechner. */
export interface Nutzer { version: 1; darstellung: Darstellung; ruhig: boolean; stufe: Stufe; ansichten: Kartenansicht[]; punkte: Merkpunkt[]; vergleich: string[]; bildung: Bildung; /** Lernstand je Aufgabe */ kartei: Record<string, Kartei>; /** bestes Ergebnis je Quiz, Gebiet und Stufe */ runden: Record<string, Rundenstand>; /** abgehakte Schritte der Lernpfade */ erledigt: string[] }
export interface Rundenstand { best: number; von: number; mal: number }
const leer: Nutzer = { version: 1, darstellung: 'dunkel', ruhig: false, stufe: 'ausfuehrlich', ansichten: [], punkte: [], vergleich: [], bildung: 2, kartei: {}, runden: {}, erledigt: [] };

const n = (v: unknown, min: number, max: number) => typeof v === 'number' && v >= min && v <= max;
const liste = (v: unknown) => (Array.isArray(v) ? v : []) as Record<string, unknown>[];
const s = (v: unknown, max = 80) => String(v ?? '').slice(0, max);
/** Mehr passt nicht zuverlässig in den Speicher, siehe MAX_BYTES im Server. Es reicht für jede Aufgabe. */
const MAX_KARTEI = 2500;
const eintraege = <T,>(v: unknown, max: number, gilt: (x: unknown) => x is T): Record<string, T> => Object.fromEntries(Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {}).filter((e): e is [string, T] => /^[\w.,:-]{3,80}$/.test(e[0]) && gilt(e[1])).slice(0, max));
/** Macht aus beliebigem JSON einen gültigen Stand. Unbekanntes und Kaputtes fällt weg. */
export function bereinige(d: Record<string, unknown>): Nutzer {
  return {
    ...leer, darstellung: d.darstellung === 'hell' ? 'hell' : 'dunkel', ruhig: d.ruhig === true, stufe: d.stufe === 'einfach' ? 'einfach' : 'ausfuehrlich',
    ansichten: liste(d.ansichten).filter((a) => a && n(a.lon, -540, 540) && n(a.lat, -90, 90) && n(a.zoom, 0, 24)).slice(0, 50).map((a) => ({ name: s(a.name), lon: a.lon as number, lat: a.lat as number, zoom: a.zoom as number, drehung: n(a.drehung, -360, 360) ? (a.drehung as number) : 0, neigung: n(a.neigung, 0, 85) ? (a.neigung as number) : 0, kugel: a.kugel === true, stil: s(a.stil), ebenen: Array.isArray(a.ebenen) ? a.ebenen.map((e) => s(e)) : [], wert: s(a.wert) })),
    punkte: liste(d.punkte).filter((p) => p && n(p.lon, -180, 180) && n(p.lat, -90, 90)).slice(0, 500).map((p) => ({ id: s(p.id), name: s(p.name), lon: p.lon as number, lat: p.lat as number })),
    vergleich: Array.isArray(d.vergleich) ? d.vergleich.filter((x): x is string => typeof x === 'string' && /^[A-Z]{3}$/.test(x)).slice(0, 5) : [],
    bildung: d.bildung === 1 || d.bildung === 3 || d.bildung === 4 ? d.bildung : 2, erledigt: Array.isArray(d.erledigt) ? d.erledigt.filter((x) => typeof x === 'string').slice(0, 500).map((x) => s(x, 160)) : [],
    kartei: eintraege(d.kartei, MAX_KARTEI, (v): v is Kartei => Array.isArray(v) && v.length === 4 && n(v[0], 0, 5) && v.every((x) => Number.isInteger(x) && n(x, 0, 1e6))),
    runden: eintraege(d.runden, 400, (v): v is Rundenstand => { const r = v as Rundenstand | null; return !!r && typeof r === 'object' && n(r.best, 0, 100) && n(r.von, 1, 100) && n(r.mal, 1, 1e6); }),
  };
}

let stand = leer, speicherbar = false, gespeichert = true, uhr: ReturnType<typeof setTimeout> | undefined;
const hoerer = new Set<() => void>();
const zeige = () => { if (typeof document !== 'undefined') { document.documentElement.dataset.darstellung = stand.darstellung; document.documentElement.dataset.ruhig = String(stand.ruhig); } };
export async function ladeNutzer() {
  try {
    const r = await fetch('/api/nutzer', { signal: AbortSignal.timeout(15_000) });
    if (r.ok && r.headers.get('content-type')?.includes('json')) { stand = bereinige(await r.json()); speicherbar = true; }
  } catch { /* Ohne Server gilt alles nur für diese Sitzung. */ } finally { zeige(); }
}
const PAUSEN = [1500, 4000, 10_000, 30_000];
let laeuft = false, nochmal = false;
/**
 * Speichert den ganzen Stand. Schlägt das fehl, folgen weitere Versuche, und die Fußzeile sagt es, bis es wieder klappt.
 * Immer nur eine Anfrage auf einmal, sonst könnte ein älterer Stand nach dem neueren ankommen und ihn ersetzen. Nur beim Schließen der Seite geht es `sofort`.
 */
function sichere(versuch = 0, sofort = false) {
  clearTimeout(uhr); uhr = undefined;
  if (!speicherbar) return;
  if (laeuft && !sofort) { nochmal = true; return; }
  laeuft = true; nochmal = false;
  const gesendet = stand, text = JSON.stringify(stand);
  fetch('/api/nutzer', { method: 'PUT', signal: AbortSignal.timeout(20_000), keepalive: text.length < 50_000 /* Größeres lehnt der Browser mit keepalive ab. */, headers: { 'Content-Type': 'application/json', 'X-Geography-Explorer': '1' }, body: text }).then((r) => { if (!r.ok) throw new Error(String(r.status)); melde(true); }, () => { throw new Error('Netz'); }).catch(() => {
    melde(false); if (!nochmal && uhr === undefined && stand === gesendet) uhr = setTimeout(() => sichere(versuch + 1), PAUSEN[Math.min(versuch, PAUSEN.length - 1)]);
  }).finally(() => { laeuft = false; if (nochmal && uhr === undefined) sichere(); });
}
function melde(ok: boolean) { if (ok !== gespeichert) { gespeichert = ok; hoerer.forEach((h) => h()); } }
export function aendere(neu: Partial<Nutzer> | ((n: Nutzer) => Partial<Nutzer>)) {
  stand = { ...stand, ...(typeof neu === 'function' ? neu(stand) : neu) };
  zeige(); hoerer.forEach((h) => h()); clearTimeout(uhr); uhr = setTimeout(() => sichere(), 400);
}
/** Merkt sich eine beantwortete Aufgabe */
export const merke = (id: string, richtig: boolean) => aendere((x) => (x.kartei[id] || Object.keys(x.kartei).length < MAX_KARTEI ? { kartei: { ...x.kartei, [id]: naechste(x.kartei[id], richtig, heute()) } } : {}));
export const merkeRunde = (schluessel: string, richtig: number, von: number) => aendere((x) => { const a = x.runden[schluessel], besser = !a || richtig / von > a.best / a.von || (richtig / von === a.best / a.von && von > a.von); return { runden: { ...x.runden, [schluessel]: { best: besser ? richtig : a.best, von: besser ? von : a.von, mal: (a?.mal ?? 0) + 1 } } }; });
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (uhr || nochmal) sichere(0, true); });
export const useNutzer = () => useSyncExternalStore((h) => { hoerer.add(h); return () => void hoerer.delete(h); }, () => stand);
export const useSpeicherbar = () => useSyncExternalStore((h) => { hoerer.add(h); return () => void hoerer.delete(h); }, () => speicherbar && gespeichert);
export const wenigBewegung = () => stand.ruhig || matchMedia('(prefers-reduced-motion: reduce)').matches;
