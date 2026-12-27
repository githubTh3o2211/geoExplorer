// Entpackt tar.gz und zip ohne Zusatzprogramm. Es landen nur Dateien auf der Platte, deren Ziel die übergebene Funktion nennt,
// ein Archiv kann also nicht aus dem Zielordner hinausschreiben.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { gunzipSync, inflateRawSync } from 'node:zlib';

export function* ausTarGz(datei) {
  const b = gunzipSync(readFileSync(datei)), text = (a, n) => b.toString('utf8', a, a + n).replace(/\0.*$/s, '');
  for (let i = 0, lang; i + 512 <= b.length && b[i];) {
    const groesse = parseInt(text(i + 124, 12).trim() || '0', 8), art = String.fromCharCode(b[i + 156]), inhalt = b.subarray(i + 512, i + 512 + groesse);
    if (art === 'L') lang = inhalt.toString('utf8').replace(/\0.*$/s, '');
    else { if (art === '0' || art === '\0') yield [lang ?? [text(i + 345, 155), text(i, 100)].filter(Boolean).join('/'), () => inhalt]; if (art !== 'x' && art !== 'g') lang = undefined; }
    i += 512 + Math.ceil(groesse / 512) * 512;
  }
}
export function* ausZip(datei) {
  const b = readFileSync(datei); let ende = b.length - 22; while (ende >= 0 && b.readUInt32LE(ende) !== 0x06054b50) ende--;
  if (ende < 0) throw new Error(`${datei} ist kein vollständiges ZIP-Archiv.`);
  for (let i = b.readUInt32LE(ende + 16), n = b.readUInt16LE(ende + 10); n--;) {
    const art = b.readUInt16LE(i + 10), gepackt = b.readUInt32LE(i + 20), laenge = b.readUInt16LE(i + 28), kopf = b.readUInt32LE(i + 42), name = b.toString('utf8', i + 46, i + 46 + laenge);
    yield [name, () => { const a = kopf + 30 + b.readUInt16LE(kopf + 26) + b.readUInt16LE(kopf + 28), roh = b.subarray(a, a + gepackt); if (art !== 0 && art !== 8) throw new Error(`${name}: unbekanntes Packverfahren ${art}`); return art ? inflateRawSync(roh) : roh; }];
    i += 46 + laenge + b.readUInt16LE(i + 30) + b.readUInt16LE(i + 32);
  }
}
export function entpacke(eintraege, ordner, zielname) {
  let n = 0;
  for (const [name, inhalt] of eintraege) {
    const z = zielname(name); if (!z) continue;
    const p = join(ordner, z); if (relative(ordner, p).startsWith('..')) throw new Error(`Unerlaubter Pfad im Archiv: ${name}`);
    mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, inhalt()); n++;
  }
  return n;
}
