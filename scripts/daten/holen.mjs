// Lädt die Rohdaten nach .cache/roh. Vorhandene Dateien bleiben. Aufruf: npm run daten:holen
// Danach: npm run daten:bauen. Zugriff nur auf die Adressen in dieser Datei, übertragen wird nichts außer der Anfrage selbst.
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { holeKlima } from './klimaquellen.mjs';
import { holeLeben } from './lebenquellen.mjs';
import { holeMensch } from './menschquellen.mjs';
import { holeMeer } from './meerquellen.mjs';
import { holeDeutschland } from './deutschlandquellen.mjs';
import { holePolitik } from './politikquellen.mjs';
import { holeWasser } from './wasserquellen.mjs';
import { ausTarGz, ausZip, entpacke } from './entpacken.mjs';
import { ROH, WURZEL } from './werkzeug.mjs';
import { INDIKATOREN, WIRTSCHAFT } from './indikatoren.mjs';

const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson', WB = 'https://api.worldbank.org/v2/country/all/indicator', NOAA = 'https://www.ngdc.noaa.gov', PLATTEN = 'https://raw.githubusercontent.com/fraxen/tectonicplates/339b0c56563c118307b1f4542703047f5f698fae', PALEO = 'https://repo.gplates.org/webdav/pmm/paleomap', BEBEN = 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson';
const UNPOP = 'https://population.un.org';
const WOA = 'https://www.ncei.noaa.gov/data/oceans/woa/WOA23/DATA';
const sparql = (f) => `https://query.wikidata.org/sparql?query=${encodeURIComponent(readFileSync(join(WURZEL, 'config', f), 'utf8'))}`;
const dateien = {
  ...Object.fromEntries(['admin_0_countries_deu', 'admin_0_disputed_areas', 'admin_1_states_provinces', 'airports', 'geography_marine_polys', 'geography_regions_elevation_points', 'geography_regions_polys', 'glaciated_areas', 'lakes', 'lakes_europe', 'populated_places', 'ports', 'railroads', 'reefs', 'rivers_europe', 'rivers_lake_centerlines', 'roads'].map((n) => [`ne_10m_${n}.geojson`, `${NE}/ne_10m_${n}.geojson`])),
  ...Object.fromEntries([...Object.values(INDIKATOREN), ...Object.values(WIRTSCHAFT)].map((c) => [`wb/${c}.json`, `${WB}/${c}?format=json&per_page=20000&date=1960:2026`])),
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`vulkane-${i + 1}.json`, `${NOAA}/hazel/hazard-service/api/v1/volcanolocs?itemsPerPage=200&page=${i + 1}`])),
  'beben.json': `${BEBEN}&minmagnitude=6.5&starttime=1950-01-01&endtime=2026-01-01&orderby=magnitude`,
  'platten.json': `${PLATTEN}/GeoJSON/PB2002_plates.json`, 'platten-grenzen.json': `${PLATTEN}/GeoJSON/PB2002_boundaries.json`, 'pb2002-schritte.csv': `${PLATTEN}/original/PB2002_steps.csv`, 'pb2002-pole.txt': `${PLATTEN}/original/PB2002_poles.dat.txt`,
  // Der Dienst gibt je Anfrage höchstens 20 000 Beben heraus
  'beben-tief-1.json': `${BEBEN}&minmagnitude=5.5&starttime=1980-01-01&endtime=2003-01-01`, 'beben-tief-2.json': `${BEBEN}&minmagnitude=5.5&starttime=2003-01-01&endtime=2026-01-01`,
  'paleodem.zip': 'https://zenodo.org/api/records/5460860/files/PaleoDEMS_long_lat_elev_csv_v2.zip/content',
  // Auszug aus https://doi.org/10.5281/zenodo.10596610, bereitgestellt vom GPlates-Projekt
  'paleomap-rotationen.zip': `${PALEO}/Rotations.zip`, 'paleomap-flaechen.zip': `${PALEO}/StaticPolygons.zip`, 'paleomap-kuesten.zip': `${PALEO}/Coastlines.zip`,
  'zeittafel.ttl': 'https://raw.githubusercontent.com/i-c-stratigraphy/chart/6c565a046be6b2e8e9a9a7c59251e8c4991bd1af/chart.ttl',
  'wikidata.json': sparql('wikidata-staaten.rq'), 'wikidata-berg.json': sparql('wikidata-berge.rq'),
  'gistemp.csv': 'https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv', 'co2.csv': 'https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.csv', 'oni.txt': 'https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt',
  // World Ocean Atlas 2023, Mittel 1991 bis 2020: Temperatur je Monat und im Jahr, Salzgehalt im Jahr
  ...Object.fromEntries(Array.from({ length: 13 }, (_, m) => [`woa/t-${String(m).padStart(2, '0')}.csv.gz`, `${WOA}/temperature/csv/decav91C0/1.00/woa23_decav91C0_t${String(m).padStart(2, '0')}an01.csv.gz`])),
  'woa/s-00.csv.gz': `${WOA}/salinity/csv/decav91C0/1.00/woa23_decav91C0_s00an01.csv.gz`,
  'meeresspiegel.csv': 'https://www.star.nesdis.noaa.gov/socd/lsa/SeaLevelRise/slr/slr_sla_gbl_free_ref_90.csv',
  'hdi.csv': 'https://hdr.undp.org/sites/default/files/2026_HDR/HDR26_Composite_indices_complete_time_series.csv',
  'factbook.tgz': 'https://codeload.github.com/factbook/factbook.json/tar.gz/refs/heads/master',
  // Ökoregionen mit Biomen (149 MB) und Zahl der heimischen Baumarten je Ökoregion
  'leben/oekoregionen.zip': 'https://storage.googleapis.com/teow2016/Ecoregions2017.zip', 'leben/baumarten.txt': 'https://zenodo.org/api/records/13166796/files/EcoregionsTreeFinder_ecoregions.txt/content',
  // Vereinte Nationen: Altersaufbau und Kennzahlen (Prospects 2024), Städte (Prospects 2025), Wanderung (2024)
  'mensch/wpp-alter.csv.gz': `${UNPOP}/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_PopulationByAge5GroupSex_Medium.csv.gz`, 'mensch/wpp-werte.csv.gz': `${UNPOP}/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz`,
  'mensch/staedte.csv.gz': `${UNPOP}/wup/assets/Download/Cities/WUP2025-DB-DEGURBA-Cities-Population-Surface-Data.csv.gz`, 'mensch/wanderung.xlsx': 'https://www.un.org/development/desa/pd/sites/www.un.org.development.desa.pd/files/undesa_pd_2024_ims_stock_by_sex_destination_and_origin.xlsx',
  'koppen.zip': 'https://ndownloader.figshare.com/files/61012822',
};
const kopf = { Accept: 'application/sparql-results+json, application/json;q=0.9, */*;q=0.8', 'User-Agent': 'GeographyExplorer-build/0.1' };
async function hole(name, url, headers = {}) {
  const ziel = join(ROH, name); if (existsSync(ziel)) return false;
  mkdirSync(dirname(ziel), { recursive: true });
  for (let versuch = 1; ; versuch++) try {
    const r = await fetch(url, { headers: { ...kopf, ...headers }, signal: AbortSignal.timeout(280_000) });
    if (!r.ok) throw new Error(`${r.status}`);
    await pipeline(Readable.fromWeb(r.body), createWriteStream(`${ziel}.teil`)); renameSync(`${ziel}.teil`, ziel); return true;
  } catch (e) { if (versuch >= 4) throw new Error(`${name}: ${e.message}`); await new Promise((s) => setTimeout(s, 1500 * versuch)); }
}
const warte = Object.entries(dateien);
await Promise.all(Array.from({ length: 6 }, async () => { for (let a; (a = warte.shift());) if (await hole(...a)) console.log('geladen', a[0]); }));

// Das Höhenmodell ist 466 MB groß und kommt in Stücken, damit ein Abbruch nicht alles kostet.
const GROSS = 465969062, STUECK = 8_000_000, etopo = join(ROH, 'etopo60s.tif');
if (!existsSync(etopo)) {
  const url = `${NOAA}/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif`, n = Math.ceil(GROSS / STUECK), offen = Array.from({ length: n }, (_, i) => i);
  await Promise.all(Array.from({ length: 8 }, async () => { for (let i; (i = offen.shift()) !== undefined;) { await hole(`etopo/${i}`, url, { Range: `bytes=${i * STUECK}-${Math.min(GROSS, (i + 1) * STUECK) - 1}` }); console.log(`Höhenmodell, Stück ${i + 1} von ${n}`); } }));
  writeFileSync(`${etopo}.teil`, Buffer.concat(Array.from({ length: n }, (_, i) => readFileSync(join(ROH, `etopo/${i}`)))));
  if (statSync(`${etopo}.teil`).size !== GROSS) throw new Error('Das Höhenmodell ist unvollständig. Ordner .cache/roh/etopo löschen und neu starten.');
  renameSync(`${etopo}.teil`, etopo);
}
for (const [ordner, eintraege, zielname] of [
  ['factbook', () => ausTarGz(join(ROH, 'factbook.tgz')), (n) => /^[^/]+\/([a-z-]+\/[a-z-]+\.json)$/.exec(n)?.[1]],
  ['koppen', () => ausZip(join(ROH, 'koppen.zip')), (n) => (/(^|\/)koppen_geiger_0p1\.tif$/.test(n) ? n : null)],
]) if (!existsSync(join(ROH, ordner))) console.log(`${ordner}: ${entpacke(eintraege(), join(ROH, ordner), zielname)} Dateien entpackt`);
await holeKlima();
await holeMeer();
await holeWasser();
await holeLeben();
await holeMensch();
await holePolitik(hole);
await holeDeutschland(hole);
console.log('Rohdaten vollständig. Weiter mit: npm run daten:bauen');
