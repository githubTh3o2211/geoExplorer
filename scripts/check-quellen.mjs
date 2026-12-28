// Prüft, ob die Adressen in content/ erreichbar sind. Braucht Internet. Manche Anbieter weisen Skripte ab (401, 403, 429, 503, oder 307 ohne Ziel),
// das zählt als „von Hand prüfen“ und nicht als Fehler.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ordner = new URL('../content/', import.meta.url), adressen = new Map();
for (const f of readdirSync(ordner, { recursive: true }).map((x) => x.replaceAll('\\', '/')).filter((x) => /\.ya?ml$/.test(x))) for (const [u] of readFileSync(fileURLToPath(new URL(f, ordner)), 'utf8').matchAll(/https?:\/\/[^\s'"}]*[^\s'"},]/g)) adressen.set(u, [...new Set([...(adressen.get(u) ?? []), f])]);
const pruefe = async (u) => {
  try {
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (GeographyExplorer Linkpruefung)', Accept: 'text/html,*/*' }, signal: AbortSignal.timeout(20_000) });
    await r.body?.cancel(); return r.ok ? 'ok' : [307, 401, 403, 429, 503].includes(r.status) ? `von Hand (${r.status})` : `FEHLER ${r.status}`;
  } catch (e) { return `FEHLER ${e.cause?.code ?? e.name}`; }
};
const warte = [...adressen], ergebnis = [];
await Promise.all(Array.from({ length: 8 }, async () => { for (let a; (a = warte.shift());) ergebnis.push([await pruefe(a[0]), ...a]); }));
for (const [s, u, f] of ergebnis.filter((e) => e[0] !== 'ok').sort()) console.log(`${s.padEnd(18)} ${u}  (${f.join(', ')})`);
const zahl = (t) => ergebnis.filter((e) => e[0].startsWith(t)).length;
console.log(`${ergebnis.length} Adressen: ${zahl('ok')} erreichbar, ${zahl('von Hand')} von Hand prüfen, ${zahl('FEHLER')} Fehler`);
process.exitCode = zahl('FEHLER') ? 1 : 0;
