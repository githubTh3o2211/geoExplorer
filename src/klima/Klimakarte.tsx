import { useCallback, useEffect, useRef, useState } from 'react';
import { mesh } from 'topojson-client';
import { useNutzer, wenigBewegung } from '../app/store';
import type { Punkt } from '../geo/geodaesie';
import { ladeStaatenGrob } from '../geo/staaten';
import { Weltbild, rgb, type Bildmass, type Maler } from '../karte/Weltbild';
import type { Marke } from '../karte/marke';
import { OHNE, feldBei, ladeMonat, ladeWind, zelle, type Wind } from './daten';
import { FELDER, klasse, type Feld } from './farben';

const KEIN_WERT = 0x3a4a50;
export function Klimakarte({ feld, monat, mitWind, marken, onWahl, onZeiger }: { feld: Feld; monat: number; mitWind: boolean; marken: Marke[]; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const [wind, setWind] = useState<Wind | null>(null);
  const lade = useCallback(async (): Promise<Maler> => {
    const [topo, w] = await Promise.all([ladeStaatenGrob(), feld === 'druck' ? ladeWind(monat) : ladeMonat(feld, monat)]), kl = FELDER[feld].klassen(monat === 0), farben = kl.map((k) => rgb(k.farbe)), teiler = feld === 'p' && monat === 0 ? 1 : 10;
    const innen = mesh(topo, topo.objects.staaten, (a, z) => a !== z), kueste = mesh(topo, topo.objects.staaten, (a, z) => a === z);
    return (z) => {
      z.raster((lon, lat) => { const v = 'druck' in w ? feldBei(w.druck, lon, lat) : w.werte[zelle(lon, lat)]; return v === OHNE ? KEIN_WERT : farben[klasse(kl, v / teiler)]; });
      z.linie(innen, 'rgb(7 22 28 / 0.35)', 0.6); z.linie(kueste, 'rgb(7 22 28 / 0.9)', 1); z.netz(); return `${feld}-${monat}`;
    };
  }, [feld, monat]);
  useEffect(() => { let an = true; if (!mitWind) { setWind(null); return; } ladeWind(monat).then((w) => { if (an) setWind(w); }, (e: unknown) => console.error(e)); return () => { an = false; }; }, [mitWind, monat]);
  return <Weltbild name={FELDER[feld].name} lade={lade} marken={marken} onWahl={onWahl} onZeiger={onZeiger} was="Die Klimadaten">{(m) => <Stroemung mass={m} wind={wind} farbe={feld === 'p' ? '#e0246e' : '#0b1c24'} />}</Weltbild>;
}

/** Strömung als Teilchen. Wer weniger Bewegung wünscht, sieht stehende Bahnen mit Pfeilspitze. */
function Stroemung({ mass, wind, farbe }: { mass: Bildmass; wind: Wind | null; farbe: string }) {
  const flaeche = useRef<HTMLCanvasElement>(null), { ruhig } = useNutzer(), { p, B, H, dpr } = mass;
  useEffect(() => {
    const c = flaeche.current; if (!c) return; c.width = Math.round(B * dpr); c.height = Math.round(H * dpr); const x = c.getContext('2d')!; x.setTransform(dpr, 0, 0, dpr, 0, 0); if (!wind) return;
    // Gleichmäßig über die Kugel verteilt, sonst drängten sich die Teilchen an den Polen
    const neu = (): Punkt => [Math.random() * 360 - 180, (Math.asin(Math.random() * 1.98 - 0.99) * 180) / Math.PI];
    const schritt = ([lon, lat]: Punkt, k: number): Punkt => [lon + (feldBei(wind.u, lon, lat) / 100) * k / Math.max(0.15, Math.cos((lat * Math.PI) / 180)), lat + (feldBei(wind.v, lon, lat) / 100) * k];
    if (wenigBewegung()) {
      x.strokeStyle = x.fillStyle = farbe; x.lineWidth = 1.1;
      for (let lat = -80; lat <= 80; lat += 8) for (let lon = -176; lon < 180; lon += 9 / Math.max(0.3, Math.cos((lat * Math.PI) / 180))) {
        let o: Punkt = [lon, lat]; const q: [number, number][] = []; for (let i = 0; i < 10; i++) { if (Math.abs(o[0]) > 179 || Math.abs(o[1]) > 86) break; q.push(p(o)!); o = schritt(o, 0.09); }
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
      for (const q of teile) { const a = q.o, z = schritt(a, 0.05); if (++q.alter > 90 || Math.abs(z[0]) > 180 || Math.abs(z[1]) > 88) { q.o = neu(); q.alter = 0; continue; } x.moveTo(...p(a)!); x.lineTo(...p(z)!); q.o = z; }
      x.stroke();
    };
    bild = requestAnimationFrame(male); return () => { cancelAnimationFrame(bild); seh.disconnect(); };
  }, [wind, p, farbe, ruhig, B, H, dpr]);
  return <canvas ref={flaeche} />;
}
