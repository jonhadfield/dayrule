import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

// End-to-end tests (PLAN.md §16): the real app against the real API and a
// throwaway Postgres database (E2E_DATABASE_URL).
//
// HTTPS on the Vite dev server: WebKit will not store a Secure cookie on
// http://localhost, and the session cookie is Secure (PLAN.md §11.6). A
// throwaway localhost cert lives in e2e/.out (gitignored). Production cookie
// flags stay unchanged. The preview server stays HTTP: Chromium treats
// localhost as a secure context, and a self-signed cert would block the
// service worker.
const chromiumOnly =
  /sw-.*\.e2e\.ts|visual\.e2e\.ts|mobile\.e2e\.ts|a11y-mobile\.e2e\.ts|two-step\.e2e\.ts/

const tlsDir = fileURLToPath(new URL('./e2e/.out/', import.meta.url))
const tlsKey = fileURLToPath(new URL('./e2e/.out/e2e-key.pem', import.meta.url))
const tlsCert = fileURLToPath(
  new URL('./e2e/.out/e2e-cert.pem', import.meta.url),
)

function ensureE2eTls() {
  mkdirSync(tlsDir, { recursive: true })
  if (existsSync(tlsKey) && existsSync(tlsCert)) return
  execFileSync('openssl', [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-sha256',
    '-days',
    '2',
    '-nodes',
    '-keyout',
    tlsKey,
    '-out',
    tlsCert,
    '-subj',
    '/CN=localhost',
    '-addext',
    'subjectAltName=DNS:localhost,IP:127.0.0.1',
  ])
}

ensureE2eTls()

const tlsEnv = {
  DAYRULE_E2E_HTTPS: '1',
  DAYRULE_E2E_TLS_KEY: tlsKey,
  DAYRULE_E2E_TLS_CERT: tlsCert,
}

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  timeout: 120_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  snapshotPathTemplate:
    '{testDir}/__screenshots__/{platform}/{testFilePath}/{arg}{ext}',
  expect: {
    toHaveScreenshot: { animations: 'disabled', caret: 'hide' },
  },
  use: {
    baseURL: 'https://localhost:5199',
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /sw-.*\.e2e\.ts|visual\.e2e\.ts/,
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testIgnore: chromiumOnly,
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testIgnore: chromiumOnly,
    },
    {
      // Production build + service worker: DEV never registers our SW.
      name: 'sw',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4173' },
      testMatch: /sw-.*\.e2e\.ts/,
    },
    {
      name: 'visual',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /visual\.e2e\.ts/,
    },
  ],
  webServer: [
    {
      command: './e2e/serve-api.sh',
      url: 'http://localhost:8080/api/health',
      timeout: 180_000,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      command: 'pnpm exec vite --port 5199 --strictPort',
      url: 'https://localhost:5199',
      ignoreHTTPSErrors: true,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
      env: { ...process.env, DAYRULE_PWA_DEV: '1', ...tlsEnv },
    },
    {
      command: 'pnpm build && pnpm exec vite preview --port 4173 --strictPort',
      url: 'http://localhost:4173',
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
  ],
})
