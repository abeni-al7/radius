// Records the demo video from a running site:
//   node scripts/record-demo.mjs [url] [out-dir]
// Writes a .webm; docs/media holds the mp4 and gif made from it with ffmpeg.

import { chromium } from 'playwright'

const url = (process.argv[2] ?? 'https://radius-plans.vercel.app/').replace(/\/$/, '')
const out = process.argv[3] ?? 'demo-out'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  permissions: ['clipboard-read', 'clipboard-write'],
  recordVideo: { dir: out, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
await page.goto(url + '/')
await page.evaluate(() => document.fonts.ready)
await pause(2400)

// Open the orders example: a pull request that moves a queue into a module.
await page.locator('.example').first().click()
await page.locator('.band').waitFor()
await pause(3200)

// The third lock is the rename: the queue would be deleted. Copy the moved block.
await page.locator('.lock').nth(2).click()
await pause(2400)
await page.getByRole('button', { name: 'Copy block' }).click().catch(() => {})
await pause(1600)

// Why is the database replaced? Open its attributes.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
await pause(1000)
await page.locator('.row-toggle', { hasText: 'aws_db_instance.orders' }).click()
await pause(3200)

// Only the reviews, then the comment for the pull request.
await page.getByRole('button', { name: /^Review\s/ }).click()
await pause(2200)
await page.getByRole('tab', { name: 'Comment' }).click()
await pause(3000)

// A routine plan for contrast.
await page.goto(url + '/?example=tags')
await page.locator('.band').waitFor()
await pause(3000)

await context.close()
await browser.close()
console.log(`video written to ${out}`)
