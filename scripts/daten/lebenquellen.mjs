// Daten für das Modul Lebensräume: Ökoregionen, Baumarten, Fundorte von Arten und Landnutzung.
// Landnutzung seit dem Jahr 850 aus LUH3 (Chini und Hurtt 2026). Die Datei hat 6 GB, geholt werden nur die Blöcke der gewählten Jahre.
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { hdf5 } from './hdf5.mjs';
import { liesConfig, roh } from './werkzeug.mjs';

const LUH = 'https://zenodo.org/api/records/19261724/files/multiple-states_input4MIPs_landState_CMIP_UofMD-landState-3-1-2_gn_0850-2024.nc/content';
export const NUTZUNGSJAHRE = [850, 1000, 1200, 1400, 1500, 1600, 1700, 1800, 1850, 1900, 1925, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020, 2024];
export const NUTZUNGSARTEN = ['primf', 'primn', 'secdf', 'secdn', 'urban', 'c3ann', 'c4ann', 'c3per', 'c4per', 'c3nfx', 'pastr', 'range'];
const KOPF = { 'user-agent': 'GeographyExplorer-build/0.1' }, lege = (ziel, d) => { writeFileSync(`${ziel}.teil`, d); renameSync(`${ziel}.teil`, ziel); };
/** Leere Kacheln beantwortet GBIF mit 204 oder mit 400 und dem Hinweis auf eine fehlende Ebene */
async function kachel(url) { for (let i = 1; ; i++) try { const r = await fetch(url, { headers: KOPF, signal: AbortSignal.timeout(60_000) }); if (r.status === 204) return new Uint8Array(); if (!r.ok) { const t = (await r.text()).slice(0, 200); if (r.status === 400 && t.includes('missing the expected layer')) return new Uint8Array(); throw new Error(`GBIF: Antwort ${r.status} ${url} ${t}`); } return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (i >= 5) throw e; await new Promise((s) => setTimeout(s, 2000 * i)); } }
/** Fundorte je Art in kleinen Zellen, nur gemeinfreie Datensätze (CC0). Die Kacheln zählt GBIF selbst aus. */
export async function holeArten() {
  if (existsSync(roh('leben/arten.json'))) return; const aus = {};
  for (const [name, nr] of Object.entries(liesConfig('arten.yaml').gbif)) {
    const funde = [], kacheln = Array.from({ length: 32 }, (_, i) => [i % 8, i >> 3]);
    // Zoomstufe 2: 8 mal 4 Kacheln zu 45 Grad. Am Rand liefert GBIF Zellen der Nachbarkachel mit, sie fallen weg.
    await Promise.all(Array.from({ length: 3 }, async () => { for (let k; (k = kacheln.shift());) {
      const l = new VectorTile(new PbfReader(await kachel(`https://api.gbif.org/v2/map/occurrence/adhoc/2/${k[0]}/${k[1]}.mvt?srs=EPSG:4326&bin=square&squareSize=32&taxonKey=${nr}&license=CC0_1_0&hasGeospatialIssue=false&occurrenceStatus=PRESENT&basisOfRecord=HUMAN_OBSERVATION&basisOfRecord=MACHINE_OBSERVATION&basisOfRecord=OBSERVATION`))).layers.occurrence;
      for (let i = 0; i < (l?.length ?? 0); i++) { const f = l.feature(i), p = f.loadGeometry()[0], mx = (p[0].x + p[2].x) / 2 / l.extent, my = (p[0].y + p[2].y) / 2 / l.extent; if (mx < 0 || mx >= 1 || my < 0 || my >= 1) continue; funde.push([Math.round(((k[0] + mx) * 45 - 180) * 100) / 100, Math.round((90 - (k[1] + my) * 45) * 100) / 100, f.properties.total]); }
    } }));
    if (!funde.length) throw new Error(`GBIF: keine Funde für ${name}`); aus[name] = funde; console.log('GBIF', name, funde.length, 'Zellen');
  }
  lege(roh('leben/arten.json'), JSON.stringify(aus));
}
export async function holeLeben() {
  mkdirSync(roh('leben/luh'), { recursive: true }); await holeArten(); const offen = NUTZUNGSARTEN.flatMap((a) => NUTZUNGSJAHRE.map((j) => [a, j, roh(`leben/luh/${a}-${j}.z`)])).filter(([, , z]) => !existsSync(z)); if (!offen.length) return;
  const h = await hdf5(LUH, KOPF), felder = new Map(), feld = (a) => { if (!felder.has(a)) felder.set(a, h.feld(a)); return felder.get(a); }; let n = 0; const alle = offen.length;
  await Promise.all(Array.from({ length: 5 }, async () => { for (let o; (o = offen.shift());) { const [a, j, ziel] = o, f = await feld(a); if (f.form.join() !== '1175,720,1440' || f.block.join() !== '1,720,1440') throw new Error('LUH3: unerwarteter Aufbau'); const b = await f.liesBlock([j - 850, 0, 0]); if (!b) throw new Error(`LUH3: ${a} ${j} fehlt`); lege(ziel, b); if (++n % 20 === 0) console.log('LUH3', n, 'von', alle); } }));
}
if (process.argv[1]?.endsWith('lebenquellen.mjs')) await holeLeben();
