import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { bildFertig, fehlerliste, mitStand } from './hilfe.ts';

const flaeche = (p: Page) => p.locator('.karten-flaeche'), pult = (p: Page) => p.getByLabel('Einstellungen der Karte');
/** Bildpunkt auf der flachen Karte zu einem Ort, bei bekannter Mitte und Zoomstufe */
function stelle([mx, my]: [number, number], zoom: number, [lon, lat]: [number, number], b: { width: number; height: number }) { const w = 512 * 2 ** zoom, y = (f: number) => (0.5 - Math.log(Math.tan(Math.PI / 4 + (f * Math.PI) / 360)) / (2 * Math.PI)) * w; return { x: b.width / 2 + ((lon - mx) / 360) * w, y: b.height / 2 + y(lat) - y(my) }; }
async function karte(page: Page, pfad: string, stand = {}) { await mitStand(page, { ruhig: true, ...stand }); await page.goto(pfad); await expect(page.getByText('Karte wird geladen')).toHaveCount(0); await bildFertig(page); await page.waitForTimeout(500); }
async function klicke(page: Page, mitte: [number, number], zoom: number, ort: [number, number]) { await flaeche(page).click({ position: stelle(mitte, zoom, ort, (await flaeche(page).boundingBox())!) }); }

test('Suche führt mit Tastatur zu Land, Ort und Koordinaten', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/quellen'); await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Control+k'); await page.keyboard.type('kenia'); await expect(page.getByRole('option').first()).toContainText('Kenia'); await page.keyboard.press('Enter'); await expect(page).toHaveURL(/\/land\/KEN$/); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kenia');
  await page.keyboard.press('Control+k'); await page.keyboard.type('49,5 7,1'); await page.keyboard.press('Enter'); await expect(page).toHaveURL(/\/karte\?ort=7\.1000,49\.5000/);
  await page.keyboard.press('Control+k'); await page.keyboard.type('xqzzy'); await expect(page.getByText('Nichts gefunden')).toBeVisible(); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toBeHidden(); expect(fehler).toEqual([]);
});
test('Startseite: Pegel ändert Bild, Text und Anteil', async ({ page }) => {
  await mitStand(page, { ruhig: true }); await page.goto('/'); await bildFertig(page); await expect(page.getByText('71 % der Erde unter Meer.')).toBeVisible(); const vor = await page.locator('.relief').screenshot();
  await page.getByRole('button', { name: 'Ozean abgelassen' }).click(); await expect(page.getByText('0 % der Erde unter Meer.')).toBeVisible(); await expect(page.locator('.pegel output')).toHaveText('kein Wasser'); await page.waitForTimeout(900); expect((await page.locator('.relief').screenshot()).equals(vor)).toBe(false);
  // Mit den Pfeiltasten darf der Regler an keiner Stelle hängen bleiben.
  const r = page.getByRole('slider', { name: /Meeresspiegel/ }); await r.focus(); const werte = new Set<string>(); for (let i = 0; i < 70; i++) { await page.keyboard.press('ArrowRight'); werte.add(await r.inputValue()); } expect(werte.size).toBe(70);
});
test('Startseite: Höhenprofil nennt Höhe und Ort', async ({ page }) => {
  await mitStand(page, { ruhig: true }); await page.goto('/'); const b = page.locator('.profil-bild'); await b.scrollIntoViewIfNeeded(); await expect(b.locator('svg')).toBeVisible(); const k = (await b.boundingBox())!;
  await page.mouse.move(k.x + ((84 + 180) / 360) * k.width, k.y + 80); await expect(page.locator('.profil-wert')).toContainText('über dem Meeresspiegel'); await expect(page.locator('.profil-wert')).toContainText('Nepal');
  await page.getByRole('button', { name: 'Südlicher Ozean' }).click(); await page.mouse.move(k.x + k.width / 2, k.y + 90); await expect(page.locator('.profil-wert')).toContainText('unter dem Meeresspiegel');
});
test('Globus: Klick wählt ein Land, Ebenen und Adresse stimmen überein', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/globus'); await bildFertig(page); const b = (await page.locator('.relief').boundingBox())!;
  await expect(page.getByText('% der Erde liegen unter Meer.')).toBeVisible(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await expect(page.locator('.lesezeile')).toContainText(/2[45],\d\d° N, 1[45],\d\d° O/); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await expect(page.getByRole('heading', { name: 'Libyen' })).toBeVisible(); await page.getByLabel('Starke Erdbeben seit 1950').check(); await expect(page).toHaveURL(/ebenen=[^&]*beben/); await expect(page.getByText('Tiefe der Erdbeben')).toBeVisible();
  await page.getByLabel('Klimazonen', { exact: true }).check(); await expect(page.getByLabel('Zeitraum der Klimazonen')).toBeVisible(); await page.getByLabel('Zeitraum der Klimazonen').selectOption('2071-585'); await expect(page.getByText('keine Vorhersage')).toBeVisible(); await expect(page.getByText(/BWh/)).toBeVisible();
  await page.getByRole('link', { name: 'Länderseite öffnen' }).click(); await expect(page).toHaveURL(/\/land\/LBY$/); expect(fehler).toEqual([]);
});
test('Karte: Auswahl zeigt Land, Stadt, Region, Höhe und Koordinaten', async ({ page }) => {
  const fehler = fehlerliste(page), m: [number, number] = [10, 50]; await karte(page, '/karte?ort=10,50,5'); await klicke(page, m, 5, [11.4, 49.0]);
  await expect(pult(page).getByRole('heading', { name: 'Deutschland' })).toBeVisible(); await expect(pult(page).getByText(/49° 0\d′/)).toBeVisible(); await expect(pult(page).getByText(/\d{3}\sm über dem Meeresspiegel/)).toBeVisible();
  await pult(page).getByLabel('Verwaltungsgrenzen').check(); await page.waitForTimeout(1200); await klicke(page, m, 5, [11.4, 49.0]); await expect(pult(page).getByText('Bayern')).toBeVisible();
  await klicke(page, m, 5, [2.35, 48.86]); await expect(pult(page).getByRole('heading', { name: 'Frankreich' })).toBeVisible(); await expect(pult(page).getByText('Paris', { exact: true })).toBeVisible(); expect(fehler).toEqual([]);
});
test('Karte: Strecke und Fläche messen', async ({ page }) => {
  const m: [number, number] = [10, 50]; await karte(page, '/karte?ort=10,50,4.5'); await page.getByRole('button', { name: 'Strecke messen' }).click(); await klicke(page, m, 4.5, [13.4, 52.52]); await klicke(page, m, 4.5, [2.35, 48.86]);
  // Berlin nach Paris: rund 878 km auf dem Ellipsoid. Ein Bildpunkt sind hier rund 2 km.
  const km = Number((await page.locator('.messwert').textContent())!.replace(/[^\d]/g, '')); expect(km).toBeGreaterThan(868); expect(km).toBeLessThan(888); await page.getByRole('button', { name: 'Letzten Punkt entfernen' }).click(); await expect(page.locator('.messwert')).toHaveText(/^0/);
  await page.getByRole('button', { name: 'Fläche messen' }).click(); for (const p of [[5, 47], [15, 47], [15, 54], [5, 54]] as [number, number][]) await klicke(page, m, 4.5, p);
  const f = Number((await page.locator('.messwert').textContent())!.replace(/[^\d]/g, '')); expect(f).toBeGreaterThan(530_000); expect(f).toBeLessThan(570_000); await page.getByRole('button', { name: 'Messung beenden' }).click(); await expect(page.locator('.messwert')).toHaveCount(0);
});
test('Karte: Punkte setzen, benennen, ausgeben und löschen', async ({ page }) => {
  await karte(page, '/karte?ort=7,49.5,6&land=DEU'); await page.getByRole('button', { name: 'Punkt setzen' }).click(); await klicke(page, [7, 49.5], 6, [7.07, 49.56]); await page.getByLabel('Name von Punkt 1').fill('Bostalsee');
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Daten (GeoJSON)' }).click()]), g = JSON.parse(readFileSync(await d.path(), 'utf8'));
  expect(g.features.map((x: { geometry: { type: string } }) => x.geometry.type)).toEqual(['Point', 'MultiPolygon']); expect(g.features[0].properties.name).toBe('Bostalsee'); expect(g.features[0].geometry.coordinates[0]).toBeCloseTo(7.07, 1);
  await page.getByRole('button', { name: 'Bostalsee löschen' }).click(); await expect(page.getByText('Noch keine. Wähle oben')).toBeVisible();
});
test('Karte: Ansicht speichern und wieder öffnen', async ({ page }) => {
  await karte(page, '/karte?ort=7,49.5,6&wert=dichte&stil=schlicht'); await page.getByLabel('Name der Ansicht').fill('Saarland'); await page.getByRole('button', { name: 'Speichern', exact: true }).click(); await expect(page.getByText('„Saarland“ gespeichert.')).toBeVisible();
  await page.getByLabel('Länder einfärben nach').selectOption(''); await page.getByRole('button', { name: 'Ganze Erde' }).click(); await page.getByRole('button', { name: 'Saarland öffnen' }).click(); await expect(page.getByLabel('Länder einfärben nach')).toHaveValue('dichte'); await expect(page.getByLabel('Kartenbild')).toHaveValue('schlicht'); await expect(page.locator('.maplibregl-ctrl-scale')).toHaveText('50 km');
});
test('Karte: Kartenbild mit Legende und Quellen', async ({ page }) => {
  await karte(page, '/karte?wert=leben'); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Kartenbild (PNG)' }).click()]); await d.saveAs('.cache/bilder/export.png'); const b = readFileSync('.cache/bilder/export.png'), k = (await flaeche(page).boundingBox())!;
  expect(b.subarray(1, 4).toString()).toBe('PNG'); expect(b.readUInt32BE(16)).toBe(Math.round(k.width)); expect(b.readUInt32BE(20)).toBeGreaterThan(k.height + 60); expect(b.length).toBeGreaterThan(60_000);
});
test('Karte: Kugel, Gelände, Stile und alle Ebenen ohne Fehler', async ({ page }) => {
  const fehler = fehlerliste(page); await karte(page, '/karte?ort=10,46,4'); await page.getByLabel('Gelände räumlich zeigen').check(); await page.waitForTimeout(1500); await page.screenshot({ path: '.cache/bilder/gelaende.png' }); await page.getByLabel('Gelände räumlich zeigen').uncheck();
  await page.getByLabel('Als Kugel zeigen').check(); await expect(page).toHaveURL(/kugel=1/); await page.getByRole('button', { name: 'Ganze Erde' }).click(); for (const e of await page.locator('.ebenen input').all()) await e.check(); await page.waitForTimeout(3000); await page.screenshot({ path: '.cache/bilder/kugel.png' });
  await page.getByLabel('Als Kugel zeigen').uncheck(); await page.getByLabel('Kartenbild').selectOption('politisch'); for (const e of await page.locator('.ebenen input').all()) await e.uncheck(); await page.getByLabel('Staatsgrenzen').check(); await page.getByLabel('Tektonische Platten').check(); await page.waitForTimeout(1200); await page.screenshot({ path: '.cache/bilder/politisch.png' }); expect(fehler).toEqual([]);
});
test('Karte: Auswahl nur mit der Tastatur', async ({ page }) => { await karte(page, '/karte?ort=-55,-10,4'); await page.locator('.maplibregl-canvas').focus(); await page.keyboard.press('Enter'); await expect(pult(page).getByRole('heading', { name: 'Brasilien' })).toBeVisible(); });
test('Länder: filtern, sortieren und Gebiete einblenden', async ({ page }) => {
  await mitStand(page); await page.goto('/laender'); await expect(page.getByText('197 Einträge')).toBeVisible(); await page.getByRole('button', { name: 'Fläche' }).click(); await expect(page.locator('tbody tr').first()).toContainText('Russland');
  await page.getByLabel('Kontinent').selectOption('suedamerika'); await expect(page.getByText('12 Einträge')).toBeVisible(); await page.getByLabel('Kontinent').selectOption(''); await page.getByLabel('Nach Land oder Hauptstadt filtern').fill('grönland'); await page.getByRole('button', { name: 'Auch Gebiete durchsuchen' }).click(); await expect(page.locator('tbody tr')).toHaveCount(1);
});
test('Vergleich: Link übernimmt Länder, Kennzahl wechselt, Entfernen wirkt', async ({ page }) => {
  await mitStand(page); await page.goto('/vergleich?laender=DEU,BRA,XXX,NGA'); await expect(page.locator('.legende li')).toHaveText(['Deutschland', 'Brasilien', 'Nigeria']); await expect(page).toHaveURL(/\/vergleich$/); await page.getByLabel('Kennzahl', { exact: true }).selectOption('leben'); await expect(page.locator('.linien figcaption')).toContainText('Lebenserwartung');
  const b = (await page.locator('.linien svg').boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await expect(page.locator('.tipp')).toContainText('Brasilien: '); await page.getByRole('button', { name: 'Brasilien entfernen' }).click(); await expect(page.locator('.legende li')).toHaveCount(2);
});
test('Einstellungen überstehen ein Neuladen auf dem echten Server', async ({ page }) => {
  await page.goto('/land/JPN'); await page.getByRole('button', { name: 'Hell darstellen' }).click(); await Promise.all([page.waitForResponse((r) => r.request().method() === 'PUT' && r.ok()), page.getByRole('button', { name: 'Zum Vergleich hinzufügen' }).click()]); await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-darstellung', 'hell'); await expect(page.getByRole('link', { name: 'Zum Vergleich', exact: true })).toBeVisible();
});
test('Ein Ausfall der Geodaten wird erklärt', async ({ page }) => { await mitStand(page); await page.route('**/geo/laender.json', (r) => r.fulfill({ status: 500 })); await page.goto('/laender'); await expect(page.getByRole('alert')).toContainText('Prüfe, ob der lokale Server läuft'); });
test('Suche bleibt offen, wenn sie direkt nach dem Schließen wieder aufgeht', async ({ page }) => {
  await mitStand(page, { ruhig: true }); await page.goto('/quellen'); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await page.keyboard.press('Control+k'); await expect(page.getByRole('dialog')).toBeVisible();
  // Nur Microtasks abwarten: Das Fenster ist dann zu, sein close-Ereignis aber noch nicht eingetroffen.
  const warZu = await page.evaluate(async () => {
    const d = document.querySelector('dialog')!; [...document.querySelectorAll('button')].find((b) => b.textContent === 'Suche schließen')!.click();
    for (let i = 0; i < 100 && d.open; i++) await null;
    const zu = !d.open; dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true })); return zu;
  });
  expect(warZu).toBe(true);
  await page.waitForTimeout(500); expect(await page.evaluate(() => document.querySelector('dialog')!.open)).toBe(true);
});
test('Fehlgeschlagenes Speichern wird gemeldet und nachgeholt', async ({ page }) => {
  let versuche = 0; const gespeichert: string[] = [];
  await page.route('**/api/nutzer', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { version: 1 } }) : ++versuche === 1 ? r.fulfill({ status: 500 }) : (gespeichert.push(r.request().postData()!), r.fulfill({ json: { ok: true } }))));
  await page.goto('/quellen'); await page.getByLabel('Weniger Bewegung').check();
  await expect(page.getByText('Der lokale Server speichert gerade nicht.')).toBeVisible(); await expect(page.getByText('liegen nur auf diesem Rechner')).toBeVisible();
  expect(JSON.parse(gespeichert.at(-1)!).ruhig).toBe(true);
});
test('Klima: Monat, Kartenwahl, Ortssuche und Thema wirken auf Karte und Diagramm', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/klima'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas').first();
  await expect(grund).toHaveAttribute('data-stand', 't-1'); const vor = await grund.screenshot();
  await page.getByLabel('Zeitraum').fill('7'); await expect(grund).toHaveAttribute('data-stand', 't-7'); expect((await grund.screenshot()).equals(vor)).toBe(false);
  await page.getByLabel('Karte zeigt').selectOption('p'); await page.getByRole('button', { name: 'Ganzes Jahr' }).click(); await expect(grund).toHaveAttribute('data-stand', 'p-0'); await expect(page).toHaveURL(/feld=p/);
  // Klick auf die Sahara: Ort A wird zur Wüste
  const r = (await karte.boundingBox())!; await karte.click({ position: { x: r.width * 0.555, y: r.height * 0.33 } }); await expect(page.locator('.klima-befund').first()).toContainText('Wüste');
  await page.getByRole('button', { name: 'Ort B ändern' }).click(); await page.getByLabel('Ort B suchen').fill('singapur'); await page.getByRole('listbox', { name: 'Suchergebnisse' }).getByRole('option').first().click();
  await expect(page.locator('.klimadiagramm').nth(1)).toContainText('B: Singapur'); await expect(page.locator('.klima-befund').nth(1)).toContainText('Tropisches Regenwaldklima (Af)');
  await page.locator('.klimadiagramm').nth(1).getByText('Als Tabelle').click(); await expect(page.locator('.klimadiagramm').nth(1).getByRole('row')).toHaveCount(13);
  await page.getByRole('button', { name: /Auf der Karte zeigen: Bergen/ }).click(); await expect(grund).toHaveAttribute('data-stand', 't-1'); await expect(page.locator('.klimadiagramm').first()).toContainText('A: Bergen');
  expect(fehler).toEqual([]);
});
test('Klima: Karte mit der Tastatur, Abspielen und einfache Fassung', async ({ page }) => {
  await mitStand(page); await page.goto('/klima?a=0,0,Start&b=&monat=11'); await bildFertig(page); await page.locator('.klimakarte').focus(); for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowUp'); await page.keyboard.press('Enter');
  await expect(page.locator('.klimadiagramm').first()).toContainText('30,00° N'); const grund = page.locator('.klimakarte canvas').first();
  await page.getByRole('button', { name: 'Jahr abspielen' }).click(); await expect(grund).toHaveAttribute('data-stand', 't-12'); await expect(grund).toHaveAttribute('data-stand', 't-1'); await page.getByRole('button', { name: 'Anhalten' }).click();
  await expect(page.getByText('Wetter ist das, was gerade draußen passiert.')).toBeHidden(); await page.getByRole('button', { name: 'Einfach erklärt' }).click(); await expect(page.getByText('Wetter ist das, was gerade draußen passiert.')).toBeVisible();
});
test('Geologie: Ebenen, Ortsauskunft, Schnitte und eigene Linie', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/geologie'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas'), p = page.getByLabel('Ebenen und gewählter Ort');
  await expect(grund).toHaveAttribute('data-stand', /^grenzen,beben\|/); await p.getByLabel('Vulkane').check(); await expect(grund).toHaveAttribute('data-stand', /^grenzen,beben,vulkane\|/); await p.getByLabel(/Erdbeben ab/).uncheck(); await expect(page).toHaveURL(/ebenen=grenzen%2Cvulkane/);
  const r = (await karte.boundingBox())!, bei = (x: number, y: number) => ({ position: { x: r.width * x, y: r.height * y } });
  await karte.click(bei(0.83, 0.69)); await expect(p).toContainText('Australische Platte'); await expect(p).toContainText(/\d+\smm im Jahr nach (Norden|Nordosten)/);
  await p.getByLabel('Ort auf der Plattenkarte suchen').fill('valparaíso'); await page.getByRole('listbox', { name: 'Suchergebnisse' }).getByRole('option').first().click(); await expect(p.getByRole('heading', { name: 'Valparaíso' })).toBeVisible(); await expect(p).toContainText('Nazca-Platte'); await expect(p).toContainText('nähern sich');
  await page.getByRole('button', { name: 'Tonga', exact: true }).click(); const s = page.locator('.querschnitt'); await expect(s).toContainText('Schnitt Tonga'); expect(await s.locator('circle').count()).toBeGreaterThan(400); await s.getByText('Als Tabelle').click(); await expect(s.getByRole('row')).toHaveCount(8);
  // Zu kurze Linie wird abgelehnt, danach gilt eine Linie quer durch Südamerika
  await page.getByRole('button', { name: 'Eigenen Schnitt ziehen' }).click(); await karte.click(bei(0.28, 0.65)); await expect(page.getByText('Punkt A steht')).toBeVisible(); await karte.click(bei(0.281, 0.65)); await expect(page.getByText(/Wähle Punkt B neu/)).toBeVisible();
  await karte.click(bei(0.345, 0.65)); await expect(page).toHaveURL(/schnitt=-?\d/); await expect(s).toContainText('Schnitt von A nach B'); await expect(s).toContainText('Südamerikanische Platte'); expect(fehler).toEqual([]);
});
test('Geologie: Regler bis zum Erdkern und Themen stellen die Karte ein', async ({ page }) => {
  await mitStand(page, { ruhig: true }); await page.goto('/geologie'); await bildFertig(page); const a = page.locator('#erdaufbau'); await a.getByRole('slider').fill('6371'); await expect(a.getByRole('heading', { name: 'Innerer Erdkern' })).toBeVisible();
  await a.getByRole('button', { name: 'Äußerer Erdkern' }).click(); await expect(a).toContainText('kommen in Flüssigkeit nicht voran');
  await page.getByRole('button', { name: /Ansehen: Schnitt durch den Himalaya/ }).click(); await expect(page.locator('.querschnitt')).toContainText('Schnitt Himalaya'); await expect(page.locator('.klimakarte canvas')).toHaveAttribute('data-stand', /^grenzen,bewegung,beben\|/);
});
test('Erdgeschichte: Zeit, Ort, Zeitabschnitt, Ereignisse und Abspielen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/erdgeschichte'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas'), p = page.getByLabel('Zeitpunkt und Einstellungen');
  await expect(grund).toHaveAttribute('data-stand', '250'); await expect(p).toContainText('Trias'); await page.getByLabel('Zeitpunkt', { exact: true }).focus(); await page.keyboard.press('ArrowRight'); await expect(grund).toHaveAttribute('data-stand', '245');
  await p.getByLabel('Zeitabschnitt').selectOption({ label: 'Karbon' }); await expect(p).toContainText('Vor 330 Millionen Jahren'); await expect(grund).toHaveAttribute('data-stand', '330');
  const r = (await karte.boundingBox())!; await karte.click({ position: { x: r.width * 0.1, y: r.height * 0.5 } }); await expect(p).toContainText('Ozeanboden, den es heute nicht mehr gibt');
  await page.getByLabel('Heutigen Ort suchen').fill('mumbai'); await page.getByRole('listbox', { name: 'Suchergebnisse' }).getByRole('option').first().click(); await expect(page.locator('.klima-orte')).toContainText('Mumbai, vor 330 Millionen Jahren'); await expect(page.locator('.klima-orte')).toContainText(/° S/);
  await page.getByLabel('Ereignisse').selectOption('sterben'); await expect(page.locator('.ereignisse li')).toHaveCount(5); await page.getByRole('button', { name: /Asteroid trifft/ }).click(); await expect(grund).toHaveAttribute('data-stand', '65');
  await page.getByRole('button', { name: 'Bis heute abspielen' }).click(); await expect(grund).toHaveAttribute('data-stand', '0', { timeout: 20_000 }); await expect(p.getByText('Heute', { exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Bis heute abspielen' })).toBeVisible(); expect(fehler).toEqual([]);
});
test('Themen: Übersicht führt zum Abschnitt und die Suche findet Themen', async ({ page }) => {
  await mitStand(page, { ruhig: true }); await page.goto('/themen'); await page.getByRole('link', { name: 'Hotspots' }).click(); await expect(page).toHaveURL(/\/geologie#hotspots$/); await expect(page.locator('#hotspots')).toBeInViewport();
  await page.keyboard.press('Control+k'); await page.getByRole('dialog').getByRole('combobox').fill('superkontinente'); await expect(page.getByRole('option').first()).toContainText('Superkontinente'); await page.keyboard.press('Enter'); await expect(page).toHaveURL(/\/erdgeschichte#superkontinente$/);
});
test('Ozeane: Karte, Meerwahl, Strömungen und Themen wirken zusammen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/ozeane'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas').first(), stellen = page.locator('.klima-ort');
  await expect(grund).toHaveAttribute('data-stand', 'temperatur-0-strom'); await expect(stellen).toHaveCount(2); await expect(stellen.first()).toContainText('Tropischer Atlantik');
  await page.getByLabel('Zeitraum').fill('8'); await expect(grund).toHaveAttribute('data-stand', 'temperatur-8-strom'); await page.getByLabel('Strömungen an der Oberfläche').uncheck(); await expect(grund).toHaveAttribute('data-stand', 'temperatur-8');
  await page.getByLabel('Karte zeigt').selectOption('salz'); await expect(grund).toHaveAttribute('data-stand', 'salz-0'); await page.getByLabel('Meer für Stelle A').selectOption('Ostsee'); await expect(stellen.first()).toContainText('A: Ostsee');
  // Klick in die Sahara ändert nichts und sagt, warum. Klick in den Indischen Ozean setzt Stelle B.
  const r = (await karte.boundingBox())!; await karte.click({ position: { x: r.width * 0.555, y: r.height * 0.33 } }); await expect(page.getByRole('status').filter({ hasText: 'Dort ist Land' })).toBeVisible(); await expect(stellen.first()).toContainText('A: Ostsee');
  await page.getByRole('button', { name: 'Stelle B ändern' }).click(); await karte.click({ position: { x: r.width * 0.72, y: r.height * 0.6 } }); await expect(stellen.nth(1)).toContainText('B: Indischer Ozean'); await expect(page.getByText('Dort ist Land')).toBeHidden();
  const profil = page.locator('.linien').filter({ hasText: 'Temperatur nach Tiefe' }); await profil.getByText('Als Tabelle').click(); await expect(profil.getByRole('rowheader', { name: '1.000\u00a0m' })).toBeVisible();
  await page.getByRole('button', { name: 'Kuroshio auf der Karte zeigen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'temperatur-0-strom'); await expect(stellen.first()).toContainText('A: Kuroshio'); await expect(stellen.first()).toContainText('nach Osten');
  await page.getByRole('button', { name: /Auf der Karte zeigen: Relief des Meeresbodens/ }).click(); await expect(grund).toHaveAttribute('data-stand', 'tiefe-0'); await expect(page.locator('.bodenanteile li')).toHaveCount(8);
  expect(fehler).toEqual([]);
});
test('Ozeane: Zeigerwerte, Tastatur und Abspielen', async ({ page }) => {
  await mitStand(page); await page.goto('/ozeane?monat=11&a=-30,0,Start&b='); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas').first(), r = (await karte.boundingBox())!;
  await karte.hover({ position: { x: r.width * 0.72, y: r.height * 0.6 } }); await expect(page.locator('.klima-wert')).toContainText(/Indischer Ozean.*°C, Strömung \d+/);
  await karte.focus(); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Enter'); await expect(page.locator('.klima-ort').first()).toContainText(/° S/);
  await page.getByRole('button', { name: 'Jahr abspielen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'temperatur-12-strom'); await expect(grund).toHaveAttribute('data-stand', 'temperatur-1-strom'); await page.getByRole('button', { name: 'Anhalten' }).click();
});
test('Wasser an Land: Regentropfen, Fluss, Zoom, Kreislauf und Themen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/wasser'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas').first(), weg = page.locator('.wasserweg');
  await expect(weg).toContainText('Nordsee'); await expect(grund).toHaveAttribute('data-stand', /^ozean-\d+$/); await page.getByRole('button', { name: 'Flussgebiet heranholen' }).click(); await expect(grund).toHaveAttribute('data-stand', /-nah$/); await expect(page).toHaveURL(/nah=1/);
  // In der Nahansicht trifft ein Klick in die Mitte das Rheingebiet, zurück in der Weltansicht trifft derselbe Klick Afrika
  let r = (await karte.boundingBox())!; await karte.click({ position: { x: r.width * 0.5, y: r.height * 0.5 } }); await expect(weg).toContainText('Rhein,'); await expect(page.locator('#weg-titel')).toContainText('° N');
  await page.getByRole('button', { name: 'Ganze Welt zeigen' }).click(); await expect(grund).toHaveAttribute('data-stand', /^ozean-\d+$/); r = (await karte.boundingBox())!; await karte.click({ position: { x: r.width * 0.555, y: r.height * 0.55 } }); await expect(weg).toContainText('Kongo');
  await karte.click({ position: { x: r.width * 0.42, y: r.height * 0.5 } }); await expect(page.getByText('Dort ist Meer.')).toBeVisible(); await expect(weg).toContainText('Kongo');
  await page.getByLabel('Fluss ab seinem Oberlauf').selectOption({ label: 'Donau' }); await expect(weg.locator('.ziel')).toContainText('Schwarzes Meer'); await expect(weg.locator('.linien')).toContainText('So wächst oder schrumpft der Fluss'); await expect(page.getByText('Dort ist Meer.')).toBeHidden();
  await page.getByLabel('Startort suchen').fill('denver'); await page.getByRole('listbox', { name: 'Suchergebnisse' }).getByRole('option').first().click(); await expect(weg.locator('.ziel')).toContainText('Golf von Mexiko');
  await page.getByLabel('Karte zeigt').selectOption('eis'); await expect(grund).toHaveAttribute('data-stand', /^eis-/); await expect(page.locator('.pult')).toContainText('Anteil der Gletscher');
  await page.getByRole('button', { name: /Neubildung von Grundwasser/ }).click(); await expect(page.locator('.kreislauf-text')).toContainText('13.000'); await page.locator('.pfeil').first().click(); await expect(page.locator('.kreislauf-text')).toContainText('420.500');
  await page.getByRole('button', { name: /Auf der Karte zeigen: Den Okavango/ }).click(); await expect(weg.locator('.ziel')).toContainText('Okavangodelta'); await expect(weg.locator('.ziel')).toContainText('nichts zum Weltmeer');
  await page.getByRole('link', { name: 'Wasserstress je Land auf der Weltkarte' }).click(); await expect(page).toHaveURL(/\/karte\?wert=stress/); await expect(page.getByText('% der verfügbaren Süßwasservorräte').first()).toBeVisible();
  expect(fehler).toEqual([]);
});
test('Lebensräume: Ort, Klimaraum, Landnutzung, Arten, Riffe und Themen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/leben'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas').first(), titel = page.locator('#ort-titel'), antwort = page.locator('.klimaraum-antwort');
  await expect(titel).toHaveText('Bostalsee: Laub- und Mischwald'); await expect(page.locator('.lebensprofil')).toContainText('Paläarktis'); await expect(page.locator('.lebensprofil')).toContainText(/Acker \d+/); await expect(antwort).toContainText('Laub- und Mischwald');
  const r = (await karte.boundingBox())!; await karte.click({ position: { x: r.width * 0.51, y: r.height * 0.3 } }); await expect(titel).toContainText('Wüste'); await karte.click({ position: { x: r.width * 0.42, y: r.height * 0.45 } }); await expect(page.getByText('Dort ist Wasser.')).toBeVisible(); await expect(titel).toContainText('Wüste');
  await page.getByRole('button', { name: 'Nur Wüste und Halbwüste' }).click(); await expect(grund).toHaveAttribute('data-stand', 'biom-nur13'); await page.getByLabel('Beispielort für').selectOption({ label: 'Taiga' }); await expect(titel).toContainText('Taiga'); await expect(grund).toHaveAttribute('data-stand', 'biom-nur6'); await expect(page.getByText('Dort ist Wasser.')).toBeHidden();
  await page.getByLabel('Ort suchen').fill('manaus'); await page.getByRole('listbox', { name: 'Suchergebnisse' }).getByRole('option').first().click(); await expect(titel).toContainText('Tropischer Regenwald');
  // Klimaraum: Regler und Klick ins Bild
  await page.getByLabel(/^Niederschlag/).fill('0'); await expect(antwort).toContainText('Wüste und Halbwüste'); await page.getByLabel(/^Temperatur/).fill('-28'); await page.getByLabel(/^Niederschlag/).fill('4500'); await expect(antwort).toContainText('Dieses Klima gibt es heute nirgends an Land.');
  const bild = page.locator('.klimaraum svg'), k = (await bild.boundingBox())!; await bild.click({ position: { x: k.width * 0.88, y: k.height * 0.55 } }); await expect(antwort).toContainText('Tropischer Regenwald');
  // Landnutzung: Regler, Abspielen hält am letzten Jahr an
  await page.getByLabel('Karte zeigt').selectOption('acker'); await expect(grund).toHaveAttribute('data-stand', 'acker-2024-nur1'); await page.getByRole('button', { name: 'Nur Tropischer Regenwald' }).click(); const regler = page.getByRole('slider', { name: /^Jahr/ }); await regler.fill('18'); await expect(grund).toHaveAttribute('data-stand', 'acker-2020'); await page.getByRole('button', { name: 'Zeit abspielen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'acker-2024'); await expect(page.getByRole('button', { name: 'Zeit abspielen' })).toBeVisible();
  await karte.hover({ position: { x: r.width * 0.51, y: r.height * 0.3 } }); await expect(page.locator('.klima-wert')).toContainText(/Ackerland 2024: 0/);
  await page.getByRole('button', { name: 'Wildkaninchen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'acker-2024-wildkaninchen'); await expect(page.locator('.artenwahl')).toContainText('Rasterfelder im natürlichen Gebiet'); await expect(page.locator('.pult')).toContainText('vom Menschen gebracht'); await page.getByRole('button', { name: 'Funde ausblenden: Wildkaninchen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'acker-2024');
  await page.getByRole('button', { name: /Auf der Karte zeigen: Riffe/ }).click(); await expect(grund).toHaveAttribute('data-stand', 'biom-riffe'); await expect(page.getByLabel('Korallenriffe')).toBeChecked();
  await page.getByRole('button', { name: /Auf der Karte zeigen: Ackerland im Jahr 1850/ }).click(); await expect(grund).toHaveAttribute('data-stand', 'acker-1850'); await expect(page.locator('#landnutzung .linien')).toContainText('Acker und Weide der Erde');
  await page.getByRole('button', { name: 'Mangroven auf der Karte zeigen' }).click(); await expect(titel).toContainText('Mangroven'); expect(fehler).toEqual([]);
});
test('Weltkarte zeigt Lebensräume mit Auskunft am Ort', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/karte?ebenen=grenzen,lebensraeume&land=DEU'); await bildFertig(page); await expect(page.getByLabel('Lebensräume')).toBeChecked();
  const f = page.locator('.karten-flaeche'), r = (await f.boundingBox())!; await f.click({ position: { x: r.width / 2, y: r.height / 2 } }); await expect(page.getByText(/Natürlicher Lebensraum/)).toBeVisible(); await page.getByText('Farben der Lebensräume').click(); await expect(page.getByText('Mangroven')).toBeVisible(); expect(fehler).toEqual([]);
});
test('Bevölkerung: Karte, Zeit, Altersaufbau, Wanderung, Städte und Themen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/bevoelkerung'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas').first(), wert = page.locator('.klima-wert'), titel = page.locator('#wanderung-titel');
  await expect(grund).toHaveAttribute('data-stand', 'dichte-2025-DEU'); await expect(titel).toHaveText('Wanderung: Deutschland'); const r = (await karte.boundingBox())!, sahara = { x: r.width * 0.51, y: r.height * 0.3 }, meer = { x: r.width * 0.42, y: r.height * 0.45 };
  // Klick wählt ein Land, im Meer bleibt die Wahl
  await karte.click({ position: { x: r.width * 0.34, y: r.height * 0.55 } }); await expect(titel).toHaveText('Wanderung: Brasilien'); await karte.click({ position: meer }); await expect(page.getByText('Dort liegt kein Land.')).toBeVisible(); await expect(titel).toHaveText('Wanderung: Brasilien');
  await karte.hover({ position: sahara }); await expect(wert).toContainText(/unbewohnt|Einwohner je km²/); await page.getByLabel('Karte zeigt').selectOption('median'); await expect(grund).toHaveAttribute('data-stand', 'median-2025-BRA'); await karte.hover({ position: sahara }); await expect(wert).toContainText(/\d Jahre/);
  // Das Meer behält seine Farbe: kein umgeklapptes Gebiet übermalt die Karte
  const farbe = await grund.evaluate((c: HTMLCanvasElement) => [...c.getContext('2d')!.getImageData(Math.round(c.width * 0.42), Math.round(c.height * 0.45), 1, 1).data]); expect(farbe[2]).toBeGreaterThan(farbe[0] * 1.8);
  // Zeit: Abspielen hält am letzten Jahr an, Städte gibt es nur für 1975 bis 2050
  await page.getByRole('slider', { name: /^Jahr/ }).fill('28'); await expect(grund).toHaveAttribute('data-stand', 'median-2090-BRA'); await page.getByLabel(/^Städte ab/).check(); await expect(page.getByText('Städte gibt es nur für 1975 bis 2050.')).toBeVisible(); await page.getByRole('button', { name: 'Zeit abspielen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'median-2100-BRA'); await expect(page.getByRole('button', { name: 'Zeit abspielen' })).toBeVisible();
  // Altersaufbau
  await page.getByLabel('Land', { exact: true }).selectOption({ label: 'Japan' }); await expect(page.locator('.pyramide').first()).toContainText('Japan 2025'); await page.getByRole('button', { name: '1950', exact: true }).click(); await expect(page.locator('.pyramide').first()).toContainText('Japan 1950'); await expect(page.getByLabel(/^Altersaufbau Nigeria 1950/)).toBeVisible();
  await page.getByLabel('Vergleichen mit').selectOption({ label: 'Antarktis' }); await expect(page.getByText('Für Antarktis veröffentlichen die Vereinten Nationen keine eigenen Bevölkerungszahlen.')).toBeVisible();
  // Wanderung und Städte
  await page.getByRole('button', { name: 'Ziele auf der Karte zeigen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'median-2100-JPN-hin'); await expect(page.locator('.legende-block')).toContainText('Wohnländer von Menschen aus Japan');
  await page.getByLabel('Stadt in das Diagramm aufnehmen').selectOption('Dhaka'); await expect(page.getByRole('button', { name: 'Dhaka entfernen' })).toBeVisible(); await expect(page.getByLabel('Stadt in das Diagramm aufnehmen')).toBeDisabled(); await page.getByRole('button', { name: 'Tokio entfernen' }).click(); await expect(page.getByLabel('Stadt in das Diagramm aufnehmen')).toBeEnabled();
  await page.getByLabel('Rangliste für').selectOption('1975'); await expect(page.locator('#staedte-titel ~ .rollbar tbody tr').first()).toContainText('1. Tokio'); await page.getByRole('button', { name: 'Tokio auf der Karte zeigen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'dichte-2025-JPN-nah-staedte');
  // Themen stellen die Karte ein
  await page.getByRole('button', { name: /Auf der Karte zeigen: Herkunft der Zugewanderten/ }).click(); await expect(grund).toHaveAttribute('data-stand', 'netto-2025-DEU-her'); await expect(page.getByText('Im Raster dieser Karte lebt 2025')).toBeVisible(); await expect(page.locator('#uebergang')).toContainText('Geburten und Sterbefälle: Deutschland');
  expect(fehler).toEqual([]);
});
test('Wirtschaft: Karte, Zeit, Verkehrsnetz, Ländervergleich und Themen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/wirtschaft'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas').first(), wert = page.locator('.klima-wert'), arbeit = page.locator('#arbeit-titel + .klima-paar'), strom = page.locator('#strom-titel + .klima-paar');
  await expect(grund).toHaveAttribute('data-stand', 'bipp-2025-DEU'); await expect(arbeit).toContainText('Beschäftigte: Indien'); const r = (await karte.boundingBox())!, brasilien = { x: r.width * 0.34, y: r.height * 0.55 }, meer = { x: r.width * 0.42, y: r.height * 0.45 };
  await karte.hover({ position: brasilien }); await expect(wert).toContainText(/Brasilien: [\d.]+ Dollar/); await karte.hover({ position: meer }); await expect(wert).toHaveText('Meer');
  await karte.click({ position: brasilien }); await expect(arbeit).toContainText('Beschäftigte: Brasilien'); await karte.click({ position: meer }); await expect(page.getByText('Dort liegt kein Land.')).toBeVisible(); await expect(arbeit).toContainText('Beschäftigte: Brasilien');
  // Jede Kennzahl hat eigene Jahre, das Abspielen hält am letzten an
  await page.getByLabel('Karte zeigt').selectOption('fossil'); await expect(grund).toHaveAttribute('data-stand', 'fossil-2021-BRA'); await page.getByRole('slider', { name: /^Jahr/ }).fill('2019'); await expect(grund).toHaveAttribute('data-stand', 'fossil-2019-BRA'); await page.getByRole('button', { name: 'Zeit abspielen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'fossil-2021-BRA'); await expect(page.getByRole('button', { name: 'Zeit abspielen' })).toBeVisible();
  // Verkehrsnetz dämpft Karte und Legende
  const muster = page.locator('.legende-block li i').first(), vorher = await muster.getAttribute('style'); await page.getByLabel('Bahnstrecken').check(); await page.getByLabel('Häfen', { exact: true }).check(); await expect(grund).toHaveAttribute('data-stand', 'fossil-2021-BRA-bahnen,haefen'); await expect(page).toHaveURL(/wege=bahnen/); expect(await muster.getAttribute('style')).not.toBe(vorher); await expect(page.getByText('nicht überall gleich vollständig')).toBeVisible();
  await page.getByRole('button', { name: 'Brasilien heranholen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'fossil-2021-BRA-nah-bahnen,haefen'); await page.getByRole('button', { name: 'Ganze Welt zeigen' }).click();
  // Ländervergleich
  await page.getByLabel('Land', { exact: true }).selectOption({ label: 'Norwegen' }); await page.getByLabel('Vergleichen mit').selectOption({ label: 'Polen' }); await expect(strom.locator('.stapel').first()).toContainText('Strom: Norwegen'); await expect(strom.locator('.stapel').last().locator('.stapelwerte')).toContainText('72,5');
  const saeulen = strom.locator('svg').last(); await saeulen.scrollIntoViewIfNeeded(); const s = (await saeulen.boundingBox())!; await saeulen.hover({ position: { x: s.width * 0.6, y: s.height * 0.4 } }); await expect(strom.locator('.stapelwerte').last().locator('thead')).toContainText(/200\d|201\d/); await strom.getByText('Alle Jahre als Tabelle').last().click(); await expect(strom.getByRole('group', { name: 'Tabelle: Strom: Polen' }).locator('tbody tr').first()).toContainText('2021');
  await page.getByLabel('Vergleichen mit').selectOption({ label: 'Antarktis' }); await expect(page.getByText('Für Antarktis nennt die Quelle keine Beschäftigten.')).toBeVisible(); await expect(page.getByText('Für Antarktis gibt es keine vollständigen Angaben zum Strom.')).toBeVisible();
  // Das Dreiecksdiagramm zeigt beide Länder, Jahr und Hilfslinien lassen sich wählen
  await page.getByLabel('Land', { exact: true }).selectOption({ label: 'Deutschland' }); await page.getByLabel('Vergleichen mit').selectOption({ label: 'Indien' }); const dreieck = page.locator('.dreieck'), stand = dreieck.locator('thead'), linie = dreieck.locator('.ablesen').first();
  await expect(dreieck.locator('.bahn')).toHaveCount(2); await expect(stand).toContainText('2025'); await dreieck.getByRole('slider', { name: /^Stand im Jahr/ }).fill('1991'); await expect(stand).toContainText('1991'); const fuer = await linie.getAttribute('d'); await dreieck.getByLabel('Indien').check(); expect(await linie.getAttribute('d')).not.toBe(fuer);
  // Themen stellen die Karte ein
  await page.getByRole('button', { name: 'Auf der Karte zeigen: Deutschland mit Bahnen und Straßen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'bipp-2025-DEU-nah-strassen,bahnen'); expect(fehler).toEqual([]);
});
test('Weltkarte zeigt das Verkehrsnetz mit Auskunft zu Hafen und Flughafen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/karte?ebenen=grenzen,strassen,bahnen,flughaefen&ort=8.57,50.05,8'); await bildFertig(page); await expect(page.getByLabel('Flughäfen')).toBeChecked(); await expect(page.getByLabel('Häfen', { exact: true })).not.toBeChecked();
  await expect(page.getByText('eine Auswahl großer Strecken')).toBeVisible(); await page.locator('.maplibregl-canvas').focus(); await page.keyboard.press('Enter'); await expect(page.getByText('(FRA)')).toBeVisible();
  await page.goto('/karte?ebenen=grenzen,haefen&ort=103.722,1.293,8'); await bildFertig(page); await page.locator('.maplibregl-canvas').focus(); await page.keyboard.press('Enter'); await expect(page.locator('.pult').getByText(/^Hafen /)).toBeVisible(); expect(fehler).toEqual([]);
});
test('Politik: Organisationen, Grenzen im Lauf der Zeit und Geschichte eines Gebiets', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/politik'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas').first(), wert = page.locator('.klima-wert');
  await expect(grund).toHaveAttribute('data-stand', 'bund-un-2026-DEU'); await expect(page.getByText('193 Mitgliedsländer')).toBeVisible(); const r = (await karte.boundingBox())!, brasilien = { x: r.width * 0.34, y: r.height * 0.55 }, meer = { x: r.width * 0.42, y: r.height * 0.45 };
  await karte.hover({ position: brasilien }); await expect(wert).toHaveText('Brasilien: Mitglied seit 1945'); await karte.hover({ position: meer }); await expect(wert).toHaveText('Meer');
  await page.getByLabel('Organisation', { exact: true }).selectOption('eu'); await expect(grund).toHaveAttribute('data-stand', 'bund-eu-2026-DEU'); await expect(page.getByText('27 Mitgliedsländer')).toBeVisible(); await expect(page.locator('.legende-block')).toContainText('ausgeschieden'); await page.getByRole('slider', { name: /^Jahr/ }).fill('2004'); await expect(page.getByText('25 Mitgliedsländer')).toBeVisible(); await expect(page.locator('.legende-block')).toContainText('2004 beigetreten');
  await page.getByText('Mitglieder nach Beitrittsjahr').click(); await expect(page.getByRole('row', { name: /^2004/ })).toContainText('Polen'); await page.getByRole('slider', { name: /^Jahr/ }).fill('2025'); await page.getByRole('button', { name: 'Zeit abspielen' }).click(); await expect(grund).toHaveAttribute('data-stand', 'bund-eu-2026-DEU'); await expect(page.getByRole('button', { name: 'Zeit abspielen' })).toBeVisible();
  // Historische Grenzen
  await page.getByLabel('Karte zeigt').selectOption('grenzen'); await expect(grund).toHaveAttribute('data-stand', 'grenzen-2019'); await expect(page.getByText('Krim ab 2014 bei Russland')).toBeVisible(); await page.getByRole('slider', { name: /^Jahr/ }).fill('1910'); await expect(grund).toHaveAttribute('data-stand', 'grenzen-1910'); await expect(page.getByText('Krim ab 2014 bei Russland')).toHaveCount(0); await karte.hover({ position: brasilien }); await expect(wert).toHaveText('Brasilien: unabhängiger Staat');
  await karte.click({ position: meer }); await expect(page.getByText('Dort liegt kein erfasstes Gebiet.')).toBeVisible(); await karte.click({ position: brasilien }); await expect(grund).toHaveAttribute('data-stand', 'grenzen-1910-140'); await expect(page.getByLabel('Gebiet hervorheben')).toHaveValue('140'); await expect(page.getByRole('heading', { name: 'Geschichte dieses Gebiets: Brasilien' })).toBeVisible();
  await page.goto('/politik?feld=grenzen&jahr=2010'); await page.getByRole('button', { name: 'Weiter zu 2011' }).click(); const liste = page.getByRole('list', { name: 'Veränderungen 2011' }); await expect(liste).toContainText('Südsudan neu auf der Karte'); await liste.getByRole('button', { name: 'Südsudan' }).click(); await expect(grund).toHaveAttribute('data-stand', 'grenzen-2011-626'); await expect(page.getByRole('heading', { name: 'Geschichte dieses Gebiets: Südsudan' })).toBeVisible(); expect(fehler).toEqual([]);
});
test('Politik: Staatsformen, Meereszonen, Antarktis, Steckbrief und umstrittene Gebiete', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/politik?feld=form'); await bildFertig(page); const karte = page.locator('.klimakarte'), grund = karte.locator('canvas').first(), wert = page.locator('.klima-wert'), steckbrief = page.locator('section[aria-labelledby="staat-titel"]');
  const r = (await karte.boundingBox())!, brasilien = { x: r.width * 0.34, y: r.height * 0.55 }; await karte.hover({ position: brasilien }); await expect(wert).toHaveText(/^Brasilien: Präsidentielle Republik/); await page.getByLabel('Karte zeigt').selectOption('aufbau'); await karte.hover({ position: { x: brasilien.x + 2, y: brasilien.y } }); await expect(wert).toHaveText('Brasilien: Bundesstaat'); await karte.click({ position: brasilien }); await expect(steckbrief).toContainText('BRICS');
  await steckbrief.getByLabel('Land', { exact: true }).selectOption({ label: 'Frankreich' }); await page.getByLabel('Karte zeigt').selectOption('meer'); await expect(grund).toHaveAttribute('data-stand', 'meer-FRA'); await expect(steckbrief).toContainText(/9,\d+ Mio\.\skm²/); await steckbrief.getByRole('button', { name: 'Schweiz' }).click(); await expect(steckbrief).toContainText('keine eigene Zone im Datensatz');
  // Westlich von Portugal liegt eine Zone, mitten im Südatlantik keine
  await karte.click({ position: { x: r.width * 0.478, y: r.height * 0.215 } }); await expect(grund).toHaveAttribute('data-stand', /meer-(PRT|ESP|IRL|GBR|FRA)/); await karte.hover({ position: { x: r.width * 0.42, y: r.height * 0.45 } }); await expect(wert).toHaveText('Hohe See oder keine Angabe');
  await page.getByLabel('Karte zeigt').selectOption('antarktis'); await expect(grund).toHaveAttribute('data-stand', /^antarktis/); const a = (await karte.boundingBox())!, m = { x: a.width / 2, y: a.height / 2 }; await karte.hover({ position: { x: m.x + 60, y: m.y + 40 } }); await expect(wert).toHaveText('Anspruch: Australien'); await karte.hover({ position: { x: m.x - 60, y: m.y + 5 } }); await expect(wert).toHaveText('Hier erhebt kein Staat Anspruch');
  // Themen und Konflikte
  await page.locator('#europa').getByRole('button', { name: 'Auf der Karte zeigen: EU-Mitglieder heute' }).click(); await expect(grund).toHaveAttribute('data-stand', 'bund-eu-2026-DEU-nah');
  await page.goto('/politik#zypern'); await expect(page.locator('#zypern')).toHaveAttribute('open', ''); await expect(page.locator('#zypern dt').first()).toBeVisible(); await page.locator('#zypern').getByRole('link', { name: 'Auf der Weltkarte ansehen' }).click(); await bildFertig(page); await expect(page).toHaveURL(/umstritten&ort=/); await expect(page.getByLabel(/Umstritten/)).toBeChecked(); expect(fehler).toEqual([]);
});
test('Quiz: eine ganze Runde nur mit der Tastatur, Ergebnis steht danach in der Übersicht', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/quiz/hauptstaedte');
  for (let i = 1; i <= 10; i++) { await expect(page.getByText(`Aufgabe ${i} von 10`)).toBeVisible(); await expect(page.locator('.antworten button')).toHaveCount(4); await page.keyboard.press('1'); await expect(page.locator('.aufloesung')).toContainText(/Richtig\.|Leider falsch\./); await expect(page.locator('.antworten .gut')).toHaveCount(1); await expect(page.getByRole('button', { name: i === 10 ? 'Ergebnis ansehen' : 'Nächste Aufgabe' })).toBeFocused(); await page.keyboard.press('Enter'); }
  const ende = page.getByRole('heading', { name: /^\d+ von 10 richtig$/ }); await expect(ende).toBeFocused(); const gut = (await ende.textContent())!.split(' ')[0]; await page.locator('.ende').getByRole('link', { name: 'Zur Lernübersicht' }).click(); await expect(page.getByText(`Bestes Ergebnis: ${gut} von 10`)).toBeVisible(); await expect(page.locator('.lernstand')).toContainText('Bisher 10 Antworten'); expect(fehler).toEqual([]);
});
test('Quiz: Karte, Zahl, Reihenfolge, Zuordnung und Text, danach ist nichts mehr zu wiederholen', async ({ page }) => {
  const fehler = fehlerliste(page), ids = ['laender.BRA', 'kartenkunde.massstab', 'geologie.korngroessen', 'klima.koeppen-gruppen', 'hauptstaedte.FRA']; await mitStand(page, { ruhig: true, bildung: 3, kartei: Object.fromEntries(ids.map((id, i) => [id, [0, i + 1, 0, 1]])) });
  await page.goto('/lernen'); await expect(page.getByRole('heading', { name: '5 Aufgaben zu wiederholen' })).toBeVisible(); await page.getByRole('link', { name: 'Jetzt wiederholen' }).click(); const frage = page.locator('.aufgabe h2'), loesung = page.locator('.aufloesung'), weiter = page.getByRole('button', { name: /^(Nächste Aufgabe|Ergebnis ansehen)$/ }), pruefen = page.getByRole('button', { name: 'Prüfen' });
  await expect(frage).toHaveText('Klicke auf dieses Land: Brasilien'); await bildFertig(page); const karte = page.locator('.klimakarte'), r = (await karte.boundingBox())!; await karte.click({ position: { x: r.width * 0.42, y: r.height * 0.45 } }); await expect(page.getByText('Dort liegt Meer. Klicke auf ein Land.')).toBeVisible(); await karte.click({ position: { x: r.width * 0.34, y: r.height * 0.55 } }); await expect(loesung).toContainText('Richtig.'); await expect(karte.locator('canvas').first()).toHaveAttribute('data-stand', 'welt-geloest'); await weiter.click();
  await expect(frage).toContainText('1:50.000'); const feld = page.getByLabel('Antwort (Kilometer)'); await feld.fill('zwei'); await pruefen.click(); await expect(page.getByRole('alert')).toContainText('Gib eine Zahl ein'); await feld.fill('2,0'); await feld.press('Enter'); await expect(loesung).toContainText('Richtig.'); await weiter.click();
  const reihe = ['Kies', 'Sand', 'Schluff', 'Ton']; for (const [ziel, x] of reihe.entries()) for (let n = 0; n < 4 && (await page.locator('.folge li').nth(ziel).textContent())?.startsWith(x) !== true; n++) await page.getByRole('button', { name: `${x} nach oben` }).click(); await pruefen.click(); await expect(loesung).toContainText('Richtig.'); await weiter.click();
  for (const [a, b] of [['A', 'tropisch'], ['B', 'trocken'], ['C', 'gemäßigt'], ['D', 'kontinental mit kaltem Winter'], ['E', 'polar']]) await page.getByLabel(a, { exact: true }).selectOption(b); await pruefen.click(); await expect(loesung).toContainText('Richtig.'); await weiter.click();
  await expect(frage).toContainText('Frankreich'); await page.getByLabel('Antwort', { exact: true }).fill('pariss'); await pruefen.click(); await expect(loesung).toContainText('Richtig.'); await weiter.click(); await expect(page.getByRole('heading', { name: '5 von 5 richtig' })).toBeVisible();
  await page.locator('.ende').getByRole('link', { name: 'Zur Lernübersicht' }).click(); await expect(page.getByRole('heading', { name: 'Heute ist nichts zu wiederholen' })).toBeVisible(); await page.getByRole('button', { name: 'Lernstand löschen' }).click(); await page.getByRole('button', { name: 'Ja, löschen' }).click(); await expect(page.getByRole('heading', { name: 'Noch keine Aufgabe gelöst' })).toBeVisible(); expect(fehler).toEqual([]);
});
test('Lernen: Lernpfad abhaken, Gebiet und Stufe wählen, vom Thema zu den Aufgaben', async ({ page }) => {
  const fehler = fehlerliste(page), gesendet: Record<string, unknown>[] = []; await mitStand(page, { ruhig: true }); page.on('request', (r) => { if (r.url().endsWith('/api/nutzer') && r.method() === 'PUT') gesendet.push(r.postDataJSON() as Record<string, unknown>); }); await page.goto('/lernen');
  await page.getByRole('radio', { name: 'Grundschule' }).check(); const pfad = page.locator('.pfadteil').first(); await expect(pfad).toContainText('Deine erste Weltreise'); if (!(await pfad.getAttribute('open').then((x) => x !== null))) await pfad.locator('summary').click(); await pfad.getByRole('checkbox').first().check(); await expect(pfad).toContainText('1 von 5 erledigt'); await expect.poll(() => gesendet.at(-1)).toMatchObject({ bildung: 1, erledigt: ['erste-weltreise/0'] });
  await page.getByLabel('Gebiet', { exact: true }).selectOption('ozeanien'); await expect(page.locator('a[href="/quiz/nachbarn"]')).toContainText('Immer für die ganze Welt'); await page.locator('a[href="/quiz/laender?bereich=ozeanien"]').click(); await expect(page.getByLabel('Gebiet', { exact: true })).toHaveValue('ozeanien'); await expect(page.getByText('Aufgabe 1 von')).toBeVisible();
  await page.goto('/klima#temperatur'); await page.locator('#temperatur').getByRole('link', { name: /Aufgabe/ }).click(); await expect(page.getByText('Thema: ')).toBeVisible(); await expect(page.getByText('Aufgabe 1 von 1')).toBeVisible(); await page.getByRole('button', { name: 'Überspringen' }).click(); await expect(page.getByRole('heading', { name: 'Keine Aufgabe beantwortet' })).toBeVisible(); expect(fehler).toEqual([]);
});
test('Simulation: starten, anhalten, einzelne Schritte, Zeitregler, Zurücksetzen und Werte in der Adresse', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/simulation/erdbebenwellen'); const zeit = page.getByLabel(/^Zeitpunkt/), werte = page.locator('.ergebnisse');
  await expect(werte).toContainText('Noch unterwegs.'); await page.getByRole('button', { name: 'Starten' }).click(); await expect.poll(async () => Number(await zeit.inputValue())).toBeGreaterThan(3); await page.getByRole('button', { name: 'Anhalten' }).click();
  const n = Number(await zeit.inputValue()); await page.waitForTimeout(400); expect(Number(await zeit.inputValue())).toBe(n); await page.getByRole('button', { name: 'Einen Schritt vor, 10 Sekunden' }).click(); await expect(zeit).toHaveValue(String(n + 1)); await page.getByRole('button', { name: 'Einen Schritt zurück, 10 Sekunden' }).click(); await expect(zeit).toHaveValue(String(n));
  await zeit.fill('61'); await expect(werte).toContainText('Schon angekommen.'); await page.getByLabel(/^Entfernung der Station/).fill('110'); await expect(werte).toContainText('Die Station liegt im Schatten des Kerns.'); await expect(page).toHaveURL(/ort=110/);
  await page.reload(); await expect(page.getByLabel(/^Entfernung der Station/)).toHaveValue('110'); await page.getByRole('button', { name: 'Zurücksetzen' }).click(); await expect(page.getByLabel(/^Entfernung der Station/)).toHaveValue('60'); await expect(zeit).toHaveValue('0'); await expect(page.getByRole('button', { name: 'Zurücksetzen' })).toBeDisabled(); await expect(page).not.toHaveURL(/ort=/);
  await zeit.fill('156'); await page.getByRole('button', { name: 'Noch einmal' }).click(); await expect.poll(async () => Number(await zeit.inputValue())).toBeLessThan(60); expect(fehler).toEqual([]);
});
test('Simulation: Versuch, Land wechseln, Suche und Verweis auf die Grenzen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/simulationen'); await page.getByRole('link', { name: /^Bevölkerungswachstum/ }).click(); const land = page.getByLabel('Land', { exact: true }), kinder = page.getByLabel(/^Kinder je Frau/), pyramide = page.locator('.pyramide');
  await expect(land).toHaveValue('DEU'); await expect(pyramide).toContainText('Deutschland 2025'); await land.selectOption('NGA'); await expect(pyramide).toContainText('Nigeria 2025'); await expect(page).toHaveURL(/wahl=NGA/);
  await page.getByRole('button', { name: 'Südkorea mit 2,1 Kindern je Frau' }).click(); await expect(land).toHaveValue('KOR'); await expect(kinder).toHaveValue('2.1'); await expect(pyramide).toContainText('Südkorea 2025'); await page.getByLabel(/^Zeitpunkt/).fill('15'); await expect(pyramide).toContainText('Südkorea 2100 Modellrechnung'); await expect(page.locator('.ergebnisse')).toContainText('Projektion der Vereinten Nationen');
  await page.getByRole('link', { name: 'Alle Grenzen des Modells' }).click(); await expect(page.locator('#grenzen')).toBeInViewport(); await page.keyboard.press('Control+k'); await page.keyboard.type('gletschersch'); await expect(page.getByRole('option').first()).toContainText('Simulation'); await page.keyboard.press('Enter'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gletscherschmelze');
  await page.getByRole('button', { name: 'Fünf Grad wärmer' }).click(); await page.getByLabel(/^Zeitpunkt/).fill('150'); await expect(page.locator('.ergebnisse')).toContainText('Der Gletscher ist verschwunden.'); expect(fehler).toEqual([]);
});
test('Speichern: nie zwei Anfragen zugleich, der letzte Stand kommt an', async ({ page }) => {
  await mitStand(page, { ruhig: false }); let offen = 0, meist = 0, weiter = () => {}; const staende: boolean[] = [], geklickt = new Promise<void>((w) => { weiter = w; });
  await page.route('**/api/nutzer', async (r) => { if (r.request().method() !== 'PUT') return r.fallback(); offen++; meist = Math.max(meist, offen); staende.push((r.request().postDataJSON() as { ruhig: boolean }).ruhig); await geklickt; offen--; await r.fulfill({ json: { ok: true } }); });
  await page.goto('/quellen'); const schalter = page.getByLabel('Weniger Bewegung'); for (let i = 0; i < 3; i++) { await schalter.click(); await page.waitForTimeout(600); }
  // Die erste Anfrage bleibt offen, bis alle Klicks da sind. So hängt das Ergebnis nicht vom Tempo des Rechners ab.
  await expect.poll(() => staende.length).toBe(1); weiter();
  await expect(schalter).toBeChecked(); await expect.poll(() => [staende.length, staende.at(-1), offen], { timeout: 10_000 }).toEqual([2, true, 0]); expect(meist).toBe(1);
});

test('Lehrplan: vom Themenfeld zum Thema und zur Übungsrunde', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true, bildung: 3 }); await page.goto('/lernen'); await page.getByRole('link', { name: 'Themen und Aufgaben nach dem Lehrplan' }).click(); await expect(page.getByRole('heading', { level: 1, name: 'Lehrplan Saarland' })).toBeVisible();
  const feld = page.locator('details#ep-klima'); await feld.locator('summary').click(); await expect(feld.getByText('Vorhanden', { exact: true }).first()).toBeVisible(); await expect(page.getByText(/^Es fehlt: /)).toHaveCount(readFileSync('content/lehrplan.yaml', 'utf8').split('stand: teils').length - 1);
  await feld.getByRole('link', { name: /Aufgaben zu diesem Themenfeld$/ }).click(); await expect(page.getByRole('heading', { level: 1, name: 'Klima als Lebensgrundlage' })).toBeVisible(); await expect(page.getByText(/^Aufgabe 1 von/)).toBeVisible();
  await page.getByRole('link', { name: 'Alle Inhalte dieses Themenfelds im Lehrplan' }).click(); await expect(page.locator('details#ep-klima')).toHaveAttribute('open', ''); await page.locator('details#ep-klima').getByRole('link', { name: 'Treibhauseffekt', exact: true }).click(); await expect(page).toHaveURL(/\/klima#treibhauseffekt$/); expect(fehler).toEqual([]);
});
test('Quiz: Flüsse und Gebirge auf der stummen Karte, Gebiet Deutschland', async ({ page }) => {
  test.slow(); // zehn Kartenrunden, unter Last mehr als 90 Sekunden
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/quiz/gelaende?bereich=deutschland'); await expect(page.getByLabel('Gebiet', { exact: true }).locator('option')).toHaveText(['Ganze Welt', 'Deutschland', 'Europa']);
  const frage = page.locator('.aufgabe h2'), karte = page.locator('.klimakarte'), loesung = page.locator('.aufloesung'); let geklickt = 0;
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`Aufgabe ${i} von 10`)).toBeVisible(); await bildFertig(page); const benennen = /^Wie heißt/.test((await frage.textContent())!); await expect(karte.locator('canvas').first()).toHaveAttribute('data-stand', benennen ? 'deutschland-geloest' : 'deutschland-offen');
    // Die linke obere Ecke liegt in der Nordsee, dort ist kein Ziel in der Nähe.
    if (benennen) await page.keyboard.press('1'); else { geklickt++; await karte.click({ position: { x: 12, y: 12 } }); await expect(loesung).toContainText(/Leider falsch\. Dein Klick liegt \d+\skm vom (Fluss|Gebirge) entfernt\./); await expect(karte.locator('canvas').first()).toHaveAttribute('data-stand', 'deutschland-geloest'); }
    await page.getByRole('button', { name: i === 10 ? 'Ergebnis ansehen' : 'Nächste Aufgabe' }).click();
  }
  expect(geklickt).toBeGreaterThan(0); await expect(page.getByRole('heading', { name: /^\d+ von 10 richtig$/ })).toBeVisible(); await page.goto('/lernen?bereich=deutschland'); await expect(page.locator('.themenliste a[href="/quiz/laender?bereich=europa"]')).toContainText('Hier für ganz Europa'); await expect(page.locator('a[href="/quiz/staedte?bereich=deutschland"]')).toBeVisible(); expect(fehler).toEqual([]);
});
test('Seitenverzeichnis: Abschnitte am Rechner, aufklappbar am Handy', async ({ page }) => {
  await page.goto('/wirtschaft'); const nav = page.getByRole('navigation', { name: 'Auf dieser Seite' }), knopf = nav.getByRole('button', { name: 'Auf dieser Seite' });
  await expect(nav.getByText('Landwirtschaft und Ernährung', { exact: true })).toBeVisible(); await expect(knopf).toBeHidden();
  await page.setViewportSize({ width: 390, height: 800 }); await expect(nav.getByRole('link', { name: 'Terms of Trade' })).toBeHidden();
  await knopf.click(); await nav.getByRole('link', { name: 'Terms of Trade' }).click(); await expect(page.locator('#terms-of-trade h2')).toBeInViewport(); await expect(knopf).toHaveAttribute('aria-expanded', 'false');
});
test('HDI und Gini: Karte, Vergleich und Quelle', async ({ page }) => {
  await page.goto('/karte?wert=hdi'); await expect(page.getByText('Alle Werte gelten für 2025.')).toBeVisible();
  await page.goto('/vergleich?laender=DEU,IND'); const zeile = page.getByRole('row', { name: /^Index der menschlichen Entwicklung/ }); await expect(zeile).toContainText('0,963'); await expect(zeile).toContainText('0,700'); await expect(page.getByRole('row', { name: /^Ungleichheit der Einkommen/ })).toContainText('23');
  await page.goto('/land/DEU'); await expect(page.getByRole('row', { name: /^Index der menschlichen Entwicklung/ }).getByRole('link', { name: 'UNDP' })).toHaveAttribute('href', '/quellen#undp');
});
test('Deutschland: Gebiet wählen, Kennwert, Ebene, Suche, Rangliste und Vergleich', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/deutschland'); await bildFertig(page); const karte = page.locator('.karten-flaeche'), blatt = page.getByRole('region', { name: 'Gewähltes Gebiet' }), r = (await karte.boundingBox())!;
  await expect(blatt).toHaveCount(0); await karte.click({ position: { x: r.width / 2, y: r.height / 2 } }); await expect(blatt).toContainText('Einwohner'); await expect(blatt).toContainText(/Platz [\d.]+ von 400 Kreisen/); await expect(page).toHaveURL(/gebiet=\d{5}/);
  await page.getByLabel('Grenzen').selectOption('gemeinden'); await expect(karte).toHaveAttribute('data-bereit', 'ja', { timeout: 60_000 }); await page.getByLabel('Karte zeigt').selectOption('bip'); await expect(page.getByLabel('Grenzen')).toHaveValue('kreise'); await expect(page.locator('.legende-block')).toContainText('Euro je Einwohner');
  await page.getByLabel('Land, Kreis oder Gemeinde suchen').fill('Nohfelden'); await expect(page.getByRole('option', { name: /Nohfelden/ })).toBeVisible(); await page.keyboard.press('Enter'); await expect(blatt.getByRole('heading')).toHaveText('Nohfelden'); await expect(blatt).toContainText('keine Angabe'); await blatt.getByRole('button', { name: 'Landkreis St. Wendel' }).click(); await expect(blatt.getByRole('heading')).toHaveText('St. Wendel'); await expect(blatt).toContainText('35.600');
  await page.getByLabel('Zweites Gebiet suchen').fill('Wolfsburg'); await page.getByRole('option', { name: /Wolfsburg/ }).first().click(); const tabelle = page.getByRole('table', { name: /Landkreis St. Wendel und Wolfsburg/ }); await expect(tabelle.getByRole('row', { name: /Arbeit in der Industrie/ })).toContainText('54,9'); await expect(page.locator('.stapel')).toHaveCount(2);
  await page.getByRole('table', { name: 'Die höchsten Werte' }).getByRole('button').first().click(); await expect(blatt.getByRole('heading')).toHaveText('Wolfsburg');
  await page.getByRole('button', { name: /Auf der Karte zeigen: Heizen mit Fernwärme/ }).click(); await expect(page.getByLabel('Karte zeigt')).toHaveValue('fernwaerme'); await expect(blatt).toHaveCount(0); expect(fehler).toEqual([]);
});
test('Saarland: Ausschnitte, Gemeinden, Ortsteile, Bostalsee und Themen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/saarland'); await bildFertig(page); const karte = page.locator('.karten-flaeche'), blatt = page.getByRole('region', { name: 'Gewähltes Gebiet' });
  await expect(page.getByRole('table', { name: /Städte und Gemeinden/ }).getByRole('row')).toHaveCount(9); await page.getByRole('button', { name: 'Nohfelden', exact: true }).click(); await expect(blatt.getByRole('heading')).toHaveText('Nohfelden'); await expect(page.getByRole('heading', { name: 'Ortsteile: Nohfelden' })).toBeVisible();
  const see = page.getByRole('table', { name: /Orte am See/ }); await expect(see.getByRole('row')).toHaveCount(6); for (const o of ['Bosen', 'Gonnesweiler', 'Neunkirchen/Nahe', 'Türkismühle']) await expect(see.getByRole('button', { name: o })).toBeVisible(); await see.getByRole('button', { name: 'Türkismühle' }).click(); await expect(page).toHaveURL(/name=T%C3%BCrkism%C3%BChle/);
  await page.getByRole('group', { name: 'Ausschnitt wählen' }).getByRole('button', { name: 'Bostalsee' }).click(); await expect(page.getByLabel('Wald, Siedlung, Gewerbe')).toBeChecked(); await expect(karte).toHaveAttribute('data-bereit', 'ja', { timeout: 60_000 }); await page.waitForTimeout(500);
  const r = (await karte.boundingBox())!; await karte.click({ position: { x: r.width / 2 - 18, y: r.height / 2 - 46 } }); await expect(blatt).toContainText('Bostalsee');
  await page.getByLabel('Gemeinde oder Ortsteil suchen').fill('Orscholz'); await expect(page.getByRole('option', { name: /Orscholz/ })).toBeVisible(); await page.keyboard.press('Enter'); await expect(blatt.getByRole('heading')).toHaveText('Mettlach'); await expect(page.getByLabel('Kreis', { exact: true })).toHaveValue('10042');
  await page.getByLabel('Karte zeigt').selectOption('miete'); await expect(page.locator('.legende-block')).toContainText('Euro je m²'); await expect(page.getByLabel('Karte zeigt').locator('option', { hasText: 'Wirtschaftsleistung' })).toHaveCount(0);
  await page.getByRole('button', { name: /Auf der Karte zeigen: Gruben, Halden und Hütten/ }).click(); await expect(page.getByLabel('Sehenswertes und Bauwerke')).toBeChecked(); expect(fehler).toEqual([]);
});
test('Suche führt zu Kreisen, Gemeinden und Ortsteilen', async ({ page }) => {
  await mitStand(page, { ruhig: true }); await page.goto('/themen'); await page.getByRole('button', { name: 'Suchen', exact: true }).click(); const feld = page.getByRole('dialog', { name: 'Suche' }).getByRole('combobox');
  await feld.fill('Gonnesweiler'); await expect(page.getByRole('option').first()).toContainText('Ortsteil'); await feld.press('Enter'); await expect(page.getByRole('heading', { level: 1, name: 'Saarland' })).toBeVisible(); await expect(page.getByRole('region', { name: 'Gewähltes Gebiet' })).toContainText('Nohfelden');
});
test('Kartenwerkstatt: Karte aufbauen, Orte wählen, antippen, messen und ein Thema zeigen', async ({ page }) => {
  const fehler = fehlerliste(page); await mitStand(page, { ruhig: true }); await page.goto('/karten'); await bildFertig(page); const pruefung = page.locator('.werkstatt-pruefung'), werte = page.locator('.messung .fakten'), blatt = page.getByRole('figure', { name: /^Kartenblatt/ });
  await expect(pruefung).toHaveText('Diese Karte ist vollständig.'); await expect(werte).toContainText('Luftlinie'); await expect(werte).toContainText(/28,\d\skm/);
  await page.getByRole('button', { name: 'Leeres Blatt' }).click(); await expect(pruefung).toContainText('Es fehlt noch: Inhalt, etwa Höhen oder Orte, Legende, Maßstab, Nordpfeil oder Gradnetz.'); await expect(blatt.getByRole('list', { name: 'Legende' })).toHaveCount(0);
  await page.getByLabel('Flüsse und Seen').check(); await page.getByLabel('Gradnetz').check(); await expect(pruefung).toHaveText('Es fehlt noch: Legende, Maßstab.'); await page.getByLabel('Legende').check(); await page.getByLabel('Maßstabsleiste').check(); await expect(pruefung).toHaveText('Diese Karte ist vollständig.'); await expect(blatt.getByRole('list', { name: 'Legende' })).toContainText('Gradnetz, alle 15 Minuten');
  await page.getByLabel('Ausschnitt').selectOption('schaumberg'); await expect(blatt).toHaveAccessibleName('Kartenblatt: Der Schaumberg bei Tholey'); await bildFertig(page); await page.getByRole('button', { name: 'Fertige Karte' }).click(); await page.getByLabel('Punkt A').selectOption('Schaumberg'); await expect(werte).toContainText(/Höhe bei A5[5-7]\d\sm/);
  await page.getByLabel('Stelle auf der Linie').fill('0'); await expect(page.locator('.messprofil output')).toHaveText(/^0\sm nach A, 5[5-7]\d\sm hoch$/); const r = (await page.locator('.blatt-karte').boundingBox())!; await page.locator('.blatt-karte').click({ position: { x: r.width * 0.2, y: r.height * 0.8 } }); await expect(page).toHaveURL(/a=6\.9\d+/); await expect(page.getByText('Der nächste Tipp auf die Karte setzt Punkt B.')).toBeVisible();
  await page.getByRole('button', { name: /Auf der Karte zeigen: Bodennutzung im Saarland/ }).click(); await expect(page.getByLabel('Flächenfarben')).toHaveValue('nutzung'); await expect(page.getByLabel('Höhenlinien', { exact: true })).not.toBeChecked(); await expect(blatt).toContainText('Industrie und Gewerbe'); await bildFertig(page); expect(fehler).toEqual([]);
});
