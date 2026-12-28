import type { PointerEvent } from 'react';
import { AELTESTE, SCHRITT, einheitenBei, type Einheit } from './daten';

/** Schwarz oder Weiß, je nachdem, was auf der Farbe mehr Kontrast hat. So sind es immer mindestens 4,5 zu 1. */
export const schriftAuf = (f: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(f.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff'; };
export const vorText = (ma: number) => (ma ? `vor ${ma.toLocaleString('de-DE')} Millionen Jahren` : 'heute');
/** Band aus Zeitabschnitten, maßstäblich von `von` (links) bis heute (rechts). Passt ein Name nicht, rutscht er in die zweite, verdeckte Zeile. */
export const Zeitband = ({ einheiten, von }: { einheiten: Einheit[]; von: number }) => (
  <div className="zeitband" aria-hidden="true">{einheiten.filter((e) => e.bis < von).map((e) => { const b = ((Math.min(von, e.von) - e.bis) / von) * 100; return <span key={e.id} title={e.name} style={{ width: `${b}%`, background: e.farbe, color: schriftAuf(e.farbe) }}>{e.name}</span>; })}</div>
);
export function Zeitleiste({ ma, setze, einheiten }: { ma: number; setze: (ma: number) => void; einheiten: Einheit[] }) {
  const rang = (r: string) => einheiten.filter((e) => e.rang === r && e.bis < AELTESTE), jetzt = einheitenBei(einheiten, ma).find((e) => e.rang === 'periode');
  const klick = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setze(Math.min(AELTESTE, Math.max(0, Math.round(((1 - (e.clientX - r.left) / r.width) * AELTESTE) / SCHRITT) * SCHRITT))); };
  return (
    <div className="zeitleiste">
      <input type="range" min={0} max={AELTESTE} step={SCHRITT} value={AELTESTE - ma} aria-label="Zeitpunkt" aria-valuetext={`${vorText(ma)}${jetzt ? `, ${jetzt.name}` : ''}`} onChange={(e) => setze(AELTESTE - Number(e.target.value))} />
      <div className="zeitbaender" onPointerDown={klick}><Zeitband einheiten={rang('periode')} von={AELTESTE} /><Zeitband einheiten={rang('aera')} von={AELTESTE} /><i className="zeitzeiger" style={{ left: `${(1 - ma / AELTESTE) * 100}%` }} aria-hidden="true" /></div>
      <div className="zeitskala" aria-hidden="true">{[500, 400, 300, 200, 100, 0].map((t) => <span key={t} style={{ left: `${(1 - t / AELTESTE) * 100}%` }}>{t || 'heute'}</span>)}</div>
    </div>
  );
}
