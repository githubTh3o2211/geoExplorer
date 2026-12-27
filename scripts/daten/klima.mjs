// Köppen-Geiger-Klimakarten: je Zeitraum ein Raster mit 3600 × 1800 Zellen (0,1 Grad), Werte 0 bis 30.
import { fromFile } from 'geotiff';
import { kB, packe8, roh, schreibe } from './werkzeug.mjs';

const raster = { '1901': '1901_1930', '1931': '1931_1960', '1961': '1961_1990', '1991': '1991_2020' };
for (const s of ['126', '245', '370', '585']) { raster[`2041-${s}`] = `2041_2070/ssp${s}`; raster[`2071-${s}`] = `2071_2099/ssp${s}`; }
let summe = 0;
for (const [k, ordner] of Object.entries(raster)) {
  const [w] = await (await (await fromFile(roh(`koppen/${ordner}/koppen_geiger_0p1.tif`))).getImage()).readRasters();
  if (w.length !== 3600 * 1800 || w.some((v) => v > 30)) throw new Error(`Unerwartetes Raster: ${ordner}`);
  summe += schreibe(`klima/${k}.dat`, packe8(Uint8Array.from(w)));
}
console.log('Klimakarten', Object.keys(raster).length, kB(summe));
