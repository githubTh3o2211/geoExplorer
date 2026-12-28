// Rohdaten der politischen Geografie: Grenzen seit 1886 (CShapes 2.0), Antarktisansprüche und Meereszonen.
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROH } from './werkzeug.mjs';

const WFS = 'https://geo.vliz.be/geoserver/MarineRegions/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=MarineRegions:eez&outputFormat=application/json&sortBy=mrgid', JE = 15;
/** Punkte auf 0,01 Grad (rund 1 km) runden und Wiederholungen streichen. Aus 260 MB werden so rund 20 MB. */
const grob = (ring) => { const r = []; for (const [x, y] of ring) { const p = [Math.round(x * 100) / 100, Math.round(y * 100) / 100], v = r.at(-1); if (!v || v[0] !== p[0] || v[1] !== p[1]) r.push(p); } return r; };
export async function holePolitik(hole) {
  mkdirSync(join(ROH, 'politik'), { recursive: true });
  // Das R-Paket enthält anders als die Dateien der Projektseite auch Status und herrschenden Staat.
  await Promise.all([hole('politik/cshapes.tgz', 'https://cran.r-project.org/src/contrib/cshapes_2.0.tar.gz'), hole('politik/antarktis.geojson', 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_0_antarctic_claims.geojson')]);
  const ziel = join(ROH, 'politik/meer.json'); if (existsSync(ziel)) return;
  const teil = async (ab) => { for (let v = 1; ; v++) try { const r = await fetch(`${WFS}&count=${JE}&startIndex=${ab}`, { headers: { 'User-Agent': 'GeographyExplorer-build/0.1' }, signal: AbortSignal.timeout(280_000) }); if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { if (v >= 4) throw new Error(`Meereszonen ab ${ab}: ${e.message}`); await new Promise((s) => setTimeout(s, 2000 * v)); } };
  const alle = []; let gesamt = Infinity; const offen = Array.from({ length: 40 }, (_, i) => i * JE);
  await Promise.all(Array.from({ length: 4 }, async () => { for (let ab; (ab = offen.shift()) !== undefined && ab < gesamt;) {
    const t = await teil(ab); gesamt = t.totalFeatures;
    for (const { geometry: g, properties: p } of t.features) alle.push({ type: 'Feature', properties: p, geometry: { type: 'MultiPolygon', coordinates: (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((po) => po.map(grob).filter((r) => r.length > 3)).filter((po) => po.length) } });
  } }));
  if (alle.length !== gesamt) throw new Error(`Meereszonen: ${alle.length} von ${gesamt}`);
  writeFileSync(`${ziel}.teil`, JSON.stringify({ type: 'FeatureCollection', features: alle.sort((a, b) => a.properties.mrgid - b.properties.mrgid) })); renameSync(`${ziel}.teil`, ziel); console.log('geladen politik/meer.json', alle.length);
}
