import { test, expect } from '@playwright/test'

const widgetScript = `
window.captchaResets = 0;
window.turnstile = {
 render(container, options) {
  window.captchaOptions = options;
  const box = document.createElement('div');
  box.textContent = 'Human verification'; box.style.cssText='width:100%;min-width:200px;height:65px;border:1px solid grey';
  container.appendChild(box);
  return 'widget';
 },
 reset() { window.captchaResets++; },
 remove() {},
};`
const reader = true
const submit = (page) => page.getByRole('button', { name: reader ? /Send reading link/ : 'Sign In', exact: !reader })
async function fill(page) {
  await page.locator('input[type=email]').fill('Reader@Example.test')
  if (!reader) await page.locator('input[type=password]').fill('test-password')
}
async function solve(page, token = 'fresh-test-token') {
  await page.waitForFunction(() => Boolean(window.captchaOptions))
  await page.evaluate((value) => window.captchaOptions.callback(value), token)
}
async function setup(page, scriptFailure = false) {
  const requests = []
  let fail = true
  let release
  let hold = false
  await page.route('https://challenges.cloudflare.com/**', (route) => scriptFailure ? route.abort() : route.fulfill({ contentType: 'application/javascript', body: widgetScript }))
  await page.route('https://auth.example.test/**', async (route) => {
    if (!/\/auth\/v1\/(otp|token)/.test(route.request().url())) return route.fulfill({ json: null })
    requests.push(route.request().postDataJSON())
    if (hold) await new Promise((resolve) => { release = resolve })
    await route.fulfill({ status: fail ? 400 : 200, json: fail ? { code: 'captcha_failed', msg: 'captcha verification process failed' } : {} })
  })
  // All external requests are mocked. No production Auth or SMTP requests are made.
  await page.goto('/tests/captcha.html')
  await fill(page)
  return { requests, succeed: () => { fail = false }, hold: () => { hold = true }, release: () => { hold = false; release?.() } }
}

test('forwards token, rejects duplicate submit, consumes failed token, and retries with a fresh token', async ({ page }, info) => {
  test.skip(info.project.name !== 'configured')
  const mock = await setup(page)
  await expect(submit(page)).toBeDisabled()
  await solve(page)
  mock.hold()
  await page.locator('form').first().evaluate((form) => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await expect.poll(() => mock.requests.length).toBe(1)
  expect(mock.requests[0].gotrue_meta_security.captcha_token).toBe('fresh-test-token')
  mock.release()
  await expect(page.getByText('Human verification failed. Please reload the page and try again.').first()).toBeVisible()
  await expect(submit(page)).toBeDisabled()
  await expect.poll(() => page.evaluate(() => window.captchaResets)).toBe(1)
  await solve(page, 'retry-token')
  mock.succeed()
  await submit(page).click()
  await expect.poll(() => mock.requests.length).toBe(2)
  expect(mock.requests[1].gotrue_meta_security.captcha_token).toBe('retry-token')
  await expect.poll(() => page.evaluate(() => window.captchaResets)).toBe(2)
  if (reader) await expect(page.getByText(/Check your inbox/)).toBeVisible()
  else await expect(page.getByText('Welcome back.')).toBeVisible()
})

test('expiry and idle refresh invalidate tokens before another request', async ({ page }, info) => {
  test.skip(info.project.name !== 'configured')
  await page.clock.install()
  const mock = await setup(page)
  await solve(page)
  await page.evaluate(() => window.captchaOptions['expired-callback']())
  await expect(submit(page)).toBeDisabled()
  await solve(page, 'idle-token')
  await page.clock.fastForward(240001)
  await expect(submit(page)).toBeDisabled()
  expect(mock.requests).toHaveLength(0)
  await solve(page, 'after-idle-token')
  await submit(page).click()
  await expect.poll(() => mock.requests.length).toBe(1)
  expect(mock.requests[0].gotrue_meta_security.captcha_token).toBe('after-idle-token')
})

test('provider errors block sending with reload advice', async ({ page }, info) => {
  test.skip(info.project.name !== 'configured')
  const mock = await setup(page)
  await solve(page)
  await page.evaluate(() => window.captchaOptions['error-callback']())
  await expect(submit(page)).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('reload the page')
  expect(mock.requests).toHaveLength(0)
})

test('script-load failure is visible', async ({ page }, info) => {
  test.skip(info.project.name !== 'configured')
  const mock = await setup(page, true)
  await expect(page.getByRole('alert')).toContainText('reload the page')
  await expect(submit(page)).toBeDisabled()
  expect(mock.requests).toHaveLength(0)
})

test('no public key preserves the pre-enforcement flow', async ({ page }, info) => {
  test.skip(info.project.name !== 'unconfigured')
  const mock = await setup(page)
  await expect(submit(page)).toBeEnabled()
  mock.succeed()
  await submit(page).click()
  await expect.poll(() => mock.requests.length).toBe(1)
  expect(mock.requests[0].gotrue_meta_security?.captcha_token).toBeUndefined()
  expect(await page.locator('script[src*="challenges.cloudflare.com"]').count()).toBe(0)
})

test('phone layout keeps verification and submit inside the viewport', async ({ page }, info) => {
  test.skip(info.project.name !== 'configured')
  await page.setViewportSize({ width: 320, height: 740 })
  await setup(page)
  await solve(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const box = await submit(page).boundingBox()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(320)
  await page.screenshot({ path: 'test-results/mobile-captcha.png', fullPage: true })
})

test('code verification remains usable when the challenge script fails', async ({ page }, info) => {
  test.skip(info.project.name !== 'configured')
  await setup(page, true)
  let verification
  await page.route('https://auth.example.test/auth/v1/verify', async (route) => {
    verification = route.request().postDataJSON()
    await route.fulfill({ json: {} })
  })
  await page.getByRole('button', { name: 'Use a one-time code instead' }).click()
  await page.getByPlaceholder('Enter 6-digit code').fill('123456')
  await page.getByRole('button', { name: 'Verify code and start reading' }).click()
  await expect.poll(() => verification?.token).toBe('123456')
  expect(verification.captcha_token).toBeUndefined()
})
