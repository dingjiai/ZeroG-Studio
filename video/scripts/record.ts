/**
 * ZeroG-Studio Native Playwright 4K Retina (3840×2160, deviceScaleFactor: 2) Lossless Recorder.
 *
 * Capabilities:
 * - Lossless PNG frame pipe (default) -> H.264 CRF 10 master at 3840×2160 (full 1920×1080 4:4:4 equivalent chroma)
 * - Automatic real-DOM cursor shape sensing (`default` arrow | `pointer` hand | `text` I-beam)
 * - Built-in privacy protection (`blurSelectors`, `hideSelectors`) persisted across page navigations
 * - Frame-accurate keystroke timing telemetry (`keyFrames`) for optional mechanical key SFX in Remotion
 * - Streaming UI / live animation capture (`animate: true` on `wait` and `waitForSelector`)
 * - Full action suite: `wait`, `waitForSelector`, `click`, `hover`, `type`, `fill`, `select`, `keyboard`, `scroll`, `drag`, `zoom`, `navigate`
 *
 * Usage:
 *   pnpm record                  # record all ../recordings/*.json
 *   pnpm record my-clip          # record specific clip
 *   pnpm record my-clip --headed # visible browser for debugging
 */
import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { chromium, type BrowserContext, type Locator, type Page } from 'playwright-core'
import { FFMPEG, FFPROBE } from './bin'

const run = promisify(execFile)
const VIDEO_ROOT = path.resolve(import.meta.dirname, '..')
const REPO_ROOT = path.resolve(VIDEO_ROOT, '..')
const DEF_DIR = path.join(REPO_ROOT, 'recordings')
const OUT_PUBLIC_DIR = path.join(VIDEO_ROOT, 'public/recordings')
const MANIFEST_PATH = path.join(VIDEO_ROOT, 'src/script/recordings-manifest.json')
const FPS = 30
const VIEWPORT = { width: 1920, height: 1080 }
const DEVICE_SCALE = 2 // 3840 × 2160 native Retina 4K capture

export type BoxTuple = [x: number, y: number, w: number, h: number]
export type CursorKind = 'default' | 'pointer' | 'text'

export type TelemetryCursorKey = {
  at: number
  x: number
  y: number
  kind?: CursorKind
  click?: boolean
  press?: BoxTuple
  drag?: boolean
}

export type TelemetryCameraKey = {
  at: number
  box?: BoxTuple
  fill?: number
  maxZoom?: number
  dur?: number
}

export type RecordingStep =
  | { action: 'wait'; ms?: number; animate?: boolean }
  | { action: 'waitForSelector'; selector: string; state?: 'visible' | 'hidden'; timeoutMs?: number; animate?: boolean; pauseAfter?: number }
  | {
      action: 'click'
      selector: string
      button?: 'left' | 'right'
      doubleClick?: boolean
      zoom?: number
      zoomHoldMs?: number
      pauseAfter?: number
    }
  | { action: 'hover'; selector: string; zoom?: number; pauseAfter?: number }
  | {
      action: 'type'
      selector: string
      text: string
      delay?: number
      clear?: boolean
      keySfx?: boolean
      zoom?: number
      pauseAfter?: number
    }
  | { action: 'fill'; selector: string; text: string; pauseAfter?: number }
  | { action: 'select'; selector: string; value: string; pauseAfter?: number }
  | { action: 'keyboard'; key: string; pauseAfter?: number }
  | { action: 'scroll'; x?: number; y?: number; durationMs?: number; pauseAfter?: number }
  | { action: 'drag'; fromSelector: string; toSelector?: string; dx?: number; dy?: number; durationMs?: number; pauseAfter?: number }
  | { action: 'zoom'; selector?: string; scale?: number; durationMs?: number; pauseAfter?: number }
  | { action: 'navigate'; url: string; pauseAfter?: number }

export type RetinaRecordingDefinition = {
  url: string
  colorScheme?: 'light' | 'dark'
  locale?: string
  timezoneId?: string
  /** `'png'` (default, 100% lossless intermediate frames) or `'jpeg'` (faster I/O for very long clips). */
  captureFormat?: 'png' | 'jpeg'
  waitForSelector?: string
  storageState?: string
  localStorage?: Record<string, string>
  headers?: Record<string, string>
  /** CSS selectors to Gaussian-blur automatically (e.g. `[".user-email", ".api-key-cell"]`). */
  blurSelectors?: string[]
  /** CSS selectors to hide completely (e.g. cookie banners, floating support widgets). */
  hideSelectors?: string[]
  setup?: { url?: string; steps: RecordingStep[] }
  steps: RecordingStep[]
}

export type RecordingManifestEntry = {
  file: string
  frames: number
  seconds: number
  width: number
  height: number
  logicalWidth: number
  logicalHeight: number
  cursor: TelemetryCursorKey[]
  camera: TelemetryCameraKey[]
  keyFrames: number[]
  recordedAt: string
}

async function resolveLocatorAndBox(page: Page, selector: string): Promise<{ loc: Locator; box: BoxTuple; kind: CursorKind }> {
  const loc = page.locator(selector).first()
  await loc.waitFor({ state: 'visible', timeout: 15_000 })
  const b = await loc.boundingBox()
  if (!b) throw new Error(`Element has no boundingBox: ${selector}`)
  const kind = await loc
    .evaluate((el): CursorKind => {
      const tag = el.tagName.toLowerCase()
      if (tag === 'textarea' || (el as HTMLElement).isContentEditable) return 'text'
      if (tag === 'input') {
        const t = ((el as HTMLInputElement).type || 'text').toLowerCase()
        if (['text', 'search', 'email', 'url', 'password', 'number', 'tel'].includes(t)) return 'text'
        if (['button', 'submit', 'checkbox', 'radio', 'range'].includes(t)) return 'pointer'
      }
      const cs = window.getComputedStyle(el).cursor
      if (cs === 'text') return 'text'
      if (cs === 'pointer' || tag === 'a' || tag === 'button' || tag === 'select' || el.closest('a,button,[role="button"]')) {
        return 'pointer'
      }
      return 'default'
    })
    .catch((): CursorKind => 'default')

  return {
    loc,
    box: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)],
    kind,
  }
}

function padBox([x, y, w, h]: BoxTuple, pxX = 200, pxY = 130): BoxTuple {
  const nx = Math.max(0, x - pxX)
  const ny = Math.max(0, y - pxY)
  const nw = Math.min(VIEWPORT.width - nx, w + pxX * 2)
  const nh = Math.min(VIEWPORT.height - ny, h + pxY * 2)
  return [nx, ny, nw, nh]
}

function buildPrivacyCss(blurSelectors?: string[], hideSelectors?: string[]): string {
  const rules: string[] = []
  if (blurSelectors?.length) {
    rules.push(`${blurSelectors.join(', ')} { filter: blur(12px) !important; -webkit-filter: blur(12px) !important; }`)
  }
  if (hideSelectors?.length) {
    rules.push(`${hideSelectors.join(', ')} { visibility: hidden !important; opacity: 0 !important; pointer-events: none !important; }`)
  }
  return rules.join('\n')
}

async function installPrivacyShield(context: BrowserContext, page: Page, css: string) {
  if (!css) return
  await context.addInitScript(styleText => {
    const inject = () => {
      if (document.getElementById('__zerog-privacy-shield')) return
      const s = document.createElement('style')
      s.id = '__zerog-privacy-shield'
      s.textContent = styleText
      ;(document.head || document.documentElement).appendChild(s)
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', inject, { once: true })
    } else {
      inject()
    }
  }, css)
  await page.addStyleTag({ content: css }).catch(() => {})
}

async function runSetupSteps(page: Page, steps: RecordingStep[]) {
  for (const s of steps) {
    if (s.action === 'wait') await page.waitForTimeout(s.ms ?? 500)
    else if (s.action === 'waitForSelector') {
      await page.locator(s.selector).first().waitFor({ state: s.state ?? 'visible', timeout: s.timeoutMs ?? 20_000 })
    } else if (s.action === 'click') {
      const loc = page.locator(s.selector).first()
      if (s.doubleClick) await loc.dblclick({ button: s.button ?? 'left' })
      else await loc.click({ button: s.button ?? 'left' })
    } else if (s.action === 'hover') await page.locator(s.selector).first().hover()
    else if (s.action === 'fill') await page.locator(s.selector).first().fill(s.text)
    else if (s.action === 'type') {
      const loc = page.locator(s.selector).first()
      await loc.click()
      if (s.clear) await loc.fill('')
      await loc.pressSequentially(s.text, { delay: s.delay ?? 20 })
    } else if (s.action === 'select') await page.locator(s.selector).first().selectOption(s.value)
    else if (s.action === 'keyboard') await page.keyboard.press(s.key)
    else if (s.action === 'scroll') await page.evaluate(({ x, y }) => window.scrollTo(x ?? window.scrollX, y ?? window.scrollY), s)
    else if (s.action === 'navigate') await page.goto(s.url, { waitUntil: 'load', timeout: 25_000 })
  }
}

async function probeVideo(file: string): Promise<{ seconds: number; width: number; height: number }> {
  const { stdout } = await run(FFPROBE, [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=width,height:format=duration',
    '-of',
    'json',
    file,
  ])
  const parsed = JSON.parse(stdout) as {
    streams?: { width?: number; height?: number }[]
    format?: { duration?: string }
  }
  const stream = parsed.streams?.[0]
  return {
    seconds: Number(parsed.format?.duration ?? 0),
    width: Number(stream?.width ?? 3840),
    height: Number(stream?.height ?? 2160),
  }
}

async function recordRetinaClip(id: string, def: RetinaRecordingDefinition, headed: boolean): Promise<RecordingManifestEntry> {
  const targetMp4 = path.join(OUT_PUBLIC_DIR, `${id}.mp4`)
  const usePng = (def.captureFormat ?? 'png') === 'png'
  const browser = await chromium.launch({ headless: !headed })

  try {
    let storageState: string | undefined
    if (def.storageState) {
      storageState = path.isAbsolute(def.storageState) ? def.storageState : path.resolve(REPO_ROOT, def.storageState)
    }

    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: DEVICE_SCALE,
      colorScheme: def.colorScheme ?? 'light',
      ...(def.locale ? { locale: def.locale } : {}),
      ...(def.timezoneId ? { timezoneId: def.timezoneId } : {}),
      ...(storageState ? { storageState } : {}),
      ...(def.headers ? { extraHTTPHeaders: def.headers } : {}),
    })

    const page = await context.newPage()
    const privacyCss = buildPrivacyCss(def.blurSelectors, def.hideSelectors)
    await installPrivacyShield(context, page, privacyCss)

    if (def.setup) {
      await page.goto(def.setup.url ?? def.url, { waitUntil: 'load', timeout: 25_000 })
      if (privacyCss) await page.addStyleTag({ content: privacyCss }).catch(() => {})
      await runSetupSteps(page, def.setup.steps)
    }

    await page.goto(def.url, { waitUntil: 'load', timeout: 25_000 })
    if (def.localStorage && Object.keys(def.localStorage).length > 0) {
      await page.evaluate(entries => {
        for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v)
      }, def.localStorage)
      await page.reload({ waitUntil: 'load', timeout: 25_000 })
    }
    if (privacyCss) await page.addStyleTag({ content: privacyCss }).catch(() => {})
    if (def.waitForSelector) {
      await page.locator(def.waitForSelector).first().waitFor({ state: 'visible', timeout: 15_000 })
    }
    await page.evaluate(() => document.fonts?.ready).catch(() => {})
    await page.waitForTimeout(200)

    const ff = spawn(
      FFMPEG,
      [
        '-hide_banner',
        '-v',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-vcodec',
        usePng ? 'png' : 'mjpeg',
        '-framerate',
        String(FPS),
        '-i',
        '-',
        '-c:v',
        'libx264',
        '-crf',
        '10',
        '-preset',
        'fast',
        '-g',
        '15',
        '-pix_fmt',
        'yuv420p',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-movflags',
        '+faststart',
        targetMp4,
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    )

    let currentFrame = 0
    let lastShot: Buffer | null = null

    const snap = () =>
      usePng
        ? page.screenshot({ type: 'png', scale: 'device', animations: 'allow' })
        : page.screenshot({ type: 'jpeg', quality: 98, scale: 'device', animations: 'allow' })

    const writeBuffer = async (buf: Buffer, repeat = 1) => {
      for (let i = 0; i < repeat; i++) {
        const ok = ff.stdin.write(buf)
        if (!ok) await new Promise<void>(resolve => ff.stdin.once('drain', resolve))
        currentFrame++
      }
    }

    const captureHold = async (ms: number, animate = false) => {
      const frames = Math.max(1, Math.round((ms / 1000) * FPS))
      if (!animate) {
        lastShot = await snap()
        await writeBuffer(lastShot, frames)
      } else {
        for (let i = 0; i < frames; i++) {
          const t0 = performance.now()
          lastShot = await snap()
          await writeBuffer(lastShot, 1)
          const waitLeft = Math.max(0, 1000 / FPS - (performance.now() - t0))
          if (waitLeft > 2) await page.waitForTimeout(waitLeft)
        }
      }
    }

    const settleAfterAction = async (totalMs: number) => {
      const transitionFrames = Math.min(6, Math.max(2, Math.round((Math.min(totalMs, 200) / 1000) * FPS)))
      for (let i = 0; i < transitionFrames; i++) {
        await page.waitForTimeout(24)
        lastShot = await snap()
        await writeBuffer(lastShot, 1)
      }
      const remainingMs = Math.max(0, totalMs - Math.round((transitionFrames / FPS) * 1000))
      if (remainingMs > 0 && lastShot) {
        const holdFrames = Math.round((remainingMs / 1000) * FPS)
        if (holdFrames > 0) await writeBuffer(lastShot, holdFrames)
      }
    }

    const cursor: TelemetryCursorKey[] = [{ at: 0, x: 960, y: 580, kind: 'default' }]
    const camera: TelemetryCameraKey[] = [{ at: 0 }]
    const keyFrames: number[] = []

    await captureHold(120)

    for (const [idx, step] of def.steps.entries()) {
      console.log(`  [${idx + 1}/${def.steps.length}] ${step.action}${'selector' in step && step.selector ? ` ${step.selector}` : ''}`)
      if (step.action === 'wait') {
        await captureHold(step.ms ?? 600, step.animate ?? false)
      } else if (step.action === 'waitForSelector') {
        const timeoutMs = step.timeoutMs ?? 30_000
        const targetState = step.state ?? 'visible'
        if (!step.animate) {
          await page.locator(step.selector).first().waitFor({ state: targetState, timeout: timeoutMs })
          await settleAfterAction(step.pauseAfter ?? 400)
        } else {
          // Live frame capture while streaming response / loading indicator runs
          const deadline = Date.now() + timeoutMs
          const loc = page.locator(step.selector).first()
          while (Date.now() < deadline) {
            const visible = await loc.isVisible().catch(() => false)
            if ((targetState === 'visible' && visible) || (targetState === 'hidden' && !visible)) break
            lastShot = await snap()
            await writeBuffer(lastShot, 1)
            await page.waitForTimeout(20)
          }
          if (step.pauseAfter) await captureHold(step.pauseAfter)
        }
      } else if (step.action === 'hover') {
        const { box, kind } = await resolveLocatorAndBox(page, step.selector)
        const cx = Math.round(box[0] + box[2] / 2)
        const cy = Math.round(box[1] + box[3] / 2)
        if (step.zoom && step.zoom > 1) {
          camera.push({ at: currentFrame, box: padBox(box), maxZoom: step.zoom, dur: 20 })
        }
        await captureHold(420)
        cursor.push({ at: currentFrame, x: cx, y: cy, kind })
        await page.mouse.move(cx, cy)
        await settleAfterAction(step.pauseAfter ?? 380)
      } else if (step.action === 'click') {
        const { loc, box, kind } = await resolveLocatorAndBox(page, step.selector)
        const cx = Math.round(box[0] + box[2] / 2)
        const cy = Math.round(box[1] + box[3] / 2)

        if (step.zoom && step.zoom > 1) {
          camera.push({ at: currentFrame, box: padBox(box, 220, 140), maxZoom: step.zoom, dur: 22 })
        }

        await captureHold(520)
        cursor.push({ at: currentFrame, x: cx, y: cy, kind, click: true, press: box })

        if (step.doubleClick) await loc.dblclick({ button: step.button ?? 'left' })
        else await loc.click({ button: step.button ?? 'left' })
        if (privacyCss) await page.addStyleTag({ content: privacyCss }).catch(() => {})
        await settleAfterAction(step.pauseAfter ?? 650)

        if (step.zoom && step.zoom > 1) {
          if (step.zoomHoldMs && step.zoomHoldMs > 0) await captureHold(step.zoomHoldMs)
          camera.push({ at: currentFrame, dur: 24 })
        }
      } else if (step.action === 'type') {
        const { loc, box, kind } = await resolveLocatorAndBox(page, step.selector)
        const cx = Math.round(box[0] + Math.min(120, box[2] / 2))
        const cy = Math.round(box[1] + box[3] / 2)

        if (step.zoom && step.zoom > 1) {
          camera.push({ at: currentFrame, box: padBox(box, 240, 150), maxZoom: step.zoom, dur: 20 })
        }

        await captureHold(420)
        cursor.push({ at: currentFrame, x: cx, y: cy, kind, click: true, press: box })
        await loc.click()
        if (step.clear) await loc.fill('')
        await settleAfterAction(140)

        const emitKeySfx = step.keySfx ?? true
        const framesPerChar = Math.max(1, Math.round(((step.delay ?? 55) / 1000) * FPS))
        for (const ch of [...step.text]) {
          if (emitKeySfx && ch.trim()) keyFrames.push(currentFrame)
          await page.keyboard.type(ch)
          await page.waitForTimeout(10)
          lastShot = await snap()
          await writeBuffer(lastShot, framesPerChar)
        }
        if (step.pauseAfter) await captureHold(step.pauseAfter)
      } else if (step.action === 'fill') {
        const { loc, box, kind } = await resolveLocatorAndBox(page, step.selector)
        await captureHold(340)
        cursor.push({ at: currentFrame, x: Math.round(box[0] + box[2] / 2), y: Math.round(box[1] + box[3] / 2), kind, click: true, press: box })
        await loc.fill(step.text)
        await settleAfterAction(step.pauseAfter ?? 400)
      } else if (step.action === 'select') {
        const { loc, box } = await resolveLocatorAndBox(page, step.selector)
        await captureHold(400)
        cursor.push({ at: currentFrame, x: Math.round(box[0] + box[2] / 2), y: Math.round(box[1] + box[3] / 2), kind: 'pointer', click: true, press: box })
        await loc.selectOption(step.value)
        await settleAfterAction(step.pauseAfter ?? 450)
      } else if (step.action === 'keyboard') {
        keyFrames.push(currentFrame)
        await page.keyboard.press(step.key)
        await settleAfterAction(step.pauseAfter ?? 350)
      } else if (step.action === 'scroll') {
        const totalFrames = Math.max(6, Math.round(((step.durationMs ?? 650) / 1000) * FPS))
        const startPos = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }))
        const targetX = step.x ?? startPos.x
        const targetY = step.y ?? startPos.y
        for (let i = 1; i <= totalFrames; i++) {
          const t = i / totalFrames
          const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
          await page.evaluate(
            ({ x, y }) => window.scrollTo(x, y),
            {
              x: Math.round(startPos.x + (targetX - startPos.x) * ease),
              y: Math.round(startPos.y + (targetY - startPos.y) * ease),
            },
          )
          await page.waitForTimeout(8)
          lastShot = await snap()
          await writeBuffer(lastShot, 1)
        }
        if (step.pauseAfter) await captureHold(step.pauseAfter)
      } else if (step.action === 'drag') {
        const fromInfo = await resolveLocatorAndBox(page, step.fromSelector)
        const sx = Math.round(fromInfo.box[0] + fromInfo.box[2] / 2)
        const sy = Math.round(fromInfo.box[1] + fromInfo.box[3] / 2)
        let ex = sx + (step.dx ?? 0)
        let ey = sy + (step.dy ?? 0)
        if (step.toSelector) {
          const toInfo = await resolveLocatorAndBox(page, step.toSelector)
          ex = Math.round(toInfo.box[0] + toInfo.box[2] / 2)
          ey = Math.round(toInfo.box[1] + toInfo.box[3] / 2)
        }
        await captureHold(420)
        cursor.push({ at: currentFrame, x: sx, y: sy, kind: 'pointer', click: true })
        await page.mouse.move(sx, sy)
        await page.mouse.down()
        const dragFrames = Math.max(8, Math.round(((step.durationMs ?? 550) / 1000) * FPS))
        cursor.push({ at: currentFrame + dragFrames, x: ex, y: ey, kind: 'pointer', drag: true })
        for (let i = 1; i <= dragFrames; i++) {
          const t = i / dragFrames
          const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
          await page.mouse.move(sx + (ex - sx) * ease, sy + (ey - sy) * ease)
          await page.waitForTimeout(10)
          lastShot = await snap()
          await writeBuffer(lastShot, 1)
        }
        await page.mouse.up()
        await settleAfterAction(step.pauseAfter ?? 450)
      } else if (step.action === 'zoom') {
        if (!step.selector || (step.scale !== undefined && step.scale <= 1)) {
          camera.push({ at: currentFrame, dur: Math.round(((step.durationMs ?? 700) / 1000) * FPS) })
        } else {
          const { box } = await resolveLocatorAndBox(page, step.selector)
          camera.push({
            at: currentFrame,
            box: padBox(box, 180, 120),
            maxZoom: step.scale ?? 1.85,
            dur: Math.round(((step.durationMs ?? 700) / 1000) * FPS),
          })
        }
        if (step.pauseAfter) await captureHold(step.pauseAfter)
      } else if (step.action === 'navigate') {
        await page.goto(step.url, { waitUntil: 'load', timeout: 25_000 })
        if (privacyCss) await page.addStyleTag({ content: privacyCss }).catch(() => {})
        await page.evaluate(() => document.fonts?.ready).catch(() => {})
        await settleAfterAction(step.pauseAfter ?? 600)
      }
    }

    ff.stdin.end()
    await new Promise<void>((resolve, reject) => {
      ff.on('close', code => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with code ${code}`))))
      ff.on('error', reject)
    })

    const meta = await probeVideo(targetMp4)
    return {
      file: `recordings/${id}.mp4`,
      frames: currentFrame,
      seconds: Number((currentFrame / FPS).toFixed(3)),
      width: meta.width,
      height: meta.height,
      logicalWidth: VIEWPORT.width,
      logicalHeight: VIEWPORT.height,
      cursor,
      camera,
      keyFrames,
      recordedAt: new Date().toISOString(),
    }
  } finally {
    await browser.close()
  }
}

async function readManifest(): Promise<Record<string, RecordingManifestEntry>> {
  try {
    return JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8'))
  } catch {
    return {}
  }
}

async function main() {
  await fs.mkdir(DEF_DIR, { recursive: true })
  await fs.mkdir(OUT_PUBLIC_DIR, { recursive: true })

  const args = process.argv.slice(2)
  const headed = args.includes('--headed')
  const requested = args.filter(a => !a.startsWith('--'))

  const entries = await fs.readdir(DEF_DIR)
  const files = entries
    .filter(name => name.toLowerCase().endsWith('.json'))
    .map(name => ({
      id: path.basename(name, path.extname(name)),
      fullPath: path.join(DEF_DIR, name),
    }))
    .filter(item => !requested.length || requested.includes(item.id))

  if (!files.length) {
    console.log(`No .json recording definitions matched in ${DEF_DIR}`)
    return
  }

  const manifest = await readManifest()
  for (const item of files) {
    console.log(`\n[record:4k-lossless] Capturing ${item.id} at 3840x2160 (2x Retina PNG pipe -> CRF 10)...`)
    const raw = JSON.parse(await fs.readFile(item.fullPath, 'utf8')) as RetinaRecordingDefinition
    manifest[item.id] = await recordRetinaClip(item.id, raw, headed)
    const m = manifest[item.id]
    console.log(
      `[record:4k-lossless] Saved public/${m.file} (${m.width}x${m.height}, ${m.frames} frames / ${m.seconds}s, ${m.cursor.length} cursor keys, ${m.camera.length} camera keys, ${m.keyFrames.length} keystrokes)`,
    )
  }

  await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`\nUpdated ${path.relative(VIDEO_ROOT, MANIFEST_PATH)}`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
