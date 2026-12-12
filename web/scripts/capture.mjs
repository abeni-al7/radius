// Captures the states the finish review looks at:
//   node scripts/capture.mjs [url] [out-dir]

import { chromium } from 'playwright'

const url = (process.argv[2] ?? 'http://localhost:5186/').replace(/\/$/, '')
const out = process.argv[3] ?? '../.impeccable/review'
const errors = []
const browser = await chromium.launch()

async function page(width, height, path = '/') {
  const p = await browser.newPage({ viewport: { width, height } })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(url + path)
  await p.evaluate(() => document.fonts.ready)
  if (path.includes('example')) await p.locator('.band').waitFor({ timeout: 15000 })
  await p.waitForTimeout(200)
  return p
}

const i = await page(1440, 900)
await i.screenshot({ path: `${out}/desktop-intake.png` })
await i.locator('textarea').fill('Terraform will perform the following actions:\n  # aws_db_instance.orders must be replaced')
await i.getByRole('button', { name: 'Review pasted plan' }).click()
await i.locator('.error').waitFor()
await i.screenshot({ path: `${out}/desktop-intake-error.png` })

const d = await page(1440, 900, '/?example=orders')
await d.screenshot({ path: `${out}/desktop.png` })
await d.screenshot({ path: `${out}/desktop-full.png`, fullPage: true })
await d.locator('.row-toggle', { hasText: 'aws_db_instance.orders' }).click()
await d.waitForTimeout(150)
await d.screenshot({ path: `${out}/desktop-resource.png` })
await d.locator('.lock').nth(2).click()
await d.waitForTimeout(600)
await d.screenshot({ path: `${out}/desktop-lock.png` })
await d.evaluate(() => window.scrollTo(0, 0))
await d.getByRole('button', { name: /^Review/ }).click()
await d.getByRole('tab', { name: 'Comment' }).click()
await d.waitForTimeout(150)
await d.screenshot({ path: `${out}/desktop-comment.png` })
await d.getByRole('tab', { name: 'Share' }).click()
await d.waitForTimeout(150)
await d.screenshot({ path: `${out}/desktop-share.png` })
await d.getByRole('tab', { name: 'Explain' }).click()
await d.waitForTimeout(150)
await d.screenshot({ path: `${out}/desktop-explain.png` })

const r = await page(1440, 900, '/?example=tags')
await r.screenshot({ path: `${out}/desktop-routine.png` })

const t = await page(1024, 800, '/?example=orders')
await t.screenshot({ path: `${out}/tablet.png`, fullPage: true })

const m = await page(390, 844, '/?example=orders')
await m.screenshot({ path: `${out}/mobile.png` })
await m.screenshot({ path: `${out}/mobile-full.png`, fullPage: true })
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const mi = await page(390, 844)
await mi.screenshot({ path: `${out}/mobile-intake.png`, fullPage: true })

await browser.close()
console.log(JSON.stringify({ errors, mobileOverflow: overflow }))
