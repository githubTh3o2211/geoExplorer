import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { NichtGefunden } from '../app/App';
import { aendere, useNutzer } from '../app/store';
import { Flagge, Klimaanteile, Koerper, Lade, QuellenLink, useDaten, useTitel } from '../components/Bausteine';
import { Lagekarte } from '../components/Lagekarte';
import { kontinente } from '../content';
import { istStaat, ladeLaender, summe, type Land } from '../content/laender';
import type { Kontinent as KontinentDaten } from '../content/schema';
import { NBSP, gross, meter, zahl } from '../geo/format';

const TEILE = [['lage', 'Lage'], ['landschaft', 'Landschaften und Gebirge'], ['gewaesser', 'Flüsse und Seen'], ['klima', 'Klima'], ['leben', 'Vegetation und Tierwelt'], ['wirtschaft', 'Wirtschaft und Rohstoffe'], ['kultur', 'Menschen und Kultur'], ['gliederung', 'Politische Gliederung']] as const;
export default function Kontinent() {
  const { id } = useParams(), k = kontinente.find((x) => x.id === id); useTitel(k?.name ?? 'Kontinent');
  return k ? <Seite key={k.id} k={k} /> : <NichtGefunden />;
}
function Seite({ k }: { k: KontinentDaten }) {
  const { daten, fehler } = useDaten(ladeLaender), { stufe } = useNutzer(), laender = useMemo(() => daten?.laender.filter((l) => l.kontinent === k.id) ?? [], [daten, k.id]), staaten = laender.filter(istStaat), gebiete = laender.filter((l) => !istStaat(l));
  const gewaehlt = useMemo(() => new Set(laender.map((l) => l.id)), [laender]), d = daten?.kontinente[k.id], b = summe(laender, 'bev'), wirtschaft = summe(laender, 'bip'), einfach = stufe === 'einfach';
  const mitte = useMemo((): [number, number] => [k.blick[0], k.blick[1]], [k]);
  const liste = (l: Land[]) => <ul className="nachbarn">{[...l].sort((x, y) => x.name.localeCompare(y.name, 'de')).map((x) => <li key={x.id}><Link to={`/land/${x.id}`}><Flagge land={x} />{x.name}</Link></li>)}</ul>;
  return (
    <div className="seite">
      <header className="land-kopf">
        <div>
          <h1>{k.name}</h1><p className="vorspann">{k.satz}</p>
          {d ? (
            <dl className="fakten">
              <dt>Landfläche</dt><dd>rund {gross(Math.round(d.flaeche / 1e5) * 1e5)}{NBSP}km²</dd>
              <dt>Bevölkerung</dt><dd>{b.wert ? `${gross(b.wert)} (Summe der Länder, ${b.von === b.bis ? b.bis : `${b.von} bis ${b.bis}`})` : 'keine ständige Bevölkerung'}</dd>
              {b.wert > 0 && <><dt>Dichte</dt><dd>{zahl(b.wert / d.flaeche)} Einwohner je km²{k.id === 'europa' && ', zu hoch, weil die ganze Bevölkerung Russlands mitzählt, die Fläche aber nur bis zum Ural'}{k.id === 'asien' && ', ohne die Bevölkerung im asiatischen Teil Russlands'}</dd></>}
              <dt>Mittlere Höhe</dt><dd>{meter(d.hoehe)}{k.id === 'antarktis' && ', mit dem Eis'}</dd>
              {wirtschaft.anzahl > 3 && <><dt>Wirtschaftsleistung</dt><dd>{gross(wirtschaft.wert, 'US-Dollar')} (Summe aus {wirtschaft.anzahl} Ländern, {wirtschaft.von} bis {wirtschaft.bis})</dd></>}
              {k.extreme.map((x) => <div key={x.was} style={{ display: 'contents' }}><dt>{x.was}</dt><dd>{x.wert}</dd></div>)}
            </dl>
          ) : <Lade fehler={fehler} was="Länderdaten" />}
          <div className="reihe"><Link className="knopf haupt" to={`/karte?ort=${k.blick.join(',')}`}>Auf der Karte ansehen</Link><button type="button" className="knopf" aria-pressed={einfach} onClick={() => aendere({ stufe: einfach ? 'ausfuehrlich' : 'einfach' })}>Einfach erklärt</button></div>
        </div>
        <Lagekarte mitte={mitte} gewaehlt={gewaehlt} name={k.name} umkreis={k.id === 'europa' ? 65 : 180} />
      </header>
      {einfach && <div className="lesetext hinweis" style={{ marginTop: '2rem' }}><p>{k.einfach}</p></div>}
      <Koerper key={stufe} teile={[
        ...TEILE.map(([f, titel]) => ({ id: f, titel, zu: einfach, inhalt: <div className="lesetext"><p>{k[f]}</p>{f === 'klima' && d && <><Klimaanteile anteile={d.klima} /><p className="leise">Flächenanteile der Klimazonen nach Köppen und Geiger, 1991 bis 2020. <QuellenLink id="koeppen" kurz="Quelle" /></p></>}</div> })),
        laender.length > 1 && { id: 'laender', titel: staaten.length ? 'Staaten' : 'Gebiete', inhalt: <div className="block">{staaten.length > 0 && liste(staaten)}{gebiete.length > 0 && <><h3>Abhängige und besondere Gebiete</h3>{liste(gebiete)}</>}</div> },
        { id: 'quellen', titel: 'Quellen', inhalt: <><ul className="quellen">{k.quellen.map((q) => <li key={q.url}><a href={q.url} target="_blank" rel="noreferrer">{q.titel}</a></li>)}</ul><p className="leise">Die Links führen ins Internet und werden erst beim Anklicken geöffnet. Fläche, mittlere Höhe und Klimaanteile sind aus <QuellenLink id="natural-earth" kurz="Natural Earth" /> und <QuellenLink id="etopo" kurz="ETOPO 2022" /> berechnet.</p></> },
      ]} />
    </div>
  );
}
