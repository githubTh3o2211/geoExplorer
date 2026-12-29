import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Lade } from '../components/Bausteine';
import { strecke } from '../geo/format';
import type { Punkt } from '../geo/geodaesie';
import type { Marke } from '../karte/marke';
import { B, H, STUFEN, hoehenlinien, lage, leiste, stufe, type Art, type Blatt, type Lage } from './blatt';
import { NUTZUNGSFARBEN, ZEICHENTEXT, type Blattdaten, type Zeichen } from './daten';

const OHNE = '#dedbd0', TINTE = '#23323a', BRAUN = '#7d4a24', BLAU = '#2f7fae', PAPIER = '#fbfaf4', rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), STUFENRGB = STUFEN.map((s) => rgb(s[1])), PAPIERRGB = rgb(PAPIER);
/** Abstand der Gradnetzlinien in Minuten, so dass mehrere Linien ins Blatt passen */
const gradzahl = (v: number, h: string) => `${Math.floor(v + 1e-6)}° ${String(Math.round((v * 60) % 60) % 60).padStart(2, '0')}′ ${h}`;
const netzweite = (km: number) => (km > 40 ? 15 : 2);

function male(c: CanvasRenderingContext2D, d: Blattdaten, blatt: Blatt, art: Art, lagen: Set<Lage>, linien: Map<number, number[]>, abstand: number) {
  const bild = c.createImageData(B, H), p = bild.data, h = d.hoehen, je = lage(blatt).m, schummer = lagen.has('schummer'), kraft = blatt.z === 9 ? 5 : 2.2;
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const i = y * B + x, f = art === 'hoehen' ? STUFENRGB[stufe(h[i])] : PAPIERRGB; let l = 1;
    // Licht aus Nordwesten, wie auf Karten üblich
    if (schummer) { const dx = (h[y * B + Math.min(B - 1, x + 1)] - h[y * B + Math.max(0, x - 1)]) / (2 * je), dy = (h[Math.min(H - 1, y + 1) * B + x] - h[Math.max(0, y - 1) * B + x]) / (2 * je); l = Math.max(0.55, Math.min(1.05, 1 + (dx + dy) * kraft * 0.5)); }
    p[i * 4] = f[0] * l; p[i * 4 + 1] = f[1] * l; p[i * 4 + 2] = f[2] * l; p[i * 4 + 3] = 255;
  }
  c.putImageData(bild, 0, 0); c.lineCap = 'round'; c.lineJoin = 'round';
  if (art === 'nutzung') { c.globalAlpha = 0.78; for (const f of d.nutzung) { c.fillStyle = NUTZUNGSFARBEN[f.art]?.[1] ?? '#999'; c.fill(f.pfad, 'evenodd'); } c.globalAlpha = 1; }
  if (lagen.has('linien')) for (const [m, l] of linien) { const zaehl = m % (abstand * 5) === 0; c.strokeStyle = BRAUN; c.globalAlpha = zaehl ? 0.95 : 0.6; c.lineWidth = zaehl ? 1.7 : 0.8; c.beginPath(); for (let i = 0; i < l.length; i += 4) { c.moveTo(l[i], l[i + 1]); c.lineTo(l[i + 2], l[i + 3]); } c.stroke(); }
  c.globalAlpha = 1;
  if (lagen.has('gewaesser')) { c.strokeStyle = BLAU; for (const f of d.fluesse) { c.lineWidth = blatt.z === 9 ? 0.8 + f.breit * 0.9 : 1.6 + f.breit * 2; c.stroke(f.pfad); } c.fillStyle = '#7fbfdd'; c.lineWidth = 1; for (const s of d.seen) { c.fill(s.pfad, 'evenodd'); c.stroke(s.pfad); } }
  // Die Bodennutzung liegt nur für das Saarland vollständig vor. Der Rest wird abgedeckt, damit er nicht wie Feld aussieht.
  const nutzung = art === 'nutzung'; if (blatt.id === 'saarland' || nutzung) { const maske = new OffscreenCanvas(B, H).getContext('2d')!; maske.fillStyle = nutzung ? OHNE : PAPIER; maske.fillRect(0, 0, B, H); maske.globalCompositeOperation = 'destination-out'; for (const f of d.land) { maske.fill(f); maske.lineWidth = 1; maske.stroke(f); } c.globalAlpha = nutzung ? 1 : 0.62; c.drawImage(maske.canvas, 0, 0); c.globalAlpha = 1; }
}
/** Zahlen an den Zählkurven, mit Abstand zueinander und in Richtung der Linie gedreht */
function zahlenAn(linien: Map<number, number[]>, abstand: number, g: number) {
  const aus: { m: number; x: number; y: number; w: number }[] = [];
  for (const [m, l] of linien) { if (m % (abstand * 5)) continue; let n = 0; for (let i = 0; i < l.length && n < 4; i += 4) { const x = l[i], y = l[i + 1]; if (x < 60 || y < 40 || x > B - 60 || y > H - 40 || aus.some((a) => Math.hypot(a.x - x, a.y - y) < 150 * Math.max(1, g / 14))) continue; let w = (Math.atan2(l[i + 3] - y, l[i + 2] - x) * 180) / Math.PI; if (w > 90) w -= 180; if (w < -90) w += 180; aus.push({ m, x, y, w }); n++; } }
  return aus;
}
/** Setzt Namen der Reihe nach vom größten Ort zum kleinsten. Wo kein Platz bleibt, steht nur das Zeichen. */
export function beschrifte(zeichen: { name: string; x: number; y: number }[], g: number, fluesse: { name: string; punkte: Punkt[] }[] = []) {
  const belegt: [number, number, number, number][] = [], frei = (r: [number, number, number, number]) => r[0] > 4 && r[2] < B - 4 && r[1] > 4 && r[3] < H - 4 && belegt.every((b) => r[2] < b[0] || r[0] > b[2] || r[3] < b[1] || r[1] > b[3]);
  for (const z of zeichen) belegt.push([z.x - 5, z.y - 5, z.x + 5, z.y + 5]);
  const orte = zeichen.map((z) => { const b = z.name.length * g * 0.56, a = g * 0.72 + 4; for (const [x, y, anker] of [[z.x + a, z.y + g * 0.35, 'start'], [z.x - a, z.y + g * 0.35, 'end'], [z.x, z.y - a, 'middle'], [z.x, z.y + a + g * 0.75, 'middle']] as const) { const l = anker === 'start' ? x : anker === 'end' ? x - b : x - b / 2, r: [number, number, number, number] = [l - 2, y - g * 0.85, l + b + 2, y + g * 0.3]; if (frei(r)) { belegt.push(r); return { x, y, anker }; } } return null; });
  // Flussnamen kommen zuletzt und rücken so lange am Lauf entlang, bis sie frei stehen.
  const namen = fluesse.flatMap(({ name, punkte }) => { const b = name.length * g * 0.62; for (const k of [0.4, 0.55, 0.25, 0.7, 0.1, 0.85]) { const [x, y] = punkte[Math.floor(punkte.length * k)], r: [number, number, number, number] = [x - b / 2 - 2, y - g * 1.3, x + b / 2 + 2, y]; if (frei(r)) { belegt.push(r); return [{ name, x, y }]; } } return []; });
  return { orte, namen };
}
const Signatur = ({ art, x, y, g }: { art: Zeichen['art']; x: number; y: number; g: number }) => { const r = g * 0.42; return art === 'berg' ? <path d={`M${x} ${y - r}L${x + r} ${y + r * 0.8}H${x - r}Z`} fill={BRAUN} stroke={PAPIER} strokeWidth="1" /> : art === 'stadt' ? <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="#c9302c" stroke={TINTE} strokeWidth="1.4" /> : <circle cx={x} cy={y} r={art === 'mittel' ? r : art === 'klein' ? r * 0.78 : r * 0.5} fill={art === 'mittel' ? '#c9302c' : art === 'klein' ? PAPIER : TINTE} stroke={TINTE} strokeWidth="1.4" />; };

/** Ein Kartenblatt wie auf Papier. Die Farben bleiben in beiden Darstellungen gleich. */
export function Kartenblatt({ blatt, daten, fehler, art, lagen, abstand, marken, stelle, onWahl, onBreite }: { blatt: Blatt; daten: Blattdaten | null; fehler: boolean; art: Art; lagen: Set<Lage>; abstand: number; marken: Marke[]; /** Punkt, der im Profil abgelesen wird */ stelle: Punkt | null; onWahl: (o: Punkt) => void; onBreite: (b: number) => void }) {
  const flaeche = useRef<HTMLCanvasElement>(null), rahmen = useRef<HTMLDivElement>(null), [breite, setBreite] = useState(B), { m, zuBild, vonBild } = lage(blatt), je = B / breite, g = Math.min(26, 13.5 * je);
  useEffect(() => { const r = new ResizeObserver(([e]) => { const b = Math.max(200, Math.round(e.contentRect.width)); setBreite(b); onBreite(b); }); r.observe(rahmen.current!); return () => r.disconnect(); }, [onBreite]);
  const linien = useMemo(() => (daten ? hoehenlinien(daten.hoehen, B, abstand) : new Map<number, number[]>()), [daten, abstand]), schluessel = [...lagen].join();
  useEffect(() => { flaeche.current?.removeAttribute('data-bereit'); const c = flaeche.current?.getContext('2d'); if (c && daten) { male(c, daten, blatt, art, new Set(schluessel.split(',') as Lage[]), linien, abstand); flaeche.current!.setAttribute('data-bereit', 'ja'); } }, [daten, blatt, art, schluessel, linien, abstand]);
  const { orte, fluesse } = useMemo(() => {
    if (!daten) return { orte: [], fluesse: [] };
    const z = daten.zeichen.map((o) => { const [x, y] = zuBild(o.p); return { ...o, x, y, name: o.art === 'berg' ? `${o.name} ${o.m}` : o.name }; }), laeufe = new Map<string, Punkt[]>();
    for (const f of daten.fluesse) if (f.name) { const l = f.punkte.flat().filter(([x, y]) => x > 60 && x < B - 60 && y > 30 && y < H - 30); if (l.length > 5 && l.length > (laeufe.get(f.name)?.length ?? 0)) laeufe.set(f.name, l); }
    const t = beschrifte(z, g, [...laeufe].map(([name, punkte]) => ({ name, punkte }))); return { orte: z.map((o, i) => ({ ...o, schrift: t.orte[i] })), fluesse: t.namen };
  }, [daten, blatt.id, g]), zahlen = useMemo(() => zahlenAn(linien, abstand, g), [linien, abstand, g]);
  const klick = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); onWahl(vonBild([((e.clientX - r.left) / r.width) * B, ((e.clientY - r.top) / r.height) * H])); };
  const weite = netzweite(blatt.km), [w, n] = vonBild([0, 0]), [o, s] = vonBild([B, H]), schritte = (a: number, b: number) => { const l: number[] = []; for (let k = Math.ceil((a * 60) / weite); k * weite <= b * 60; k++) l.push((k * weite) / 60); return l; };
  const skala = leiste(m * je, Math.min(170, breite * 0.36)), pm = marken.map((x) => zuBild(x.ort)), da = new Set(daten?.zeichen.map((z) => z.art)), hell = { paintOrder: 'stroke', stroke: PAPIER, strokeWidth: 3.2 * Math.sqrt(je), strokeLinejoin: 'round' as const };
  return (
    <figure className="blatt" aria-label={`Kartenblatt: ${blatt.titel}`}>
      <figcaption><strong>{blatt.titel}</strong>{lagen.has('nord') && <svg viewBox="0 0 24 34" role="img" aria-label="Nordpfeil: Norden ist oben"><path d="M12 11 18.5 32 12 27.5 5.5 32Z" fill={TINTE} /><text x="12" y="9" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={TINTE}>N</text></svg>}</figcaption>
      <div className="blatt-karte" ref={rahmen} onPointerUp={klick}>
        <canvas ref={flaeche} width={B} height={H} role="img" aria-label={`Karte: ${blatt.titel}`} />
        {!daten && <div className="blatt-lade"><Lade fehler={fehler} was="Höhendaten" /></div>}
        <svg viewBox={`0 0 ${B} ${H}`} aria-hidden="true" fontSize={g}>
          {lagen.has('netz') && <g stroke={TINTE} strokeWidth="0.9" strokeDasharray="7 5" opacity="0.8">{schritte(w, o).map((l) => { const x = zuBild([l, blatt.mitte[1]])[0]; return <line key={l} x1={x} x2={x} y1="0" y2={H} />; })}{schritte(s, n).map((l) => { const y = zuBild([blatt.mitte[0], l])[1]; return <line key={l} y1={y} y2={y} x1="0" x2={B} />; })}</g>}
          {lagen.has('linien') && zahlen.map((z, i) => <text key={i} transform={`translate(${z.x} ${z.y}) rotate(${z.w})`} textAnchor="middle" dy={g * 0.3} fontSize={g * 0.85} fill={BRAUN} {...hell}>{z.m}</text>)}
          {lagen.has('gewaesser') && fluesse.map((f) => <text key={f.name} x={f.x} y={f.y} dy={-g * 0.4} fill="#1d5f88" fontStyle="italic" {...hell}>{f.name}</text>)}
          {lagen.has('orte') && <>{orte.map((o) => <Signatur key={`${o.art}${o.name}${o.x}`} art={o.art} x={o.x} y={o.y} g={g} />)}{orte.map((o) => o.schrift && <text key={`${o.art}${o.name}${o.x}`} x={o.schrift.x} y={o.schrift.y} textAnchor={o.schrift.anker} fill={o.art === 'berg' ? '#5d3415' : TINTE} fontWeight={o.art === 'stadt' ? 700 : o.art === 'mittel' ? 600 : 500} {...hell}>{o.name}</text>)}</>}
          {lagen.has('netz') && <g fontSize={g * 0.85} fill={TINTE} {...hell}>{schritte(w, o).map((l) => <text key={l} x={zuBild([l, blatt.mitte[1]])[0] + 4} y={H - 6}>{gradzahl(l, 'O')}</text>)}{schritte(s, n).map((l) => <text key={l} x="5" y={zuBild([blatt.mitte[0], l])[1] - 4}>{gradzahl(l, 'N')}</text>)}</g>}
          {pm.length === 2 && <line x1={pm[0][0]} y1={pm[0][1]} x2={pm[1][0]} y2={pm[1][1]} stroke="#b3123f" strokeWidth={2.4 * Math.sqrt(je)} strokeDasharray={`${9 * je} ${4 * je}`} />}
          {pm.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={g * 0.72} fill="#b3123f" stroke={PAPIER} strokeWidth="2" /><text x={x} y={y} dy={g * 0.34} textAnchor="middle" fontWeight="700" fontSize={g * 0.92} fill="#fff">{'AB'[i]}</text></g>)}
          {stelle && (() => { const [x, y] = zuBild(stelle); return <circle cx={x} cy={y} r={g * 0.45} fill="#fff" stroke="#b3123f" strokeWidth="3" />; })()}
        </svg>
      </div>
      {(lagen.has('legende') || lagen.has('massstab')) && <div className="blatt-fuss">
        {lagen.has('legende') && <ul aria-label="Legende">
          {art === 'hoehen' && STUFEN.map(([von, f], i) => <li key={f}><i style={{ background: f }} />{i === 0 ? `unter ${STUFEN[1][0]} m` : i === STUFEN.length - 1 ? `über ${von} m` : `${von} bis ${STUFEN[i + 1][0]} m`}</li>)}
          {art === 'nutzung' && <>{Object.values(NUTZUNGSFARBEN).map(([t, f]) => <li key={t}><i style={{ background: f }} />{t}</li>)}<li><i style={{ background: PAPIER }} />Felder, Wiesen, Sonstiges</li><li><i style={{ background: OHNE }} />Außerhalb des Saarlands, ohne Daten</li></>}
          {lagen.has('linien') && <li><svg viewBox="0 0 28 14"><path d="M1 10C9 2 18 13 27 4" fill="none" stroke={BRAUN} strokeWidth="1.5" /></svg>Höhenlinie, alle {abstand} m, jede fünfte dicker</li>}
          {lagen.has('gewaesser') && <li><svg viewBox="0 0 28 14"><path d="M1 10C9 2 18 13 27 4" fill="none" stroke={BLAU} strokeWidth="3" /></svg>Fluss, Bach, See</li>}
          {lagen.has('orte') && (Object.keys(ZEICHENTEXT) as Zeichen['art'][]).filter((a) => da.has(a)).map((a) => <li key={a}><svg viewBox="0 0 28 14"><Signatur art={a} x={14} y={7} g={13} /></svg>{ZEICHENTEXT[a]}</li>)}
          {lagen.has('netz') && <li><svg viewBox="0 0 28 14"><path d="M1 7H27" stroke={TINTE} strokeDasharray="5 3" /></svg>Gradnetz, alle {weite} Minuten</li>}
        </ul>}
        {lagen.has('massstab') && <div className="blatt-leiste" role="img" aria-label={`Maßstabsleiste: ${strecke(skala.meter)}`}><svg width={skala.breite + 2} height="12"><path d={`M1 2V10H${skala.breite + 1}V2M${skala.breite / 2 + 1} 5V10`} fill="none" stroke={TINTE} strokeWidth="1.6" /></svg><span style={{ width: skala.breite + 2 }}><b>0</b><b>{strecke(skala.meter)}</b></span></div>}
      </div>}
    </figure>
  );
}
