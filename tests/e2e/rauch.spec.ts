import { expect, test } from '@playwright/test';
import { bildFertig, fehlerliste, mitStand } from './hilfe.ts';

/** Jede Seite muss ohne Konsolenfehler, ohne fremde Adressen und ohne seitliches Überlaufen erscheinen. */
const seiten = ['/', '/globus', '/globus?ebenen=grenzen,platten,beben,vulkane&pegel=-11000', '/karte', '/karte?wert=dichte&stil=schlicht', '/laender', '/land/DEU', '/land/VAT', '/land/ATA', '/kontinente', '/kontinent/asien', '/klima', '/klima?feld=druck&monat=7&wind=1&a=72.88,19.08,Mumbai', '/themen', '/geologie', '/geologie?ebenen=grenzen,bewegung,beben,vulkane&kugel=1&punkt=138.7,35.4,Fuji&schnitt=tonga', '/erdgeschichte', '/erdgeschichte?ma=0&kugel=1&ort=-18,65,Island', '/ozeane', '/ozeane?feld=tiefe&monat=8&a=142.2,11.35,Marianengraben', '/wasser', '/wasser?feld=grund&nah=1&ort=32.58,0.4,Kampala', '/leben', '/leben?feld=acker&jahr=1850&riffe=1&art=waschbaer&ort=20,-80,Antarktis', '/bevoelkerung', '/bevoelkerung?feld=netto&jahr=1960&land=ATA&mit=VAT&staedte=1&wege=her&nah=1', '/politik', '/politik?feld=form&land=ATA', '/politik?feld=grenzen&jahr=1914&gebiet=200&nah=1', '/politik?feld=meer&land=VAT', '/politik?feld=antarktis', '/wirtschaft', '/wirtschaft?feld=gaeste&jahr=1995&land=ATA&mit=TWN&wege=strassen,bahnen,haefen,flughaefen&nah=1', '/lernen?bereich=afrika', '/lehrplan', '/quiz/lehrplan-ep-klima', '/quiz/laender?bereich=europa', '/quiz/umrisse', '/quiz/koordinaten', '/quiz/klimadiagramme', '/quiz/vergleich', '/quiz/kartenkunde', '/quiz/alle', '/quiz/wiederholen', '/quiz/gibtesnicht', '/simulationen', '/simulation/erdbebenwellen?tiefe=600&ort=110', '/simulation/treibhauseffekt?ende=1120', '/simulation/gletscherschmelze?waerme=5&neigung=8', '/simulation/flussentwicklung?basis=150&riegel=8', '/simulation/bevoelkerungswachstum?wahl=KOR&kinder=2.1', '/simulation/gibtesnicht', '/vergleich', '/quellen', '/gibt/es/nicht'];
for (const [name, breite] of [['Desktop', 1360], ['Tablet', 820], ['Handy', 390]] as const) for (const s of seiten) test(`${name} ${s}`, async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true, vergleich: ['DEU', 'BRA', 'NGA'] });
  await page.setViewportSize({ width: breite, height: 860 }); await page.goto(s);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1); await expect(page.getByText(/geladen …/)).toHaveCount(0, { timeout: 60_000 }); await bildFertig(page); await page.waitForTimeout(400);
  await expect(page.getByText(/ließ(en)? sich nicht laden/)).toHaveCount(0);
  await page.screenshot({ path: `.cache/bilder/${name}${s.replace(/[^a-z0-9]+/gi, '_')}.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(fehler).toEqual([]);
});
