// Rohdaten für Deutschland und das Saarland: Geobasisdaten des BKG, Zensus 2022, Klimaraster des DWD, Kreisreihen von Eurostat, Höhen aus Copernicus GLO-30.
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { roh } from './werkzeug.mjs';

const BKG = 'https://daten.gdz.bkg.bund.de/produkte', ZENSUS = 'https://www.destatis.de/static/DE/zensus/gitterdaten/Regionaltabelle', DWD = 'https://opendata.dwd.de/climate_environment/CDC/grids_germany/multi_annual', ESTAT = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data';
const COP = (o) => `https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N49_00_E${o}_00_DEM/Copernicus_DSM_COG_10_N49_00_E${o}_00_DEM.tif`;
export const ESTATTEILE = {
  bestand: 'demo_r_pjanaggr3?sex=T&age=TOTAL&unit=NR', bilanz: 'demo_r_gind3?indic_de=JAN&indic_de=NATGROWRT&indic_de=CNMIGRATRT&sinceTimePeriod=2010',
  bip: 'nama_10r_3gdp?unit=EUR_HAB', arbeit: 'nama_10r_3empers?wstatus=EMP&nace_r2=TOTAL&nace_r2=A&nace_r2=B-E&nace_r2=F&nace_r2=G-J&nace_r2=K-N&nace_r2=O-U',
};
export async function holeDeutschland(hole) {
  const dateien = {
    'bkg/vg250-ew-shape.zip': `${BKG}/vg/vg250-ew_ebenen_1231/aktuell/vg250-ew_12-31.utm32s.shape.ebenen.zip`, 'bkg/dgm200.zip': `${BKG}/dgm/dgm200/aktuell/dgm200.utm32s.tiff.zip`,
    'bkg/dlm250.zip': `${BKG}/dlm/dlm250/aktuell/dlm250.utm32s.shape.ebenen.zip`, 'bkg/gn250.zip': `${BKG}/sonstige/gn250/aktuell/gn250.utm32s.csv.zip`,
    ...Object.fromEntries(['Demografie', 'Gebaeude_Wohnungen', 'Bildung_Erwerbstaetigkeit'].map((t) => [`zensus/${t}.xlsx`, `${ZENSUS}_${t}.xlsx`])),
    'dwd/temperatur.asc.gz': `${DWD}/air_temperature_mean/grids_germany_multi_annual_air_temp_mean_1991_2020_17.asc.gz`, 'dwd/niederschlag.asc.gz': `${DWD}/precipitation/grids_germany_multi_annual_precipitation_1991-2020_17.asc.gz`,
    'copernicus/e006.tif': COP('006'), 'copernicus/e007.tif': COP('007'),
  };
  const warte = Object.entries(dateien);
  await Promise.all(Array.from({ length: 4 }, async () => { for (let a; (a = warte.shift());) if (await hole(...a)) console.log('geladen', a[0]); }));
  // Eurostat liefert ganze Ebenen. Behalten werden nur Deutschland, seine Länder und Kreise.
  await Promise.all(Object.entries(ESTATTEILE).map(async ([name, frage]) => {
    const ziel = roh(`eurostat/${name}.json`); if (existsSync(ziel)) return;
    const teile = await Promise.all(['country', 'nuts1', 'nuts3'].map(async (ebene) => { const r = await fetch(`${ESTAT}/${frage}&geoLevel=${ebene}&format=JSON&lang=en`, { headers: { 'User-Agent': 'GeographyExplorer-build/0.1' }, signal: AbortSignal.timeout(280_000) }); if (!r.ok) throw new Error(`Eurostat ${name} ${ebene}: ${r.status}`); return r.json(); }));
    const aus = { stand: teile[0].updated, werte: {} };
    for (const j of teile) {
      const lagen = j.id.map((d) => Object.entries(j.dimension[d].category.index).sort((a, b) => a[1] - b[1]).map(([k]) => k)), art = j.id.find((d) => ['indic_de', 'nace_r2'].includes(d));
      for (const [i, v] of Object.entries(j.value)) {
        let rest = Number(i); const s = {}; for (let k = j.id.length - 1; k >= 0; k--) { s[j.id[k]] = lagen[k][rest % j.size[k]]; rest = Math.floor(rest / j.size[k]); }
        if (s.geo.startsWith('DE')) ((aus.werte[s.geo] ??= {})[art ? s[art] : 'wert'] ??= {})[s.time] = v;
      }
    }
    mkdirSync(dirname(ziel), { recursive: true }); writeFileSync(`${ziel}.teil`, JSON.stringify(aus)); renameSync(`${ziel}.teil`, ziel); console.log('geladen', `eurostat/${name}.json`, Object.keys(aus.werte).length);
  }));
}
