// Kartenebenen aus Natural Earth, Plattengrenzen, Beben und Vulkane.
import { geoArea, geoCentroid, geoPath } from 'd3-geo';
import { baueTopologie, isoVon, kB, liesConfig, liesJson, ne, runde, schreibe } from './werkzeug.mjs';

const C = liesConfig('staaten.yaml'), U = liesConfig('umstritten.yaml');
const f = (geometry, properties) => ({ type: 'Feature', geometry, properties });
const sag = (name, daten) => console.log(name, kB(schreibe(name, daten)));
const pick = (o, ...k) => { for (const x of k) if (o[x] !== null && o[x] !== undefined && o[x] !== '') return o[x]; };

// --- Staaten in zwei Feinheiten, Sicht „DEU“ von Natural Earth
const staaten = ne('admin_0_countries_deu').map(({ geometry, properties: p }) => ({ geometry, id: isoVon(p) ?? p.ADM0_A3, name: C.namen[isoVon(p)] ?? p.NAME_DE, zoom: p.MIN_LABEL, farbe: p.MAPCOLOR7, punkt: [p.LABEL_X, p.LABEL_Y] }));
const flaechen = staaten.map((s) => f(s.geometry, { id: s.id, name: s.name, farbe: s.farbe }));
const klein = new Set(staaten.filter((x) => geoArea(x.geometry) * 6371.007 ** 2 < 30000).map((x) => x.id));
sag('karten/staaten.json', baueTopologie({ staaten: flaechen }, { behalten: 0.3, raster: 1e6, schone: (p) => klein.has(p.id) }));
sag('karten/staaten-grob.json', baueTopologie({ staaten: flaechen }, { behalten: 0.05, raster: 2e4, inseln: 2e-3 }));
sag('karten/staaten-namen.json', staaten.filter((s) => s.punkt[0] !== undefined).map((s) => [s.id, s.name, runde(s.punkt[0], 6), runde(s.punkt[1], 6), s.zoom]));

// --- Umstrittene Gebiete
const L = { India: 'Indien', Pakistan: 'Pakistan', China: 'China', Kenya: 'Kenia', 'South Sudan': 'Südsudan', Israel: 'Israel', Syria: 'Syrien', Lebanon: 'Libanon', Somalia: 'Somalia', France: 'Frankreich', Suriname: 'Suriname', Guyana: 'Guyana', Venezuela: 'Venezuela', Morocco: 'Marokko', 'Western Sahara': 'Westsahara', Georgia: 'Georgien', 'Azer.': 'Aserbaidschan', Nepal: 'Nepal', Spain: 'Spanien', Portugal: 'Portugal', Moldova: 'Moldau', Ukraine: 'der Ukraine', Russia: 'Russland', 'U.K.': 'dem Vereinigten Königreich', Sudan: 'Sudan', Cyprus: 'Zypern', Bhutan: 'Bhutan', Brazil: 'Brasilien', Uruguay: 'Uruguay', Egypt: 'Ägypten', Palestine: 'Palästina', 'Saudi Arabia': 'Saudi-Arabien', Madagascar: 'Madagaskar', Comoros: 'den Komoren', Japan: 'Japan', Mauritius: 'Mauritius', Seychelles: 'den Seychellen', 'the Seychelles': 'den Seychellen', Argentina: 'Argentinien', Vietnam: 'Vietnam', Taiwan: 'Taiwan', Malaysia: 'Malaysia', 'the Philippines': 'den Philippinen', Brunei: 'Brunei', 'U.S.A.': 'den USA', 'U.S.A': 'den USA', 'the United States': 'den USA', 'Marshall Islands': 'den Marshallinseln', Ireland: 'Irland', Denmark: 'Dänemark', Iceland: 'Island', Haiti: 'Haiti', Iran: 'Iran', UAE: 'den Vereinigten Arabischen Emiraten', Colombia: 'Kolumbien', Jamaica: 'Jamaika', Nicaragua: 'Nicaragua', Honduras: 'Honduras', Belize: 'Belize', Guatemala: 'Guatemala', Canada: 'Kanada', 'South Korea': 'Südkorea', Gabon: 'Gabun', 'Equatorial Guinea': 'Äquatorialguinea', Vanuatu: 'Vanuatu', Eritrea: 'Eritrea', Djibouti: 'Dschibuti', Chile: 'Chile', Cuba: 'Kuba', Tokelau: 'Tokelau', multiple: 'mehreren Staaten' };
const liste = (s) => { const n = s.trim().replace(/;.*$/, '').split(/,\s*(?:and\s+)?|\s+and\s+/).map((x) => L[x.trim()]); return n.every(Boolean) ? (n.length > 1 ? `${n.slice(0, -1).join(', ')} und ${n.at(-1)}` : n[0]) : null; };
const vermerk = (t) => {
  const b = /Claimed by (.+)$/.exec(t ?? ''), wer = b && liste(b[1]); if (!wer) return null;
  const v = /^Admin\.? by ([^;]+?)(?: for [^;]+)?;/i.exec(t), wv = v && (L[v[1].trim()] ?? null);
  return /^Self admin/i.test(t) ? `Eigene Verwaltung ohne allgemeine Anerkennung, beansprucht von ${wer}.` : wv ? `Verwaltet von ${wv}, beansprucht von ${wer}.` : `Beansprucht von ${wer}.`;
};
const ausgelassen = [], umstritten = ne('admin_0_disputed_areas').flatMap(({ geometry, properties: p }) => {
  const name = p.NAME_DE ?? p.BRK_NAME, text = U[name] ?? vermerk(p.NOTE_BRK);
  if (!text) { ausgelassen.push(`${name} (${p.NOTE_BRK ?? 'ohne Vermerk'})`); return []; }
  return [f(geometry, { name: { 'Republik China': 'Taiwan', 'Volksrepublik Donezk': 'Teile der Region Donezk', 'Volksrepublik Lugansk': 'Teile der Region Luhansk' }[name] ?? name, text })];
});
sag('karten/umstritten.json', baueTopologie({ umstritten }, { behalten: 0.5, raster: 1e6 }));
console.log('Umstritten', umstritten.length, 'ausgelassen:', ausgelassen.join('; '));

// --- Verwaltungsgebiete, je Staat eine Datei, geladen bei Bedarf
const TYP = { State: 'Bundesstaat', Province: 'Provinz', Region: 'Region', District: 'Distrikt', Department: 'Departement', Canton: 'Kanton', County: 'Verwaltungsbezirk', Governorate: 'Gouvernement', Municipality: 'Gemeinde', Prefecture: 'Präfektur', Republic: 'Republik', Territory: 'Territorium', Parish: 'Parish', Emirate: 'Emirat', 'Metropolitan department': 'Département', 'Overseas department': 'Übersee-Département', 'Autonomous Community': 'Autonome Gemeinschaft', 'Autonomous Region': 'Autonome Region', 'Union Territory': 'Unionsterritorium', 'Voivodeship|Province': 'Woiwodschaft', Division: 'Division', Atoll: 'Atoll' };
const jeLand = {}; for (const x of ne('admin_1_states_provinces')) if (x.geometry && x.properties.name) (jeLand[{ KOS: 'XKX', PSX: 'PSE', SDS: 'SSD', SAH: 'ESH', ALD: 'ALA' }[x.properties.adm0_a3] ?? x.properties.adm0_a3] ??= []).push(x);
let summe = 0; const adm = {};
for (const [id, l] of Object.entries(jeLand)) {
  const fs = l.map(({ geometry, properties: p }) => f(geometry, { id: p.iso_3166_2 ?? p.adm1_code, name: pick(p, 'name_de', 'name'), typ: id === 'DEU' ? 'Bundesland' : (TYP[p.type_en] ?? null), km2: runde(geoFlaeche(geometry), 3) })).sort((a, b) => a.properties.name.localeCompare(b.properties.name, 'de'));
  const punkte = JSON.stringify(fs).length / 40; summe += schreibe(`adm1/${id}.json`, baueTopologie({ gebiete: fs }, { behalten: Math.min(1, Math.max(0.08, 9000 / punkte)), raster: 1e5 })); adm[id] = l.length;
}
sag('adm1.json', adm); console.log('Verwaltungsgebiete', Object.keys(adm).length, 'Dateien', kB(summe));
function geoFlaeche(g) {
  // Kugelfläche über die Querschnitte der Ringe (flächentreue Zylinderprojektion), Loch-Ringe zählen negativ.
  let s = 0; for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) poly.forEach((ring, i) => { let a = 0; for (let k = 1; k < ring.length; k++) { const [x1, y1] = ring[k - 1], [x2, y2] = ring[k]; a += ((x2 - x1) * Math.PI / 180) * (Math.sin(y1 * Math.PI / 180) + Math.sin(y2 * Math.PI / 180)) / 2; } s += (i ? -1 : 1) * Math.abs(a); });
  return s * 6371.007 ** 2;
}

// --- Orte: [Name, Länge, Breite, Einwohner, Rang, Staat, Art]  Art 1 = Hauptstadt eines Staates, 2 = Hauptort einer Region
sag('karten/orte.json', ne('populated_places').map(({ properties: p }) => [pick(p, 'NAME_DE', 'NAME'), runde(p.LONGITUDE, 7), runde(p.LATITUDE, 6), p.POP_MAX > 0 ? p.POP_MAX : 0, p.SCALERANK, { KOS: 'XKX', PSX: 'PSE', SDS: 'SSD', SAH: 'ESH', ALD: 'ALA' }[p.ADM0_A3] ?? p.ADM0_A3, /^Admin-0 capital/.test(p.FEATURECLA) ? 1 : /^Admin-1/.test(p.FEATURECLA) ? 2 : 0]).sort((a, b) => a[4] - b[4] || b[3] - a[3]));

// --- Gewässer
const fluss = (n) => C.fluesse[n] ?? n;
const fluesse = [...ne('rivers_lake_centerlines').map((x) => [x, x.properties.name_en ?? x.properties.name]), ...ne('rivers_europe').map((x) => [x, x.properties.name_de ?? x.properties.name])].filter(([x]) => x.geometry && !/Lake Centerline/i.test(x.properties.featurecla)).map(([x, n]) => f(x.geometry, { name: n ? fluss(n) : null, rang: x.properties.scalerank, zoom: x.properties.min_zoom }));
const seen = [...ne('lakes'), ...ne('lakes_europe')].filter((x) => x.geometry).map((x) => f(x.geometry, { name: pick(x.properties, 'name_de', 'name') ?? null, rang: x.properties.scalerank, zoom: x.properties.min_zoom }));
const eis = ne('glaciated_areas').filter((x) => x.geometry).map((x) => f(x.geometry, { zoom: x.properties.min_zoom }));
sag('karten/gewaesser.json', baueTopologie({ fluesse, seen, eis }, { behalten: 0.3, raster: 1e6 }));
const mitte = (g) => { const c = geoCentroid(g); return [runde(c[0], 5), runde(c[1], 4)]; };
sag('karten/meere.json', ne('geography_marine_polys').filter(({ properties: p }) => pick(p, 'name_de', 'name') && !/river|generic/.test(p.featurecla)).map(({ geometry, properties: p }) => [pick(p, 'name_de', 'name'), ...(p.name === 'SOUTHERN OCEAN' ? [-20, -63] : mitte(groesste(geometry))), p.min_label, p.featurecla])); // Der Ring um den Südpol hat keinen brauchbaren Schwerpunkt.
function groesste(g) { if (g.type === 'Polygon') return g; const pf = geoPath(); return { type: 'Polygon', coordinates: g.coordinates.reduce((a, b) => (pf.area({ type: 'Polygon', coordinates: a }) > pf.area({ type: 'Polygon', coordinates: b }) ? a : b)) }; }

// --- Landschaften und Gipfel
const ART = { 'Range/mtn': 'Gebirge', Desert: 'Wüste', Plateau: 'Hochland', Plain: 'Ebene', Basin: 'Becken', Lowland: 'Tiefland', Delta: 'Delta', Wetlands: 'Feuchtgebiet', Foothills: 'Vorland', Valley: 'Tal', Gorge: 'Schlucht', Depression: 'Senke', Tundra: 'Tundra' };
sag('karten/landschaften.json', baueTopologie({ landschaften: ne('geography_regions_polys').filter((x) => ART[x.properties.FEATURECLA]).map((x) => f(x.geometry, { name: pick(x.properties, 'NAME_DE', 'NAME'), art: ART[x.properties.FEATURECLA], zoom: x.properties.MIN_LABEL, punkt: mitte(x.geometry) })) }, { behalten: 0.25, raster: 1e5 }));
sag('karten/gipfel.json', ne('geography_regions_elevation_points').filter(({ properties: p }) => p.featurecla === 'mountain' && p.elevation > 0 && pick(p, 'name_de', 'name')).map(({ geometry: g, properties: p }) => [pick(p, 'name_de', 'name'), runde(g.coordinates[0], 7), runde(g.coordinates[1], 6), p.elevation, p.min_zoom]).sort((a, b) => b[3] - a[3]));

// --- Tektonik
const PLATTE = { AF: 'Afrikanische Platte', AN: 'Antarktische Platte', AR: 'Arabische Platte', AU: 'Australische Platte', CA: 'Karibische Platte', CO: 'Cocosplatte', EU: 'Eurasische Platte', IN: 'Indische Platte', JF: 'Juan-de-Fuca-Platte', NA: 'Nordamerikanische Platte', NZ: 'Nazca-Platte', PA: 'Pazifische Platte', PS: 'Philippinensee-Platte', SA: 'Südamerikanische Platte', SC: 'Scotia-Platte', SO: 'Somalia-Platte', SU: 'Sunda-Platte', AM: 'Amur-Platte', OK: 'Ochotsk-Platte', YA: 'Jangtse-Platte', AT: 'Anatolische Platte', AS: 'Ägäische Platte', RI: 'Rivera-Platte', EA: 'Osterinsel-Platte', AP: 'Altiplano-Platte', ND: 'Nordanden-Platte', PM: 'Panama-Platte', CL: 'Karolinen-Platte', TI: 'Timor-Platte', BU: 'Burma-Platte' };
const grenzen = liesJson('platten-grenzen.json').features.map((x) => f(x.geometry, { a: x.properties.PlateA, b: x.properties.PlateB, sub: x.properties.Type === 'subduction' ? 1 : 0 }));
const platten = liesJson('platten.json').features.map((x) => f(x.geometry, { id: x.properties.Code, name: PLATTE[x.properties.Code] ?? `Mikroplatte „${x.properties.PlateName}“` }));
sag('karten/platten.json', baueTopologie({ platten, grenzen }, { raster: 1e5 }));
// Beben: [Länge, Breite, Magnitude, Tiefe km, Tag seit 1970, Ort]
sag('karten/beben.json', liesJson('beben.json').features.filter((x) => x.properties.type === 'earthquake').map((x) => [runde(x.geometry.coordinates[0], 6), runde(x.geometry.coordinates[1], 5), x.properties.mag, Math.round(x.geometry.coordinates[2] ?? 0), Math.floor(x.properties.time / 864e5), x.properties.place ?? '']));
// Vulkane mit mindestens einem Ausbruch in den letzten rund 10 000 Jahren nach NOAA. Codes D1 bis D7 stehen für den Zeitraum des letzten Ausbruchs.
const AUSBRUCH = { D1: 'nach 1964', D2: '1900 bis 1963', D3: '1800 bis 1899', D4: '1700 bis 1799', D5: '1500 bis 1699', D6: '1 bis 1499', D7: 'vor unserer Zeitrechnung (Holozän)' };
const vulkane = Array.from({ length: 9 }, (_, i) => liesJson(`vulkane-${i + 1}.json`).items ?? []).flat().filter((v) => AUSBRUCH[v.timeErupt] && Number.isFinite(v.latitude));
sag('karten/vulkane.json', vulkane.map((v) => [v.name, runde(v.longitude, 6), runde(v.latitude, 5), v.elevation ?? null, AUSBRUCH[v.timeErupt], v.timeErupt === 'D1' ? 1 : v.timeErupt === 'D2' ? 2 : 3]));
console.log('Beben, Vulkane', vulkane.length);
