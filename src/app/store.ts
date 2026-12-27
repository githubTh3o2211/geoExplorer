import { useSyncExternalStore } from 'react';

export type Darstellung = 'dunkel' | 'hell';
export type Stufe = 'einfach' | 'ausfuehrlich';
export interface Kartenansicht { name: string; lon: number; lat: number; zoom: number; drehung: number; neigung: number; kugel: boolean; stil: string; ebenen: string[]; wert: string }
export interface Merkpunkt { id: string; name: string; lon: number; lat: number }
/** Alles, was die Anwendung speichert. Liegt als data/nutzer.json auf diesem Rechner. */
export interface Nutzer { version: 1; darstellung: Darstellung; ruhig: boolean; stufe: Stufe; ansichten: Kartenansicht[]; punkte: Merkpunkt[]; vergleich: string[] }
const leer: Nutzer = { version: 1, darstellung: 'dunkel', ruhig: false, stufe: 'ausfuehrlich', ansichten: [], punkte: [], vergleich: [] };

const n = (v: unknown, min: number, max: number) => typeof v === 'number' && v >= min && v <= max;
const liste = (v: unknown) => (Array.isArray(v) ? v : []) as Record<string, unknown>[];
const s = (v: unknown, max = 80) => String(v ?? '').slice(0, max);
/** Macht aus beliebigem JSON einen gültigen Stand. Unbekanntes und Kaputtes fällt weg. */
export function bereinige(d: Record<string, unknown>): Nutzer {
  return {
    ...leer, darstellung: d.darstellung === 'hell' ? 'hell' : 'dunkel', ruhig: d.ruhig === true, stufe: d.stufe === 'einfach' ? 'einfach' : 'ausfuehrlich',
    ansichten: liste(d.ansichten).filter((a) => a && n(a.lon, -540, 540) && n(a.lat, -90, 90) && n(a.zoom, 0, 24)).slice(0, 50).map((a) => ({ name: s(a.name), lon: a.lon as number, lat: a.lat as number, zoom: a.zoom as number, drehung: n(a.drehung, -360, 360) ? (a.drehung as number) : 0, neigung: n(a.neigung, 0, 85) ? (a.neigung as number) : 0, kugel: a.kugel === true, stil: s(a.stil), ebenen: Array.isArray(a.ebenen) ? a.ebenen.map((e) => s(e)) : [], wert: s(a.wert) })),
    punkte: liste(d.punkte).filter((p) => p && n(p.lon, -180, 180) && n(p.lat, -90, 90)).slice(0, 500).map((p) => ({ id: s(p.id), name: s(p.name), lon: p.lon as number, lat: p.lat as number })),
    vergleich: Array.isArray(d.vergleich) ? d.vergleich.filter((x): x is string => typeof x === 'string' && /^[A-Z]{3}$/.test(x)).slice(0, 5) : [],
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
/** Speichert den ganzen Stand. Schlägt das fehl, folgen weitere Versuche, und die Fußzeile sagt es, bis es wieder klappt. */
function sichere(versuch = 0) {
  clearTimeout(uhr); uhr = undefined;
  if (!speicherbar) return;
  const gesendet = stand;
  fetch('/api/nutzer', { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Geography-Explorer': '1' }, body: JSON.stringify(stand) }).then((r) => { if (!r.ok) throw new Error(String(r.status)); melde(true); }, () => { throw new Error('Netz'); }).catch(() => {
    melde(false); if (uhr === undefined && stand === gesendet) uhr = setTimeout(() => sichere(versuch + 1), PAUSEN[Math.min(versuch, PAUSEN.length - 1)]);
  });
}
function melde(ok: boolean) { if (ok !== gespeichert) { gespeichert = ok; hoerer.forEach((h) => h()); } }
export function aendere(neu: Partial<Nutzer> | ((n: Nutzer) => Partial<Nutzer>)) {
  stand = { ...stand, ...(typeof neu === 'function' ? neu(stand) : neu) };
  zeige(); hoerer.forEach((h) => h()); clearTimeout(uhr); uhr = setTimeout(() => sichere(), 400);
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (uhr) sichere(); });
export const useNutzer = () => useSyncExternalStore((h) => { hoerer.add(h); return () => void hoerer.delete(h); }, () => stand);
export const useSpeicherbar = () => useSyncExternalStore((h) => { hoerer.add(h); return () => void hoerer.delete(h); }, () => speicherbar && gespeichert);
export const wenigBewegung = () => stand.ruhig || matchMedia('(prefers-reduced-motion: reduce)').matches;
