import { useMemo, useState, type PointerEvent } from 'react';
import { Linien, type Laengsachse } from '../components/Linien';
import { NBSP, ganz, zahl } from '../geo/format';
import { ERDRADIUS, SCHICHTEN, schichtBei, zustand, type Zustand } from './prem';

const KM: Laengsachse = { kopf: 'Tiefe', achse: (v) => `${ganz(v)} km`, wert: (v) => `${ganz(v)} km tief`, luecke: 60 };
const TIEFEN = [5, ...Array.from({ length: 127 }, (_, i) => (i + 1) * 50), ERDRADIUS];
const W = 34, M = 460, OBEN = 14, je = (M - OBEN * 2) / ERDRADIUS; // Halber Öffnungswinkel in Grad, Höhe des Bilds
const seg = (r: number) => { const w = (W * Math.PI) / 180; return [Math.sin(w) * r * je, Math.cos(w) * r * je]; };
const MITTE = seg(ERDRADIUS)[0] + 6, BODEN = M - OBEN;
/** Keil von der Oberfläche bis zum Mittelpunkt, maßstäblich. Eine Schicht reicht von Radius a bis b. */
const keil = (a: number, b: number) => { const [xa, ya] = seg(a), [xb, yb] = seg(b), f = (v: number) => v.toFixed(2); return `M${f(MITTE - xb)} ${f(BODEN - yb)}A${f(b * je)} ${f(b * je)} 0 0 1 ${f(MITTE + xb)} ${f(BODEN - yb)}L${f(MITTE + xa)} ${f(BODEN - ya)}A${f(a * je)} ${f(a * je)} 0 0 0 ${f(MITTE - xa)} ${f(BODEN - ya)}Z`; };

export function Erdaufbau() {
  const [tiefe, setTiefe] = useState(2891), s = schichtBei(tiefe), z = zustand(tiefe), r = ERDRADIUS - tiefe;
  const werte = useMemo(() => TIEFEN.map((t) => [t, zustand(t)] as const), []), reihe = (name: string, k: keyof Zustand) => ({ name, punkte: werte.map(([t, w]): [number, number] => [t, Math.round(w[k] * 100) / 100]) });
  const klick = (e: PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(), m = (MITTE * 2) / b.width, dx = (e.clientX - b.left) * m - MITTE, dy = BODEN - (e.clientY - b.top) * m; setTiefe(Math.round(Math.min(ERDRADIUS, Math.max(0, ERDRADIUS - Math.hypot(dx, dy) / je)))); };
  return (
    <>
      <div className="erdaufbau">
        <svg viewBox={`0 0 ${MITTE * 2} ${M}`} role="img" aria-label={`Maßstäblicher Schnitt von der Erdoberfläche bis zum Mittelpunkt. Markiert sind ${ganz(tiefe)} Kilometer Tiefe: ${s.name}.`} onPointerDown={klick}>
          {SCHICHTEN.map((l) => <path key={l.id} d={keil(ERDRADIUS - l.bis, ERDRADIUS - l.von)} fill={l.farbe} className={l === s ? 'gewaehlt' : ''} />)}
          <path d={`M${MITTE - seg(r)[0]} ${BODEN - seg(r)[1]}A${r * je} ${r * je} 0 0 1 ${MITTE + seg(r)[0]} ${BODEN - seg(r)[1]}`} className="tiefenlinie rand" /><path d={`M${MITTE - seg(r)[0]} ${BODEN - seg(r)[1]}A${r * je} ${r * je} 0 0 1 ${MITTE + seg(r)[0]} ${BODEN - seg(r)[1]}`} className="tiefenlinie" />
        </svg>
        <div className="erdaufbau-text">
          <div className="reihe" role="group" aria-label="Schicht wählen">{SCHICHTEN.map((l) => <button key={l.id} type="button" className="knopf klein" aria-pressed={l === s} onClick={() => setTiefe(Math.round((l.von + l.bis) / 2))}><i className="farbfeld" style={{ background: l.farbe }} aria-hidden="true" /> {l.name}</button>)}</div>
          <div className="regler"><label htmlFor="tiefe">Tiefe <output>{ganz(tiefe)}{NBSP}km</output></label><input id="tiefe" type="range" min={0} max={ERDRADIUS} value={tiefe} aria-valuetext={`${ganz(tiefe)} Kilometer, ${s.name}`} onChange={(e) => setTiefe(Number(e.target.value))} /></div>
          <div><h3>{s.name}</h3><p className="leise">{ganz(s.von)} bis {ganz(s.bis)}{NBSP}km Tiefe</p></div>
          <p>{s.text}</p>
          <dl className="fakten eng"><dt>Dichte</dt><dd>{zahl(z.dichte)}{NBSP}g/cm³</dd><dt>Druck</dt><dd>{z.druck < 0.1 ? 'unter 0,1' : zahl(z.druck)}{NBSP}Gigapascal{z.druck >= 1 && <span className="leise">, rund {ganz(Number((z.druck * 9869).toPrecision(2)))}-mal der Luftdruck am Boden</span>}</dd><dt>Schwerkraft</dt><dd>{zahl(z.schwere)}{NBSP}m/s²</dd><dt>P-Wellen</dt><dd>{zahl(z.vp)}{NBSP}km/s</dd><dt>S-Wellen</dt><dd>{z.vs ? `${zahl(z.vs)}${NBSP}km/s` : 'kommen in Flüssigkeit nicht voran'}</dd></dl>
        </div>
      </div>
      <div className="diagramme zwei">
        <Linien titel="Geschwindigkeit von Erdbebenwellen" einheit="in km/s" laengs={KM} reihen={[reihe('P-Wellen', 'vp'), reihe('S-Wellen', 'vs')]} />
        <Linien titel="Dichte" einheit="in g/cm³" laengs={KM} reihen={[reihe('Dichte', 'dichte')]} />
        <Linien titel="Druck" einheit="in Gigapascal" laengs={KM} reihen={[reihe('Druck', 'druck')]} />
        <Linien titel="Schwerkraft" einheit="in m/s²" laengs={KM} reihen={[reihe('Schwerkraft', 'schwere')]} />
      </div>
    </>
  );
}
