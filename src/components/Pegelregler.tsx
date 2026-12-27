import { useId } from 'react';
import { ganz, NBSP } from '../geo/format';
import { HOECHST, PEGELSTAENDE, TIEFST, pegelVon, reglerVon } from '../globus/pegel';

export const pegelText = (m: number) => (m === 0 ? 'wie heute' : m <= TIEFST ? 'kein Wasser' : `${m > 0 ? '+' : ''}${ganz(m)}${NBSP}m`);
/** Meeresspiegel mit Marken. Die Skala ist unten gestaucht, deshalb stehen die Marken nicht im gleichen Abstand. */
export function Pegelregler({ pegel, setze, marken = true }: { pegel: number; setze: (m: number) => void; marken?: boolean }) {
  const id = useId();
  return (
    <div className="regler pegel">
      <label htmlFor={id}>Meeresspiegel <output>{pegelText(pegel)}</output></label>
      <input id={id} type="range" min={-100} max={HOECHST} step={1} value={reglerVon(pegel)} aria-valuetext={pegelText(pegel)} onChange={(e) => setze(pegelVon(Number(e.target.value)))} />
      {marken && <div className="reihe">{PEGELSTAENDE.map((p) => <button key={p.m} type="button" className="knopf klein" aria-pressed={pegel === p.m} onClick={() => setze(p.m)}>{p.name}</button>)}</div>}
      <span className="nur-vorlesen">Von {ganz(TIEFST)} bis +{HOECHST} Meter</span>
    </div>
  );
}
