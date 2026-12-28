import type { Punkt } from '../geo/geodaesie';
import type { Zeichner } from './Weltbild';

const RAND = 'rgb(7 22 28 / 0.9)';
/** Punkte mit Namen. Jeder Name weicht aus, bis er weder andere Namen noch Punkte verdeckt. Findet sich kein Platz, bleibt nur der Punkt. */
export function beschrifte(z: Zeichner, liste: { ort: Punkt; name: string; farbe: string }[]) {
  const { x } = z, punkte = liste.flatMap((s) => { const p = z.ort(s.ort); return p ? [{ s, p }] : []; }), belegt = punkte.map(({ p }) => [p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5]);
  x.font = '600 13px "Archivo Variable", sans-serif'; x.lineJoin = 'round'; x.textAlign = 'left';
  for (const { s, p } of punkte) { x.beginPath(); x.arc(p[0], p[1], 3.6, 0, 7); x.fillStyle = s.farbe; x.fill(); x.strokeStyle = RAND; x.lineWidth = 1.5; x.stroke(); }
  for (const { s, p } of punkte) {
    const b = x.measureText(s.name).width, orte = [[8, 4], [-b - 8, 4], [-b / 2, -10], [-b / 2, 19], [8, -9], [8, 17], [-b - 8, -9], [-b - 8, 17]].map(([dx, dy]) => [p[0] + dx, p[1] + dy]);
    const frei = orte.find(([l, u]) => l > 4 && l + b < z.B - 4 && !belegt.some(([l2, o2, r2, u2]) => l < r2 + 2 && l + b > l2 - 2 && u - 11 < u2 && u + 3 > o2)); if (!frei) continue;
    belegt.push([frei[0], frei[1] - 11, frei[0] + b, frei[1] + 3]); x.strokeStyle = RAND; x.lineWidth = 4; x.strokeText(s.name, frei[0], frei[1]); x.fillStyle = '#ffffff'; x.fillText(s.name, frei[0], frei[1]);
  }
}
