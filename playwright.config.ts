import { defineConfig } from '@playwright/test';
import { rmSync } from 'node:fs';

const port = Number(process.env.E2E_PORT ?? 4599), daten = `.cache/tmp/e2e-nutzer-${port}.json`;
// Nur der Hauptprozess räumt auf, jeder Lauf beginnt ohne gespeicherte Daten.
if (process.env.TEST_WORKER_INDEX === undefined) rmSync(daten, { force: true });

/** Nutzt das vorhandene Chrome, es wird kein Browser heruntergeladen. Profile liegen über TEMP in .cache/tmp. */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: `.cache/playwright/${port}`,
  timeout: 90_000,
  // Globus und Karte rechnen hier ohne Grafikkarte. Mehr als drei gleichzeitig bremsen sich gegenseitig aus.
  workers: Number(process.env.E2E_WORKERS ?? 3),
  fullyParallel: true,
  reporter: [['list']],
  expect: { timeout: 30_000 },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    channel: 'chrome',
    viewport: { width: 1360, height: 860 },
    // Mit Grafikkarte legt deren Treiber einen Shader-Cache auf C: an. Deshalb rechnet der Prozessor.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-shader-disk-cache'] },
  },
  webServer: {
    command: 'node backend/server.mjs',
    url: `http://127.0.0.1:${port}/api/nutzer`,
    env: { PORT: String(port), GEOGRAPHY_DATA_FILE: daten },
    reuseExistingServer: false,
  },
});
