// Politische Geografie: Grenzen von 1886 bis 2019, Meereszonen, Ansprüche in der Antarktis.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { feature } from 'topojson-client';
import xzPaket from 'xz-decompress';
import { ausTarGz } from './entpacken.mjs';
import { ZIEL, baueTopologie, kB, liesConfig, liesJson, roh, runde, schreibe } from './werkzeug.mjs';

const { XzReadableStream } = xzPaket;
const N = liesConfig('grenzen.yaml'), tag = (s) => Number(s.slice(0, 10).replaceAll('-', ''));
const f = (geometry, properties) => ({ type: 'Feature', geometry, properties });
const flaeche = (g) => { // Kugelfläche in km² über die Querschnitte der Ringe, Loch-Ringe zählen negativ
  let s = 0; const G = Math.PI / 180;
  for (const po of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) po.forEach((r, i) => { let a = 0; for (let k = 1; k < r.length; k++) a += (r[k][0] - r[k - 1][0]) * G * (Math.sin(r[k - 1][1] * G) + Math.sin(r[k][1] * G)) / 2; s += (i ? -1 : 1) * Math.abs(a); });
  return Math.abs(s) * 6371.007 ** 2;
};

// --- Grenzen seit 1886. Ein Eintrag gilt vom ersten bis zum letzten Tag, an dem sich weder Fläche noch Status änderten.
let xz; for (const [name, daten] of ausTarGz(roh('politik/cshapes.tgz'))) if (name.endsWith('cshapes_2_gw.topojson.xz')) xz = Buffer.from(daten());
const cs = JSON.parse(await new Response(new XzReadableStream(new Blob([xz]).stream())).text()), alle = feature(cs, cs.objects.cshapes_2_gw).features;
const heisst = (code, von) => { const n = N[code]; if (!n) throw new Error(`Name für ${code} fehlt in config/grenzen.yaml`); if (typeof n === 'string') return n; let r = null; for (const [ab, name] of Object.entries(n)) if (r === null || tag(ab) <= von) r = name; return r; };
const ART = { independent: 'frei', colony: 'kolonie', protectorate: 'schutz', mandate: 'mandat', occupied: 'besetzt', 'N/A': 'offen' };
// Namenswechsel ohne Grenzänderung teilen einen Zeitraum nicht auf. Die Seite fragt den Namen für das Jahr ab.
const gebiete = alle.map(({ geometry, properties: p }) => f(geometry, { id: `${p.gwcode}`, von: tag(p.start), bis: tag(p.end), art: ART[p.status], herr: p.owner && Number(p.owner) && Number(p.owner) !== p.gwcode ? Number(p.owner) : 0, unscharf: p.b_def === 0 ? 1 : 0, km2: runde(flaeche(geometry), 4) }));
for (const g of gebiete) if (!g.properties.art) throw new Error(`Status fehlt: ${JSON.stringify(g.properties)}`);
const t = baueTopologie({ gebiete }, { behalten: 0.16, raster: 4e4, inseln: 1e-6 }), leer = t.objects.gebiete.geometries.filter((g) => !g.arcs?.length);
if (leer.length) console.log('Ohne Fläche nach dem Vereinfachen:', leer.map((g) => heisst(g.properties.id, g.properties.von)).join(', '));
const namen = Object.fromEntries([...new Set(gebiete.flatMap((x) => [Number(x.properties.id), x.properties.herr]))].filter(Boolean).map((c) => [c, typeof N[c] === 'string' ? [[0, N[c]]] : Object.entries(N[c] ?? heisst(c, 0)).map(([ab, n], i) => [i ? tag(ab) : 0, n])]));
console.log('Grenzen', gebiete.length, 'Zeiträume,', Object.keys(namen).length, 'Gebiete,', kB(schreibe('politik/grenzen.json', { namen, karte: t })));

// --- Meereszonen. Länder ohne eigenes Kürzel in der Anwendung stehen beim Staat, zu dem sie gehören.
// Löcher unter 5000 km² sind Inseln oder kleine Zonen anderer Staaten. Beides liegt auf der Karte darüber, große Löcher bleiben als Hohe See stehen.
const ohneInseln = (g) => ({ type: 'MultiPolygon', coordinates: g.coordinates.map((po) => po.filter((r, i) => !i || flaeche({ type: 'Polygon', coordinates: [r] }) > 5000)) });
const bekannt = new Map(JSON.parse(readFileSync(join(ZIEL, 'laender.json'), 'utf8')).laender.map((l) => [l.id, l])), ohne = new Set();
const zonen = liesJson('politik/meer.json').features.map(({ geometry, properties: p }) => {
  const staaten = [...new Set([1, 2, 3].map((i) => p[`iso_sov${i}`]).filter(Boolean).map((c) => (c === 'KOS' ? 'XKX' : c)))]; for (const s of staaten) if (!bekannt.has(s)) ohne.add(`${s} (${p.geoname})`);
  const orte = [...new Set([1, 2, 3].map((i) => p[`iso_ter${i}`]).filter(Boolean))];
  return f(ohneInseln(geometry), { id: `${p.mrgid}`, art: { '200NM': 'eigen', 'Overlapping claim': 'streit', 'Joint regime': 'gemeinsam' }[p.pol_type], staaten, orte: orte.filter((o) => bekannt.has(o)), km2: runde(p.area_km2, 5) });
}).sort((a, b) => b.properties.km2 - a.properties.km2);
if (ohne.size) console.log('Unbekannte Staaten:', [...ohne].join('; ')); for (const z of zonen) if (!z.properties.art) throw new Error(`Art fehlt: ${JSON.stringify(z.properties)}`);
console.log('Meereszonen', zonen.length, kB(schreibe('politik/meer.json', baueTopologie({ zonen }, { behalten: 0.02, raster: 2e4, inseln: 1e-6 }))));

// --- Antarktis: nur die sieben offiziellen Ansprüche, die Peter-I.-Insel gehört zum norwegischen
const A = { ARG: 'Argentinisches Antarktisterritorium', AUS: 'Australisches Antarktis-Territorium', NZL: 'Rossgebiet', CHL: 'Chilenisches Antarktisterritorium', NOR: 'Königin-Maud-Land', FRA: 'Adélieland', GBR: 'Britisches Antarktis-Territorium' };
const SOV = { Argentine: 'ARG', Argentina: 'ARG', Australia: 'AUS', 'New Zealand': 'NZL', Chile: 'CHL', Norway: 'NOR', France: 'FRA', 'United Kingdom': 'GBR' };
const ansprueche = liesJson('politik/antarktis.geojson').features.filter((x) => x.properties.type === 'Official').map(({ geometry, properties: p }) => { const id = SOV[p.sovereignt]; if (!id) throw new Error(`Anspruch von ${p.sovereignt}`); return f(geometry, { id, name: p.name === 'Peter I Island' ? 'Peter-I.-Insel' : A[id] }); });
console.log('Antarktis', ansprueche.map((a) => `${a.properties.id} ${a.properties.name}`).join(', '), kB(schreibe('politik/antarktis.json', { type: 'FeatureCollection', features: ansprueche.map((a) => ({ ...a, geometry: JSON.parse(JSON.stringify(a.geometry, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v))) })) })));
