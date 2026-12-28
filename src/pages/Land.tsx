import { useCallback, useMemo } from 'react';
import { Link, useParams } from 'react-router';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { NichtGefunden } from '../app/App';
import { aendere, useNutzer } from '../app/store';
import { ALT_AB, Flagge, Klimaanteile, Koerper, Lade, QuellenLink, WerteTabelle, juengstes, useDaten, useTitel } from '../components/Bausteine';
import { Lagekarte } from '../components/Lagekarte';
import { Linien } from '../components/Linien';
import { quelle } from '../content';
import { wertText } from '../content/kennzahlen';
import { ART, KONTINENTNAME, ladeLaender, ladeReihen, type Kennzahl, type Land as LandDaten, type LaenderDaten, type Reihen } from '../content/laender';
import { NBSP, ganz, grob, gross, meter } from '../geo/format';
import { eigenschaften, ladeJson } from '../geo/raster';
import { kartenZiel, type Ort } from '../geo/suche';

interface Gebiet { id: string; name: string; typ: string | null; km2: number }
type GebieteTopo = Topology<{ gebiete: GeometryCollection<Gebiet> }>;
const ladeOrte = () => ladeJson<Ort[]>('karten/orte.json');

export default function Land() {
  const { id = '' } = useParams(), { daten, fehler } = useDaten(ladeLaender), land = daten?.laender.find((l) => l.id === id);
  useTitel(land?.name ?? 'Land');
  if (!daten) return <div className="seite"><h1>Land</h1><Lade fehler={fehler} was="Länderdaten" /></div>;
  return land ? <Seite key={land.id} land={land} daten={daten} /> : <NichtGefunden />;
}

function Seite({ land, daten }: { land: LandDaten; daten: LaenderDaten }) {
  const mitReihen = Object.values(land.werte).some((x) => x[2] !== 'f'), reihen = useDaten<Reihen>(useCallback(() => (mitReihen ? ladeReihen(land.id) : Promise.resolve({})), [land.id, mitReihen])), { vergleich } = useNutzer();
  const name = useMemo(() => new Map(daten.laender.map((l) => [l.id, l.name])), [daten]), gewaehlt = useMemo(() => new Set([land.id]), [land.id]), w = land.werte, dabei = vergleich.includes(land.id);
  const kurve = (k: Kennzahl, titel: string, einheit: string, abNull = true) => { const r = reihen.daten?.[k]; return r && r.length > 2 && <Linien reihen={[{ name: land.name, punkte: r }]} titel={titel} einheit={einheit} zeige={(v) => wertText(k, v)} abNull={abNull} />; };
  const alter = reihen.daten?.a0 && reihen.daten.a65 && reihen.daten.a15;
  const gebiete = daten.laender.filter((l) => l.zu === land.id), [w0, , o0] = land.rahmen, zoom = Math.min(7, Math.max(1.5, Math.log2(360 / Math.max(land.rahmen[3] - land.rahmen[1], (o0 - w0) * 0.55, 0.8)) + 0.3));
  const werteTeil = (keys: Kennzahl[]) => <WerteTabelle land={land} keys={keys} />;
  return (
    <div className="seite">
      <header className="land-kopf">
        <div>
          <div className="land-titel"><Flagge land={land} gross /><div><h1>{land.name}</h1><p className="leise">{land.region}, <Link to={`/kontinent/${land.kontinent}`}>{KONTINENTNAME[land.kontinent]}</Link></p></div></div>
          <dl className="fakten">
            <dt>Status</dt><dd>{ART[land.art]}{land.unSeit && ` seit ${land.unSeit}`}{land.zu && <>, gehört zu <Link to={`/land/${land.zu}`}>{name.get(land.zu)}</Link></>}</dd>
            {land.status && <><dt>Hinweis</dt><dd>{land.status}</dd></>}
            <dt>Hauptstadt</dt><dd>{land.hauptstadt.length ? land.hauptstadt.map((h, i) => <span key={h.name}>{i > 0 && ', '}{h.lon !== undefined ? <Link to={kartenZiel(h.lon, h.lat!, 7, h.name)}>{h.name}</Link> : h.name}</span>) : 'keine'}{land.hauptstadtHinweis && <span className="leise">. {land.hauptstadtHinweis}</span>}</dd>
            {w.bev && <><dt>Bevölkerung</dt><dd>{gross(w.bev[1])} ({w.bev[0]})</dd></>}
            {w.flaeche && <><dt>Fläche</dt><dd>{wertText('flaeche', w.flaeche[1])}</dd></>}
            {!!land.sprachen.length && <><dt>Amtssprachen</dt><dd>{land.sprachen.join(', ')}{land.sprachenHinweis && <span className="leise">. {land.sprachenHinweis}</span>}</dd></>}
            {!!land.waehrung.length && <><dt>Währung</dt><dd>{land.waehrung.join(', ')}</dd></>}
            {land.staatsform && <><dt>Staatsform</dt><dd>{land.staatsform}</dd></>}
          </dl>
          <div className="reihe">
            {land.id === 'DEU' && <><Link className="knopf haupt" to="/deutschland">Länder, Kreise und Gemeinden</Link><Link className="knopf" to="/saarland">Saarland</Link></>}
            <Link className={land.id === 'DEU' ? 'knopf' : 'knopf haupt'} to={`/karte?land=${land.id}&ort=${land.punkt[0].toFixed(2)},${land.punkt[1].toFixed(2)},${zoom.toFixed(1)}`}>Auf der Karte ansehen</Link>
            {dabei ? <Link className="knopf" to="/vergleich">Zum Vergleich</Link> : <button type="button" className="knopf" disabled={vergleich.length >= 5} title={vergleich.length >= 5 ? 'Im Vergleich sind schon fünf Länder' : undefined} onClick={() => aendere((n) => ({ vergleich: [...n.vergleich, land.id] }))}>Zum Vergleich hinzufügen</button>}
          </div>
        </div>
        <Lagekarte mitte={land.punkt} gewaehlt={gewaehlt} name={land.name} rahmen={land.rahmen} />
      </header>
      <Koerper teile={[
        { id: 'natur', titel: 'Lage und Natur', inhalt: (
          <div className="block">
            <dl className="fakten">
              {land.hoch && <><dt>Höchster Punkt</dt><dd>{land.hoch.name}, {meter(land.hoch.m)}</dd></>}
              {land.hoeheMittel !== undefined && <><dt>Mittlere Höhe</dt><dd>{meter(land.hoeheMittel)}, aus dem Höhenmodell berechnet</dd></>}
              <dt>Küstenlänge</dt><dd>{land.kueste === null ? 'keine Angabe' : land.kueste === 0 ? 'keine Küste' : `${ganz(land.kueste)}${NBSP}km. Der Wert hängt stark davon ab, wie fein gemessen wird.`}</dd>
              <dt>Landgrenzen</dt><dd>{land.nachbarn.length ? `${ganz(land.nachbarn.reduce((s, n) => s + n[1], 0))}${NBSP}km` : 'keine'}</dd>
            </dl>
            {!!land.nachbarn.length && <><h3>Nachbarn</h3><ul className="nachbarn">{[...land.nachbarn].sort((a, b) => b[1] - a[1]).map(([n, km]) => <li key={n}><Link to={`/land/${n}`}><Flagge land={daten.laender.find((l) => l.id === n) ?? { id: n, name: n }} />{name.get(n)}</Link> <span className="leise">{ganz(km)}{NBSP}km</span></li>)}</ul>{land.nachbarnHinweis && <p className="leise">{land.nachbarnHinweis}</p>}</>}
            {!!land.klima.length && <><h3>Klimazonen 1991 bis 2020</h3>{land.klimaPunkt && <p className="leise">Das Land ist kleiner als die Rasterzellen. Gezeigt ist die nächstgelegene Zelle.</p>}<Klimaanteile anteile={land.klima} /><p className="leise">Einteilung nach Köppen und Geiger, Modellergebnis auf einem Raster von 0,1 Grad. <QuellenLink id="koeppen" kurz="Quelle" /></p>{land.hauptstadt[0]?.lon !== undefined && <p><Link to={`/klima?a=${land.hauptstadt[0].lon},${land.hauptstadt[0].lat},${encodeURIComponent(land.hauptstadt[0].name)}`}>Klimadiagramm für {land.hauptstadt[0].name}</Link></p>}</>}
            {werteTeil(['wald', 'agrar', 'schutz'])}
          </div>) },
        { id: 'bevoelkerung', titel: 'Bevölkerung', inhalt: (
          <div className="block">
            {reihen.fehler && <Lade fehler was="Zeitreihen" />}
            <div className="diagramme">{kurve('bev', 'Bevölkerung', 'Einwohner')}{alter && <Linien titel="Altersaufbau" einheit="% der Bevölkerung" zeige={(v) => wertText('a0', v)} reihen={[{ name: 'unter 15', punkte: reihen.daten!.a0! }, { name: '15 bis 64', punkte: reihen.daten!.a15! }, { name: '65 und älter', punkte: reihen.daten!.a65! }]} />}{kurve('leben', 'Lebenserwartung', 'Jahre bei Geburt, Achse beginnt nicht bei null', false)}{kurve('kinder', 'Kinder je Frau', 'zusammengefasste Geburtenziffer')}</div>
            {werteTeil(['bev', 'wachstum', 'dichte', 'stadt', 'leben', 'kinder', 'geburten', 'sterbe', 'wander'])}
          </div>) },
        { id: 'staedte', titel: 'Städte', inhalt: <Staedte id={land.id} /> },
        { id: 'verwaltung', titel: 'Verwaltungsgliederung', zu: true, inhalt: <Gliederung id={land.id} /> },
        { id: 'wirtschaft', titel: 'Wirtschaft und Infrastruktur', inhalt: (
          <div className="block">
            <div className="diagramme">{kurve('bipk', 'Bruttoinlandsprodukt je Kopf', 'US-Dollar, nicht um Inflation bereinigt')}</div>
            {!!land.rohstoffe.length && <p className="lesetext"><span><strong>Rohstoffe und natürliche Grundlagen:</strong> {land.rohstoffe.join(', ')}. <span className="leise">Aufzählung des <QuellenLink id="factbook" />, ohne Angabe zu Mengen oder Abbau.</span></span></p>}
            {werteTeil(['bip', 'bipk', 'bipp', 'hdi', 'gini', 's1', 's2', 's3', 'renten', 'strom', 'internet'])}
          </div>) },
        { id: 'umwelt', titel: 'Umwelt', inhalt: <div className="block"><div className="diagramme">{kurve('co2', 'CO₂-Ausstoß je Kopf', 't im Jahr')}</div>{werteTeil(['co2', 'erneuerbar', 'pm25', 'wasser', 'stress', 'vorrat'])}</div> },
        gebiete.length > 0 && { id: 'gebiete', titel: 'Abhängige und besondere Gebiete', inhalt: <ul className="nachbarn">{gebiete.map((g) => <li key={g.id}><Link to={`/land/${g.id}`}><Flagge land={g} />{g.name}</Link></li>)}</ul> },
        { id: 'stand', titel: 'Datenstand und Lücken', zu: true, inhalt: (
          <div className="lesetext">
            <p>Jüngstes Bezugsjahr auf dieser Seite ist {juengstes(land)}. Die Weltbank hat ihre Werte zuletzt am {daten.stand.weltbank.split('-').reverse().map(Number).join('.')} aktualisiert. Werte, die mindestens {ALT_AB} Jahre älter sind als das jüngste, tragen den Hinweis „älterer Stand“. Verschiedene Jahre solltest du nicht direkt miteinander verrechnen.</p>
            <p>Hauptstadt, Sprachen, Währung und UN-Beitritt stammen aus <QuellenLink id="wikidata" kurz="Wikidata" />, Staatsform, Nachbarn, Küste und Rohstoffe aus dem <QuellenLink id="factbook" /> ({quelle.get('factbook')!.stand}), die Grenzen von <QuellenLink id="natural-earth" kurz="Natural Earth" />.</p>
            <p>Noch nicht enthalten sind Geschichte, Kultur und Tierwelt des Landes sowie Verkehrswege. Dafür gibt es bisher nur die Seite des <Link to={`/kontinent/${land.kontinent}`}>Kontinents</Link>.</p>
          </div>) },
      ]} />
    </div>
  );
}

function Staedte({ id }: { id: string }) {
  const { daten, fehler } = useDaten(ladeOrte), orte = useMemo(() => daten?.filter((o) => o[5] === id).sort((a, b) => b[3] - a[3]).slice(0, 15), [daten, id]);
  if (!orte) return <Lade fehler={fehler} was="Städte" />;
  if (!orte.length) return <p className="leise">Das Ortsverzeichnis enthält für dieses Gebiet keine Stadt.</p>;
  return (
    <>
      <table className="tabelle"><thead><tr><th scope="col">Stadt</th><th scope="col">Ballungsraum, geschätzt</th></tr></thead><tbody>{orte.map((o) => <tr key={`${o[0]}${o[1]}`}><th scope="row"><Link to={kartenZiel(o[1], o[2], 7, o[0])}>{o[0]}</Link>{o[6] === 1 && ' (Hauptstadt)'}</th><td>{o[3] > 0 ? `rund ${grob(o[3])}` : 'keine Angabe'}</td></tr>)}</tbody></table>
      <p className="leise">Höchstens die 15 größten Orte aus <QuellenLink id="natural-earth" kurz="Natural Earth" />. Die Zahlen gelten für den Ballungsraum, nicht für die Stadtgrenze, und haben kein einheitliches Jahr. Sie taugen zum Einordnen, nicht zum genauen Vergleich.</p>
    </>
  );
}
function Gliederung({ id }: { id: string }) {
  const { daten, fehler } = useDaten<GebieteTopo>(useCallback(() => ladeJson<GebieteTopo>(`adm1/${id}.json`), [id])), l = useMemo(() => daten?.objects.gebiete.geometries.map((g) => eigenschaften<Gebiet>(g)).sort((a, b) => a.name.localeCompare(b.name, 'de')), [daten]);
  if (!l) return <Lade fehler={fehler} was="Verwaltungsgebiete" />;
  return (
    <>
      <p>{l.length === 1 ? 'Eine Einheit' : `${l.length} Einheiten`} der obersten Ebene. <Link to={`/karte?land=${id}&ebenen=grenzen,namen,regionen`}>Auf der Karte ansehen</Link></p>
      <div className="rollbar" tabIndex={0} role="group" aria-label="Verwaltungsgebiete"><table className="tabelle"><thead><tr><th scope="col">Name</th><th scope="col">Art</th><th scope="col">Fläche</th></tr></thead><tbody>{l.map((g) => <tr key={g.id}><th scope="row">{g.name}</th><td>{g.typ ?? <span className="leise">nicht angegeben</span>}</td><td>rund {ganz(g.km2)}{NBSP}km²</td></tr>)}</tbody></table></div>
      <p className="leise">Die Flächen sind aus vereinfachten Umrissen von <QuellenLink id="natural-earth" kurz="Natural Earth" /> berechnet und weichen von amtlichen Angaben ab. Neuere Gebietsreformen können fehlen.</p>
    </>
  );
}
