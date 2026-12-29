import { expect, type Page } from '@playwright/test';

/** Gibt der Seite einen festen Stand und schreibt nichts auf den gemeinsamen Testserver. */
export async function mitStand(page: Page, stand: Record<string, unknown> = {}) {
  await page.route('**/api/nutzer', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { version: 1, ...stand } }) : r.fulfill({ status: 204 })));
}
/** Sammelt Konsolenfehler und jede Anfrage, die nicht an den eigenen Server geht. */
export function fehlerliste(page: Page) {
  const fehler: string[] = [];
  page.on('console', (m) => m.type() === 'error' && fehler.push(m.text())); page.on('pageerror', (e) => fehler.push(e.message));
  page.on('request', (r) => { if (!/^(http:\/\/127\.0\.0\.1:\d+|data:|blob:)/.test(r.url())) fehler.push(`Fremde Adresse: ${r.url()}`); });
  return fehler;
}
/** Wartet, bis Globus oder Karte zum ersten Mal vollständig gezeichnet sind. */
export async function bildFertig(page: Page) { await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached({ timeout: 60_000 }); /* Seiten laden nach, vorher gäbe es hier keine Karte zu finden. */ for (const l of await page.locator('.relief, .karten-flaeche, .klimakarte, .blatt-karte canvas').all()) await expect(l).toHaveAttribute('data-bereit', 'ja', { timeout: 60_000 }); }
