import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { bildFertig, mitStand } from './hilfe.ts';

const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
/** Automatische Prüfung nach WCAG 2.1 A und AA mit axe-core, in beiden Darstellungen. Sie findet nur einen Teil möglicher Hürden. */
const seiten = ['/', '/globus?ebenen=klima,beben,vulkane', '/karte?wert=dichte&land=DEU&ebenen=klima,beben,vulkane', '/laender', '/land/DEU', '/land/ATA', '/kontinente', '/kontinent/europa', '/klima?wind=1', '/karten?blatt=saarschleife&lagen=linien,gewaesser,orte,netz,legende,massstab', '/themen', '/geologie?punkt=138.7,35.4,Fuji', '/erdgeschichte?ma=310', '/ozeane', '/wasser?nah=1', '/leben?feld=acker&art=waschbaer', '/bevoelkerung?staedte=1&wege=her', '/wirtschaft?feld=fossil&land=NOR&mit=POL&wege=haefen', '/politik?bund=eu&jahr=2004', '/politik?feld=grenzen&jahr=1960&gebiet=475', '/deutschland?gebiet=10&feld=miete&lagen=orte,schutz', '/saarland?gebiet=10046114&lagen=gewaesser,orte,nutzung,punkte', '/lernen', '/lehrplan', '/quiz/lehrplan-ep-klima', '/quiz/laender?bereich=europa', '/quiz/flaggen', '/quiz/klimadiagramme', '/quiz/vergleich', '/quiz/hauptstaedte', '/quiz/kartenkunde', '/simulationen', '/simulation/erdbebenwellen', '/simulation/treibhauseffekt', '/simulation/gletscherschmelze', '/simulation/flussentwicklung', '/simulation/meeresspiegel?land=-10', '/simulation/plattentektonik', '/simulation/vulkanausbruch?wahl=laach', '/simulation/klimazonen', '/simulation/wasserkreislauf?versiegelt=60', '/simulation/bevoelkerungswachstum', '/simulation/stadtentwicklung', '/vergleich', '/quellen', '/gibt/es/nicht'];
for (const darstellung of ['dunkel', 'hell'] as const) for (const s of seiten) test(`${darstellung} ${s}`, async ({ page }) => {
  await mitStand(page, { darstellung, ruhig: true, vergleich: ['DEU', 'BRA', 'NGA'], punkte: [{ id: 'a', name: 'Bostalsee', lon: 7.07, lat: 49.56 }], ansichten: [{ name: 'Alpen', lon: 10, lat: 46, zoom: 5 }] }); await page.goto(s);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1); await expect(page.getByText(/geladen …/)).toHaveCount(0, { timeout: 60_000 }); await bildFertig(page);
  // Auch die Auflösung mit richtigen und falschen Antworten prüfen
  if (/flaggen|klimadiagramme/.test(s)) await page.locator('.antworten button').first().click(); if (s.endsWith('/vergleich') && s.startsWith('/quiz')) await page.getByRole('button', { name: 'Prüfen' }).click();
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); await page.waitForTimeout(600);
  if (darstellung === 'hell') await page.screenshot({ path: `.cache/bilder/hell${s.replace(/[^a-z0-9]+/gi, '_')}.png` });
  await page.evaluate(axe); // Als Auswertung statt als Skript-Element, sonst greift die strenge CSP des Servers.
  const funde = await page.evaluate(async () => {
    const pruefer = (window as unknown as { axe: { run(o: unknown): Promise<{ violations: { id: string; nodes: { target: string[]; failureSummary: string }[] }[] }> } }).axe;
    return (await pruefer.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} – ${n.failureSummary.split('\n')[1]?.trim()}`).join(' | ')}`);
  });
  expect(funde).toEqual([]);
});
