import { useId } from 'react';
import { aendere, useNutzer } from '../app/store';
import { BILDUNG, type Bildung } from './aufgaben';

/** Bildungsstufe. Sie bestimmt die Aufgaben und stellt zugleich die Texte auf einfach oder ausführlich. */
export function Stufenknoepfe() {
  const { bildung } = useNutzer(), name = useId();
  return <fieldset className="stufen"><legend>Stufe</legend>{([1, 2, 3, 4] as Bildung[]).map((b) => <label key={b}><input type="radio" name={name} checked={b === bildung} onChange={() => aendere({ bildung: b, stufe: b === 1 ? 'einfach' : 'ausfuehrlich' })} /><span>{BILDUNG[b]}</span></label>)}</fieldset>;
}
