import { koordinaten, type Punkt } from '../geo/geodaesie';

/** Ein benannter Ort, so wie er in der Adresse steht: „7.09,49.56,Bostalsee“ */
export interface Marke { ort: Punkt; name: string }
export const liesMarke = (s: string | null): Marke | null => { const m = /^(-?[\d.]+),(-?[\d.]+)(?:,(.*))?$/s.exec(s ?? ''); if (!m) return null; const lon = Number(m[1]), lat = Number(m[2]); return Math.abs(lon) <= 180 && Math.abs(lat) <= 90 ? { ort: [lon, lat], name: (m[3] || koordinaten([lon, lat])).slice(0, 60) } : null; };
export const alsText = (o: Punkt, name = '') => `${o[0].toFixed(2)},${o[1].toFixed(2)}${name && `,${name}`}`;
