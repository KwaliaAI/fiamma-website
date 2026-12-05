import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: 'captcha.spec.mjs',
  workers: 1,
  use: { headless: true, launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  projects: [
    { name: 'configured', use: { baseURL: 'http://127.0.0.1:4178' } },
    { name: 'unconfigured', use: { baseURL: 'http://127.0.0.1:4179' } },
  ],
  webServer: [true, false].map((enabled) => ({
    command: `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${enabled ? 4178 : 4179} --strictPort`,
    port: enabled ? 4178 : 4179,
    env: {
      VITE_TURNSTILE_SITE_KEY: enabled ? 'test-public-site-key' : '',
      VITE_SUPABASE_URL: 'https://auth.example.test',
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'test-anon-key',
    },
  })),
})
