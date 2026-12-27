import { geoEqualEarth, geoGraticule, geoPath, type GeoProjection } from 'd3-geo';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { mesh } from 'topojson-client';
import { useNutzer, wenigBewegung } from '../app/store';
import type { Punkt } from '../geo/geodaesie';
import { ladeStaatenGrob } from '../geo/staaten';
import { OHNE, feldBei, ladeMonat, ladeWind, zelle, type Wind } from './daten';
import { FELDER, klasse, type Feld } from './farben';

/** Flächentreue Projektion: Gleich große Gebiete erscheinen gleich groß. */
export const projektion = (b: number, h: number) => geoEqualEarth().fitExtent([[4, 4], [b - 4, h - 4]], { type: 'Sphere' });
export const kartenhoehe = (b: number) => Math.round((b - 8) * 0.4867) + 8;
/** Zu jedem Bildpunkt Länge und Breite. In dieser Projektion hängt die Breite nur von der Zeile ab und die Länge wächst je Zeile gleichmäßig. */
export function nachschlag(p: GeoProjection, b: number, h: number) {
  const mitte = p([0, 0])!, zeilen: ({ lat: number; je: number } | null)[] = [];
  for (let y = 0; y < h; y++) { const u = p.invert!([mitte[0], y + 0.5]), rand = u && Math.abs(u[1]) <= 90 && Math.abs(p([0, u[1]])![1] - y - 0.5) < 0.6 ? p([179.9999, u[1]])![0] - mitte[0] : 0; zeilen.push(rand > 0 ? { lat: u![1], je: 180 / rand } : null); }
  return { zeilen, bei: (x: number, y: number): Punkt | null => { const z = zeilen[Math.floor(y)]; if (!z) return null; const lon = (x - mitte[0]) * z.je; return Math.abs(lon) <= 180 ? [lon, z.lat] : null; } };
}
const rgb = (f: string) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16));
export interface Marke { ort: Punkt; name: string }

export function Klimakarte({ feld, monat, mitWind, marken, onWahl, onZeiger }: { feld: Feld; monat: number; mitWind: boolean; marken: Marke[]; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const kasten = useRef<HTMLDivElement>(null), grund = useRef<HTMLCanvasElement>(null), wehen = useRef<HTMLCanvasElement>(null), [B, setB] = useState(0), [stand, setStand] = useState<'laedt' | 'da' | 'fehler'>('laedt'), [wind, setWind] = useState<Wind | null>(null), [kreuz, setKreuz] = useState<Punkt | null>(null), { ruhig } = useNutzer();
  const H = B ? kartenhoehe(B) : 0, dpr = typeof devicePixelRatio === 'number' ? Math.min(1.5, Math.max(1, devicePixelRatio)) : 1;
  const geo = useMemo(() => (B ? { p: projektion(B, H), fein: nachschlag(projektion(B * dpr, H * dpr), Math.round(B * dpr), Math.round(H * dpr)), css: nachschlag(projektion(B, H), B, H) } : null), [B, H, dpr]);
  useEffect(() => { const o = new ResizeObserver(([e]) => setB(Math.floor(e.contentRect.width))); o.observe(kasten.current!); return () => o.disconnect(); }, []);

  useEffect(() => {
    if (!geo) return; let an = true;
    (async () => {
      const [topo, w] = await Promise.all([ladeStaatenGrob(), feld === 'druck' ? ladeWind(monat) : ladeMonat(feld, monat)]); if (!an || !grund.current) return;
      const c = grund.current, b = (c.width = Math.round(B * dpr)), h = (c.height = Math.round(H * dpr)), x = c.getContext('2d')!, bild = x.createImageData(b, h), kl = FELDER[feld].klassen(monat === 0), farben = kl.map((k) => rgb(k.farbe)), teiler = feld === 'p' && monat === 0 ? 1 : 10;
      for (let y = 0; y < h; y++) for (let i = 0; i < b; i++) {
        const o = geo.fein.bei(i + 0.5, y + 0.5); if (!o) continue;
        const v = 'druck' in w ? feldBei(w.druck, ...o) : w.werte[zelle(...o)], f = v === OHNE ? [58, 74, 80] : farben[klasse(kl, v / teiler)]; bild.data.set([f[0], f[1], f[2], 255], (y * b + i) * 4);
      }
      x.putImageData(bild, 0, 0); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pfad = geoPath(geo.p, x), strich = (g: Parameters<typeof pfad>[0], farbe: string, dicke: number) => { x.beginPath(); pfad(g); x.strokeStyle = farbe; x.lineWidth = dicke; x.stroke(); };
      strich(geoGraticule().step([30, 30])(), 'rgb(7 22 28 / 0.22)', 0.6); strich(mesh(topo, topo.objects.staaten, (a, z) => a !== z), 'rgb(7 22 28 / 0.35)', 0.6); strich(mesh(topo, topo.objects.staaten, (a, z) => a === z), 'rgb(7 22 28 / 0.9)', 1); strich({ type: 'Sphere' }, 'rgb(7 22 28 / 0.9)', 1);
      c.dataset.stand = `${feld}-${monat}`; setStand('da');
    })().catch((e: unknown) => { console.error(e); if (an) setStand('fehler'); });
    return () => { an = false; };
  }, [geo, feld, monat, B, H, dpr]);

  useEffect(() => { let an = true; if (!mitWind) { setWind(null); return; } ladeWind(monat).then((w) => { if (an) setWind(w); }, (e: unknown) => { console.error(e); if (an) setStand('fehler'); }); return () => { an = false; }; }, [mitWind, monat]);
  // Wind als Teilchen. Wer weniger Bewegung wünscht, sieht stehende Bahnen mit Pfeilspitze.
  useEffect(() => {
    const c = wehen.current; if (!c || !geo) return; c.width = Math.round(B * dpr); c.height = Math.round(H * dpr); const x = c.getContext('2d')!; x.setTransform(dpr, 0, 0, dpr, 0, 0); if (!wind) return;
    // Gleichmäßig über die Kugel verteilt, sonst drängten sich die Teilchen an den Polen
    const neu = (): Punkt => [Math.random() * 360 - 180, (Math.asin(Math.random() * 1.98 - 0.99) * 180) / Math.PI];
    const schritt = ([lon, lat]: Punkt, k: number): Punkt => [lon + (feldBei(wind.u, lon, lat) / 100) * k / Math.max(0.15, Math.cos((lat * Math.PI) / 180)), lat + (feldBei(wind.v, lon, lat) / 100) * k];
    const farbe = feld === 'p' ? '#e0246e' : '#0b1c24';
    if (wenigBewegung()) {
      x.strokeStyle = x.fillStyle = farbe; x.lineWidth = 1.1;
      for (let lat = -80; lat <= 80; lat += 8) for (let lon = -176; lon < 180; lon += 9 / Math.max(0.3, Math.cos((lat * Math.PI) / 180))) {
        let o: Punkt = [lon, lat]; const q: [number, number][] = []; for (let i = 0; i < 10; i++) { if (Math.abs(o[0]) > 179 || Math.abs(o[1]) > 86) break; q.push(geo.p(o)!); o = schritt(o, 0.09); }
        if (q.length < 10) continue; const [e, v] = [q[9], q[6]], w = Math.atan2(e[1] - v[1], e[0] - v[0]); if (Math.hypot(e[0] - q[0][0], e[1] - q[0][1]) < 3) continue;
        x.beginPath(); q.forEach((s, i) => (i ? x.lineTo(...s) : x.moveTo(...s))); x.stroke(); x.beginPath(); x.moveTo(...e); for (const d of [2.6, -2.6]) x.lineTo(e[0] + Math.cos(w + d) * 5, e[1] + Math.sin(w + d) * 5); x.fill();
      }
      return;
    }
    const n = Math.round(Math.min(1500, (B * H) / 260)), teile = Array.from({ length: n }, () => ({ o: neu(), alter: Math.random() * 90 })); let bild = 0, vor = 0, sichtbar = true;
    const seh = new IntersectionObserver(([e]) => { sichtbar = e.isIntersecting; }); seh.observe(c);
    const male = (t: number) => {
      bild = requestAnimationFrame(male); if (!sichtbar || t - vor < 30) return; vor = t;
      x.globalCompositeOperation = 'destination-in'; x.fillStyle = 'rgb(0 0 0 / 0.93)'; x.fillRect(0, 0, B, H); x.globalCompositeOperation = 'source-over';
      x.strokeStyle = farbe; x.lineWidth = 1.2; x.beginPath();
      for (const q of teile) { const a = q.o, z = schritt(a, 0.05); if (++q.alter > 90 || Math.abs(z[0]) > 180 || Math.abs(z[1]) > 88) { q.o = neu(); q.alter = 0; continue; } x.moveTo(...geo.p(a)!); x.lineTo(...geo.p(z)!); q.o = z; }
      x.stroke();
    };
    bild = requestAnimationFrame(male); return () => { cancelAnimationFrame(bild); seh.disconnect(); };
  }, [wind, geo, feld, ruhig, B, H, dpr]);

  const ort = (e: PointerEvent) => { const r = kasten.current!.getBoundingClientRect(); return geo?.css.bei(e.clientX - r.left, e.clientY - r.top) ?? null; };
  const taste = (e: KeyboardEvent) => {
    const r = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.key], jetzt = kreuz ?? marken[0]?.ort ?? [10, 50];
    if (r) { e.preventDefault(); const g = e.shiftKey ? 10 : 2, z: Punkt = [((jetzt[0] + r[0] * g + 540) % 360) - 180, Math.min(89, Math.max(-89, jetzt[1] + r[1] * g))]; setKreuz(z); onZeiger(z); }
    else if ((e.key === 'Enter' || e.key === ' ') && kreuz) { e.preventDefault(); onWahl(kreuz); }
  };
  const lage = (p: Punkt) => { const q = geo?.p(p); return q && { left: q[0], top: q[1] }; };
  return (
    <div ref={kasten} className="klimakarte" style={{ height: H || undefined }} tabIndex={0} role="application" aria-label={`Weltkarte: ${FELDER[feld].name}. Pfeiltasten bewegen das Fadenkreuz, Eingabe wählt den Ort.`} data-bereit={stand === 'da' ? 'ja' : undefined}
      onPointerMove={(e) => { setKreuz(null); onZeiger(ort(e)); }} onPointerLeave={() => onZeiger(null)} onClick={(e) => { const p = ort(e as unknown as PointerEvent); if (p) onWahl(p); }} onKeyDown={taste} onBlur={() => setKreuz(null)}>
      <canvas ref={grund} /><canvas ref={wehen} />
      {marken.map((m, i) => { const s = lage(m.ort); return s && <span key={i} className={`klimamarke m${i}`} style={s}><b>{'AB'[i]}</b></span>; })}
      {kreuz && lage(kreuz) && <span className="klimakreuz" style={lage(kreuz)!} aria-hidden="true" />}
      {stand !== 'da' && <p className="karten-lade" role={stand === 'fehler' ? 'alert' : 'status'}>{stand === 'fehler' ? 'Die Klimadaten ließen sich nicht laden. Prüfe, ob der lokale Server läuft.' : 'Karte wird geladen …'}</p>}
    </div>
  );
}
