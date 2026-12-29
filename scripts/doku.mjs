// Erzeugt docs/DATA_SOURCES.md aus content/quellen.yaml und public/drittlizenzen.txt aus node_modules.
// Aus content/lehrplan.yaml entsteht docs/LEHRPLAN.md.
// So stehen Quellen und Lizenzen nur an einer Stelle. Aufruf: npm run doku
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const w = fileURLToPath(new URL('..', import.meta.url)), lies = (p) => readFileSync(join(w, p), 'utf8');
const ART = { messung: 'Messwerte', schaetzung: 'Schätzungen', modell: 'Modellwerte', prognose: 'Prognosen', historisch: 'Historische Angaben', karte: 'Kartendaten', zusammenstellung: 'Zusammenstellung' };
const zeilen = (q) => [['Anbieter', q.anbieter], ['Datensatz', q.datensatz], ['Adresse', `<${q.url}>`], ['Art der Daten', ART[q.art]], ['Lizenz', q.lizenzUrl ? `[${q.lizenz}](${q.lizenzUrl})` : q.lizenz], ['Nutzungsbedingungen', q.nutzung], ['Nennung', q.nennung], ['Datenstand', q.stand], ['Aktualisierung', q.aktualisierung], ['Räumliche Auflösung', q.aufloesung], ['Verwendet für', q.verwendet], ['Einschränkungen', q.grenzen]];
const quellen = parse(lies('content/quellen.yaml'));
writeFileSync(join(w, 'docs/DATA_SOURCES.md'), `# Datenquellen

Diese Datei wird mit \`npm run doku\` aus \`content/quellen.yaml\` erzeugt. Änderungen bitte dort vornehmen, die Anwendung zeigt dieselben Angaben unter „Quellen“.

Die Kontinentseiten enthalten redaktionelle Texte. Ihre Belege stehen je Kontinent in \`content/kontinente.yaml\`. Ein Teil der Angaben stammt aus allgemeinem Fachwissen und wurde nicht Satz für Satz mit den Belegen abgeglichen.

${quellen.map((q) => `## ${q.anbieter}: ${q.datensatz}\n\n| | |\n|---|---|\n${zeilen(q).map(([a, b]) => `| ${a} | ${String(b).replaceAll('|', '\\|')} |`).join('\n')}\n`).join('\n')}`);

const STAND = { da: 'vorhanden', teils: 'teilweise', fehlt: 'fehlt' }, inhalte = (p) => p.felder.flatMap((f) => f.inhalte), anzahl = (l, s) => l.filter((i) => i.stand === s).length;
const plaene = parse(lies('content/lehrplan.yaml'));
writeFileSync(join(w, 'docs/LEHRPLAN.md'), `# Abgleich mit dem Lehrplan im Saarland

Diese Datei wird mit \`npm run doku\` aus \`content/lehrplan.yaml\` erzeugt. Änderungen bitte dort vornehmen, die Anwendung zeigt denselben Stand unter „Lehrplan Saarland“.

Die Inhalte sind in eigenen Worten zusammengefasst und nicht vom Ministerium geprüft. „Vorhanden“ heißt, dass Text und Belege den Inhalt abdecken. Es heißt nicht, dass Umfang und Tiefe des Unterrichts erreicht sind.

Nicht abgeglichen sind die Klassen 6 und 9 am Gymnasium, für die kein Plan für Erdkunde vorlag, Gesellschaftswissenschaften an der Gemeinschaftsschule und der Sachunterricht der Grundschule.

${plaene.map((p) => `## ${p.titel}\n\n${p.stand}, für ${p.klasse}. Quelle: [${p.beleg.titel}](${p.beleg.url})\n\nVon ${inhalte(p).length} Inhalten sind ${anzahl(inhalte(p), 'da')} vorhanden, ${anzahl(inhalte(p), 'teils')} teilweise, ${anzahl(inhalte(p), 'fehlt')} fehlen.\n\n${p.felder.map((f) => `### ${f.titel} (${f.umfang})\n\n| Inhalt | Stand | Was fehlt |\n|---|---|---|\n${f.inhalte.map((i) => `| ${i.text} | ${STAND[i.stand]} | ${i.luecke ?? ''} |`).join('\n')}\n`).join('\n')}`).join('\n')}`);

const gesehen = new Map(), sammle = (name, von) => {
  let ordner; for (let d = von; ; d = join(d, '..')) { const p = join(d, 'node_modules', name); if (existsSync(join(p, 'package.json'))) { ordner = p; break; } if (d === w || d.length < w.length) return; }
  const p = JSON.parse(readFileSync(join(ordner, 'package.json'), 'utf8')), k = `${p.name} ${p.version}`; if (gesehen.has(k)) return;
  const datei = readdirSync(ordner).find((f) => /^(licen[sc]e|copying)/i.test(f)); gesehen.set(k, { lizenz: p.license, text: datei ? readFileSync(join(ordner, datei), 'utf8').trim() : '(Das Paket enthält keinen Lizenztext.)' });
  for (const n of Object.keys(p.dependencies ?? {})) sammle(n, ordner);
};
const paket = JSON.parse(lies('package.json')); for (const n of [...Object.keys(paket.dependencies), 'flag-icons']) sammle(n, w);
writeFileSync(join(w, 'public/drittlizenzen.txt'), `Lizenzen der Bibliotheken, Schriften und Flaggen, die im Geography Explorer enthalten sind.\nErzeugt mit "npm run doku".\n\n${[...gesehen].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${'='.repeat(78)}\n${k} (${v.lizenz})\n${'='.repeat(78)}\n${v.text}\n`).join('\n')}`);
console.log(`${quellen.length} Datenquellen, ${gesehen.size} Pakete`); for (const [k, v] of gesehen) if (v.text.startsWith('(')) console.log('ohne Lizenztext:', k, v.lizenz);
