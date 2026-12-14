/**
 * Opens real Chrome (or attaches via CDP) so you can sign in to any web app (including Google OAuth / SaaS dashboards),
 * then saves Playwright storageState to `../auth/<site>.json` (gitignored).
 *
 * Usage:
 *   pnpm login <site-name> <url>
 *   pnpm login <site-name> <url> --cdp http://localhost:9222
 *   pnpm login <site-name> <url> --chromium
 */
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { chromium } from 'playwright-core'

const REPO_ROOT = path.resolve(import.meta.dirname, '../..')
const AUTH_DIR = path.join(REPO_ROOT, 'auth')

function waitForEnter(promptText: string): Promise<void> {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    rl.question(promptText, () => {
      rl.close()
      resolve()
    })
  })
}

async function main() {
  const args = process.argv.slice(2)
  const positional = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--cdp')
  const [siteName, url] = positional

  if (!siteName || !url) {
    console.error('Usage: pnpm login <site-name> <url> [--cdp http://localhost:9222] [--chromium]')
    console.error('Example: pnpm login github https://github.com/login')
    process.exit(1)
  }

  const cdpIdx = args.indexOf('--cdp')
  const cdpUrl = cdpIdx >= 0 ? args[cdpIdx + 1] : undefined
  const useChromium = args.includes('--chromium')

  fs.mkdirSync(AUTH_DIR, { recursive: true })
  const saveState = path.join(AUTH_DIR, `${siteName}.json`)

  console.log(`Opening browser for [${siteName}] -> ${url}`)
  console.log(`Session will be saved to: ${saveState} (gitignored)`)

  const browser = cdpUrl
    ? await chromium.connectOverCDP(cdpUrl)
    : await chromium.launch({
        headless: false,
        ...(useChromium ? {} : { channel: 'chrome' }),
        args: ['--disable-blink-features=AutomationControlled'],
      })

  try {
    const context = cdpUrl
      ? (browser.contexts()[0] ?? (await browser.newContext({ viewport: { width: 1440, height: 900 } })))
      : await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = context.pages()[0] ?? (await context.newPage())
    await page.goto(url, { waitUntil: 'load', timeout: 30_000 }).catch(() => {})

    await waitForEnter('\nComplete login in the opened browser window, then press [Enter] here to save session...')
    await context.storageState({ path: saveState })
    console.log(`Saved session state -> ${saveState}`)
  } finally {
    if (!cdpUrl) await browser.close().catch(() => {})
  }
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
