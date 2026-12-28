import { geoEqualEarth, geoGraticule, geoOrthographic, geoPath, type GeoPermissibleObjects, type GeoProjection } from 'd3-geo';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { Punkt } from '../geo/geodaesie';
import type { Marke } from './marke';

/** Flächentreue Projektion: Gleich große Gebiete erscheinen gleich groß. */
export const projektion = (b: number, h: number) => geoEqualEarth().fitExtent([[4, 4], [b - 4, h - 4]], { type: 'Sphere' });
/** Ausschnitt [West, Süd, Ost, Nord] in derselben Projektion, um seine Mitte gedreht. Ost darf über 180 liegen. */
export type Ausschnitt = readonly [number, number, number, number];
const ausschnittProjektion = (b: number, h: number, [w, s, o, n]: Ausschnitt) => { const rand: Punkt[] = []; for (let i = 0; i <= 8; i++) for (const y of [s, n]) rand.push([w + ((o - w) * i) / 8, y]); return geoEqualEarth().rotate([-(w + o) / 2, 0]).fitExtent([[24, 24], [b - 24, h - 24]], { type: 'MultiPoint', coordinates: rand }); };
export const kartenhoehe = (b: number) => Math.round((b - 8) * 0.4867) + 8;
/** Zu jedem Bildpunkt Länge und Breite. In dieser Projektion hängt die Breite nur von der Zeile ab und die Länge wächst je Zeile gleichmäßig. */
export function nachschlag(p: GeoProjection, _b: number, h: number) {
  const l0 = -p.rotate()[0], mitte = p([l0, 0])!, zeilen: ({ lat: number; je: number } | null)[] = [];
  for (let y = 0; y < h; y++) { const u = p.invert!([mitte[0], y + 0.5]), rand = u && Math.abs(u[1]) <= 90 && Math.abs(p([l0, u[1]])![1] - y - 0.5) < 0.6 ? p([l0 + 179.9999, u[1]])![0] - mitte[0] : 0; zeilen.push(rand > 0 ? { lat: u![1], je: 180 / rand } : null); }
  return { zeilen, bei: (x: number, y: number): Punkt | null => { const z = zeilen[Math.floor(y)]; if (!z) return null; const lon = (x - mitte[0]) * z.je; return Math.abs(lon) <= 180 ? [l0 ? ((lon + l0 + 540) % 360) - 180 : lon, z.lat] : null; } };
}
const kugelProjektion = (b: number, h: number, blick: Punkt) => geoOrthographic().rotate([-blick[0], -blick[1]]).translate([b / 2, h / 2]).scale(Math.min(b, h) / 2 - 4).clipAngle(90);
/** Dasselbe für die Kugel, von `blick` aus gesehen */
export function kugelNachschlag(b: number, h: number, blick: Punkt) {
  const r = Math.min(b, h) / 2 - 4, R = Math.PI / 180, s = Math.sin(blick[1] * R), c = Math.cos(blick[1] * R);
  return { bei: (px: number, py: number): Punkt | null => {
    const x = (px - b / 2) / r, y = (h / 2 - py) / r, q = x * x + y * y; if (q > 1) return null; const z = Math.sqrt(1 - q);
    const lon = blick[0] + Math.atan2(x, z * c - y * s) / R; return [lon > 180 ? lon - 360 : lon < -180 ? lon + 360 : lon, Math.asin(z * s + y * c) / R];
  } };
}

/** Liegt der Ort auf der Vorderseite der Kugel? */
export const vorn = (o: Punkt, blick: Punkt) => { const R = Math.PI / 180; return Math.sin(o[1] * R) * Math.sin(blick[1] * R) + Math.cos(o[1] * R) * Math.cos(blick[1] * R) * Math.cos((o[0] - blick[0]) * R) > 0.02; };

export const rgb = (f: string) => parseInt(f.slice(1, 7), 16);
/** Farben der Fachkarten für Meer, Land ohne Daten und Küstenlinien */
export const MEERFARBE = 0x0d2b36, OHNE = 0x3b4745, RAND = 'rgb(7 22 28 / 0.9)';
/** Gedämpfte Farbe für alles, was gerade nicht gemeint ist */
export const matt = (f: number, a = 0.62) => { const [r, g, b] = [f >> 16, (f >> 8) & 255, f & 255].map((v, i) => Math.round(v * a + [30, 44, 48][i] * (1 - a))); return (r << 16) | (g << 8) | b; };
/** Dieselbe Farbe für die Legende, damit sie zur gedämpften Karte passt */
export const legendenfarbe = (f: string, a: number | false) => (a ? `#${matt(rgb(f), a).toString(16).padStart(6, '0')}` : f);
export interface Bildmass { p: GeoProjection; B: number; H: number; dpr: number; kugel: boolean; bei: (x: number, y: number) => Punkt | null }
export interface Zeichner extends Bildmass {
  x: CanvasRenderingContext2D;
  /** Farbe je Bildpunkt als 0xRRGGBB. Muss vor allen Linien kommen, weil es das Bild ersetzt. */
  raster: (farbe: (lon: number, lat: number) => number) => void;
  linie: (g: GeoPermissibleObjects, farbe: string, dicke: number) => void;
  flaeche: (g: GeoPermissibleObjects, farbe: string) => void;
  /** Gradnetz und Umriss */
  netz: () => void;
  /** Bildort, auf der Rückseite der Kugel null */
  ort: (p: Punkt) => [number, number] | null;
}
export type Maler = (z: Zeichner) => string;

/**
 * Weltkarte auf einer Zeichenfläche, flächentreu oder als drehbare Kugel. `lade` holt die Daten und gibt eine Funktion zum Malen zurück.
 * Sie muss eine feste Funktion sein (useCallback). Der Text, den der Maler zurückgibt, steht danach in `data-stand`.
 */
export function Weltbild({ name, lade, marken, zeichen = 'AB', onWahl, onZeiger, blick, setzeBlick, ausschnitt, hoch, was = 'Die Kartendaten', children }: { name: string; lade: () => Promise<Maler>; marken: Marke[]; zeichen?: string | readonly string[]; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void; /** gesetzt: Kugel, von hier aus gesehen */ blick?: Punkt; setzeBlick?: (p: Punkt) => void; /** gesetzt: nur dieser Teil der flächentreuen Karte. Muss je Zustand ein festes Feld sein. */ ausschnitt?: Ausschnitt; /** für Ausschnitte, die höher als breit sind */ hoch?: boolean; was?: string; children?: (m: Bildmass) => ReactNode }) {
  const kasten = useRef<HTMLDivElement>(null), grund = useRef<HTMLCanvasElement>(null), zug = useRef<{ x: number; y: number; blick: Punkt; weit: boolean } | null>(null);
  const [B, setB] = useState(0), [stand, setStand] = useState<'laedt' | 'da' | 'fehler'>('laedt'), [kreuz, setKreuz] = useState<Punkt | null>(null), [maler, setMaler] = useState<{ fn: Maler } | null>(null);
  const kugel = !!blick, lon = blick?.[0] ?? 0, lat = blick?.[1] ?? 0, hell = typeof devicePixelRatio === 'number' ? Math.min(1.5, Math.max(1, devicePixelRatio)) : 1;
  const H = !B ? 0 : kugel ? Math.round(Math.min(B, Math.max(kartenhoehe(B), B < 620 ? 320 : 560), 760)) : hoch ? Math.round(Math.min(B * 1.25, 680)) : kartenhoehe(B);
  const eigen = useMemo(() => (b: number, h: number) => (ausschnitt ? ausschnittProjektion(b, h, ausschnitt) : projektion(b, h)), [ausschnitt]);
  const mass = useMemo((): Bildmass | null => (B ? (kugel ? { p: kugelProjektion(B, H, [lon, lat]), B, H, dpr: hell, kugel, bei: kugelNachschlag(B, H, [lon, lat]).bei } : { p: eigen(B, H), B, H, dpr: hell, kugel, bei: nachschlag(eigen(B, H), B, H).bei }) : null), [B, H, hell, kugel, lon, lat, eigen]);
  // Die ebene Karte bleibt gleich, solange die Größe gleich bleibt. Ihr Nachschlag in voller Auflösung entsteht nur einmal.
  const eben = useMemo(() => (B && !kugel ? nachschlag(eigen(B, H).scale(eigen(B, H).scale() * hell).translate(eigen(B, H).translate().map((v) => v * hell) as [number, number]), Math.round(B * hell), Math.round(H * hell)).bei : null), [B, H, hell, kugel, eigen]);
  useEffect(() => { const o = new ResizeObserver(([e]) => setB(Math.floor(e.contentRect.width))); o.observe(kasten.current!); return () => o.disconnect(); }, []);
  useEffect(() => { let an = true; lade().then((fn) => { if (an) setMaler({ fn }); }, (e: unknown) => { console.error(e); if (an) setStand('fehler'); }); return () => { an = false; }; }, [lade]);
  useEffect(() => {
    if (!mass || !maler || !grund.current) return;
    const bild = requestAnimationFrame(() => {
      const c = grund.current; if (!c) return; const b = Math.round(B * hell), h = Math.round(H * hell); if (c.width !== b || c.height !== h) { c.width = b; c.height = h; } const x = c.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, b, h); x.setTransform(hell, 0, 0, hell, 0, 0);
      const pfad = geoPath(mass.p, x), bei = eben ?? kugelNachschlag(b, h, [lon, lat]).bei;
      const linie: Zeichner['linie'] = (g, farbe, dicke) => { x.beginPath(); pfad(g); x.strokeStyle = farbe; x.lineWidth = dicke; x.stroke(); };
      try {
        c.dataset.stand = maler.fn({ ...mass, x, linie, flaeche: (g, farbe) => { x.beginPath(); pfad(g); x.fillStyle = farbe; x.fill(); }, ort: (o) => (!kugel || vorn(o, [lon, lat]) ? (mass.p(o) as [number, number]) : null), netz: () => { linie(geoGraticule().step(ausschnitt ? [5, 5] : [30, 30])(), 'rgb(7 22 28 / 0.22)', 0.6); linie({ type: 'Sphere' }, RAND, 1); },
          raster: (farbe) => { const d = x.createImageData(b, h), w = new Uint32Array(d.data.buffer); for (let y = 0, i = 0; y < h; y++) for (let k = 0; k < b; k++, i++) { const o = bei(k + 0.5, y + 0.5); if (!o) continue; const f = farbe(o[0], o[1]); w[i] = 0xff000000 | ((f & 255) << 16) | (f & 0xff00) | (f >> 16); } x.putImageData(d, 0, 0); } });
        setStand('da');
      } catch (e) { console.error(e); setStand('fehler'); }
    });
    return () => cancelAnimationFrame(bild);
  }, [mass, maler, eben, B, H, hell, kugel, lon, lat, ausschnitt]);

  const ort = (e: { clientX: number; clientY: number }) => { const r = kasten.current!.getBoundingClientRect(); return mass?.bei(e.clientX - r.left, e.clientY - r.top) ?? null; };
  const taste = (e: KeyboardEvent) => {
    const r = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.key], jetzt = kreuz ?? (kugel ? [lon, lat] : marken[0]?.ort) ?? [10, 50];
    if (r) { e.preventDefault(); const g = (e.shiftKey ? 10 : 2) * (ausschnitt ? Math.max(0.05, (ausschnitt[2] - ausschnitt[0]) / 180) : 1), z: Punkt = [((jetzt[0] + r[0] * g + 540) % 360) - 180, Math.min(89, Math.max(-89, jetzt[1] + r[1] * g))]; setKreuz(z); onZeiger(z); setzeBlick?.(z); }
    else if ((e.key === 'Enter' || e.key === ' ') && kreuz) { e.preventDefault(); onWahl(kreuz); }
  };
  const bewege = (e: PointerEvent) => {
    const z = zug.current;
    if (z && setzeBlick) { const dx = e.clientX - z.x, dy = e.clientY - z.y; if (Math.hypot(dx, dy) > 4) z.weit = true; if (z.weit) { const g = 114.6 / Math.min(B, H); setzeBlick([((z.blick[0] - dx * g + 540) % 360) - 180, Math.min(89, Math.max(-89, z.blick[1] + dy * g))]); onZeiger(null); return; } }
    setKreuz(null); onZeiger(ort(e));
  };
  const lage = (p: Punkt) => { const q = mass && (!kugel || vorn(p, [lon, lat])) ? mass.p(p) : null; return q ? { left: q[0], top: q[1] } : null; };
  return (
    <div ref={kasten} className={`klimakarte${kugel ? ' kugel' : ''}`} style={{ height: H || undefined }} tabIndex={0} role="application" aria-label={`${kugel ? 'Globus' : 'Weltkarte'}: ${name}. Pfeiltasten bewegen das Fadenkreuz, Eingabe wählt den Ort.`} data-bereit={stand === 'da' ? 'ja' : undefined}
      onPointerDown={(e) => { if (setzeBlick && blick) { zug.current = { x: e.clientX, y: e.clientY, blick, weit: false }; e.currentTarget.setPointerCapture(e.pointerId); } }} onPointerMove={bewege} onPointerUp={() => { const z = zug.current; if (z && !z.weit) zug.current = null; }} onPointerCancel={() => { zug.current = null; }} onPointerLeave={() => onZeiger(null)}
      onClick={(e) => { const z = zug.current; zug.current = null; if (z?.weit) return; const p = ort(e); if (p) onWahl(p); }} onKeyDown={taste} onBlur={() => setKreuz(null)}>
      <canvas ref={grund} />{mass && children?.(mass)}
      {marken.map((m, i) => { const s = lage(m.ort); return s && <span key={i} className={`klimamarke m${i}`} style={s}>{zeichen[i] && <b>{zeichen[i]}</b>}</span>; })}
      {kreuz && lage(kreuz) && <span className="klimakreuz" style={lage(kreuz)!} aria-hidden="true" />}
      {stand !== 'da' && <p className="karten-lade" role={stand === 'fehler' ? 'alert' : 'status'}>{stand === 'fehler' ? `${was} ließen sich nicht laden. Prüfe, ob der lokale Server läuft.` : 'Karte wird geladen …'}</p>}
    </div>
  );
}
