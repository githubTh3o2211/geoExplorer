import { useEffect, useRef } from 'react';
import { useNutzer, wenigBewegung } from '../app/store';
import type { Punkt } from '../geo/geodaesie';
import type { Bildmass } from './Weltbild';

/** Geschwindigkeit am Ort nach Osten und Norden in m/s, null ohne Wert. Muss je Zustand eine feste Funktion sein. */
export type Fluss = (lon: number, lat: number) => [ost: number, nord: number] | null;
/** Strömung als Teilchen. `grad` sagt, um wie viel Grad ein Teilchen bei 1 m/s je Bild wandert. Wer weniger Bewegung wünscht, sieht stehende Bahnen mit Pfeilspitze. */
export function Stroemung({ mass, fluss, farbe, grad }: { mass: Bildmass; fluss: Fluss | null; farbe: string; grad: number }) {
  const flaeche = useRef<HTMLCanvasElement>(null), { ruhig } = useNutzer(), { p, B, H, dpr } = mass;
  useEffect(() => {
    const c = flaeche.current; if (!c) return; c.width = Math.round(B * dpr); c.height = Math.round(H * dpr); const x = c.getContext('2d')!; x.setTransform(dpr, 0, 0, dpr, 0, 0); if (!fluss) return;
    // Gleichmäßig über die Kugel verteilt, sonst drängten sich die Teilchen an den Polen. Wo es keine Werte gibt, wird neu gelost.
    const neu = (): Punkt => { let o: Punkt = [0, 0]; for (let i = 0; i < 12; i++) { o = [Math.random() * 360 - 180, (Math.asin(Math.random() * 1.98 - 0.99) * 180) / Math.PI]; if (fluss(...o)) break; } return o; };
    const schritt = ([lon, lat]: Punkt, k: number): Punkt | null => { const v = fluss(lon, lat); return v && [lon + (v[0] * k) / Math.max(0.15, Math.cos((lat * Math.PI) / 180)), lat + v[1] * k]; };
    if (wenigBewegung()) {
      x.strokeStyle = x.fillStyle = farbe; x.lineWidth = 1.1;
      for (let lat = -80; lat <= 80; lat += 8) for (let lon = -176; lon < 180; lon += 9 / Math.max(0.3, Math.cos((lat * Math.PI) / 180))) {
        let o: Punkt | null = [lon, lat]; const q: [number, number][] = []; for (let i = 0; i < 10; i++) { if (!o || Math.abs(o[0]) > 179 || Math.abs(o[1]) > 86) break; q.push(p(o)!); o = schritt(o, grad * 1.8); }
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
      for (const q of teile) { const a = q.o, z = schritt(a, grad); if (!z || ++q.alter > 90 || Math.abs(z[0]) > 180 || Math.abs(z[1]) > 88) { q.o = neu(); q.alter = 0; continue; } x.moveTo(...p(a)!); x.lineTo(...p(z)!); q.o = z; }
      x.stroke();
    };
    bild = requestAnimationFrame(male); return () => { cancelAnimationFrame(bild); seh.disconnect(); };
  }, [fluss, p, farbe, grad, ruhig, B, H, dpr]);
  return <canvas ref={flaeche} />;
}
