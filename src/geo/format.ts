const z = (max: number, min = 0) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: max, minimumFractionDigits: min });
const f0 = z(0), f1 = z(1), f2 = z(2), dollar = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
export const NBSP = '\u00a0';
export const ganz = (v: number) => f0.format(v).replace('-', '−');
/** Zahl mit sinnvoller Genauigkeit: kleine Werte mit Nachkommastellen, große ohne */
export const zahl = (v: number) => (Math.abs(v) >= 100 ? f0 : Math.abs(v) >= 10 ? f1 : f2).format(v).replace('-', '−');
const groesse = (v: number, wort: string, e: string) => { const z = zahl(v); return `${z}${NBSP}${wort}${/^[-−]?1$/.test(z) ? '' : wort.endsWith('e') ? 'n' : 'en'}${e}`; };
/** 83,5 Millionen, 1,42 Milliarden */
export function gross(v: number, einheit = ''): string {
  const a = Math.abs(v), e = einheit ? `${NBSP}${einheit}` : '';
  if (a >= 1e12) return groesse(v / 1e12, 'Billion', e);
  if (a >= 1e9) return groesse(v / 1e9, 'Milliarde', e);
  if (a >= 1e6) return groesse(v / 1e6, 'Million', e);
  return `${ganz(v)}${e}`;
}
/** Für grobe Schätzungen: auf zwei gültige Stellen gerundet, damit keine falsche Genauigkeit entsteht */
export const grob = (v: number) => gross(Number(v.toPrecision(2)));
export const kurzZahl = (v: number) => { const a = Math.abs(v); return a >= 1e12 ? `${zahl(v / 1e12)} Bio.` : a >= 1e9 ? `${zahl(v / 1e9)} Mrd.` : a >= 1e6 ? `${zahl(v / 1e6)} Mio.` : a >= 1e4 ? `${dollar.format(v / 1e3)} Tsd.` : zahl(v).replace('-', '−'); };
export const strecke = (m: number) => (m < 1000 ? `${ganz(m)}${NBSP}m` : `${m < 100_000 ? f1.format(m / 1000) : ganz(m / 1000)}${NBSP}km`);
export const flaechenmass = (m2: number) => (m2 < 1e6 ? `${m2 < 1e4 ? `${ganz(m2)}${NBSP}m²` : `${zahl(m2 / 1e4)}${NBSP}ha`}` : `${zahl(m2 / 1e6)}${NBSP}km²`);
export const meter = (m: number) => `${ganz(m)}${NBSP}m`;
const WINDROSE = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
/** Grad im Uhrzeigersinn von Norden als Wort */
export const himmelsrichtung = (grad: number) => WINDROSE[Math.round((((grad % 360) + 360) % 360) / 45) % 8];
export const hoehenText = (m: number) => (m < 0 ? `${ganz(-m)}${NBSP}m unter dem Meeresspiegel` : `${ganz(m)}${NBSP}m über dem Meeresspiegel`);
export const suchform = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’ʻ'‘.-]/g, ' ').replace(/\s+/g, ' ').trim();
