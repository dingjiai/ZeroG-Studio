/**
 * Renders episodes with one bundle and one GPU-accelerated headless browser:
 *   pnpm render [ep1 …] [--draft | --1080p | --2k | --4k] [--concurrency 4]
 *
 * Tiers:
 *   --draft  : Fast preview (1920×1080, JPEG Q90 frames, CRF 20 — ~3-4x faster for iteration)
 *   default  : Studio Master 2K (2560×1440, lossless PNG frames, CRF 14, BT.709)
 *   --4k     : Ultra Master 4K (3840×2160, lossless PNG frames, CRF 14, BT.709)
 *   --1080p  : Standard Master 1080p (1920×1080, lossless PNG frames, CRF 14, BT.709)
 *   --covers : Renders cover stills to `../out/covers/<ep>-<ratio>.png`
 */
import fs from 'node:fs'
import path from 'node:path'
import { bundle } from '@remotion/bundler'
import { getCompositions, openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer'
import { timeEpisode } from '../src/lib/timeline'
import { episodes } from '../src/script/episodes'
import { TRACKS } from '../src/script/music'
import { webpackOverride } from '../webpack-override'

const ROOT = path.resolve(import.meta.dirname, '..')
const PUBLIC = path.join(ROOT, 'public')
const OUT = path.resolve(ROOT, '../out')

const args = process.argv.slice(2)
const flag = (name: string) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}
const concurrency = Number(flag('--concurrency') ?? 4)
const scaleArg = flag('--scale')
const isDraft = args.includes('--draft')
const renderScale = isDraft
  ? 1
  : args.includes('--4k')
    ? 2
    : args.includes('--1080p')
      ? 1
      : scaleArg
        ? Number(scaleArg)
        : 4 / 3
const covers = args.includes('--covers')
const named = args.filter((arg, i) => !arg.startsWith('--') && args[i - 1] !== '--concurrency' && args[i - 1] !== '--scale')

const chromiumOptions = {
  gl: (process.platform === 'win32' ? 'angle' : undefined) as 'angle' | undefined,
}

const checkAssets = (picked: typeof episodes) => {
  const needed = new Map<string, string>()
  let lines = 0
  let silent = 0
  for (const episode of picked) {
    for (const scene of timeEpisode(episode).scenes)
      for (const line of scene.lines) {
        lines++
        if (line.audio) needed.set(line.audio, 'run `pnpm tts` to restore the narration')
        else silent++
      }
    for (const { track } of episode.music ?? []) needed.set(TRACKS[track].file, 'run `pnpm sfx`, or add the track file')
  }
  for (const name of ['click', 'key', 'pop', 'whoosh', 'chime']) needed.set(`audio/sfx/${name}.wav`, 'run `pnpm sfx`')
  const missing = [...needed].filter(([file]) => !fs.existsSync(path.join(PUBLIC, file)))
  if (missing.length) throw new Error(`missing files in public/:\n${missing.map(([file, fix]) => `  ${file} (${fix})`).join('\n')}`)
  if (silent)
    console.warn(
      `${silent} of ${lines} lines have no narration yet; they render silent and are timed by reading speed. Run \`pnpm tts\` first for a voiced render.`,
    )
}

const logProgress = (name: string) => {
  let last = -1
  return ({ progress }: { progress: number }) => {
    const value = Math.floor(progress * 10) * 10
    if (value !== last) console.log(`${new Date().toLocaleTimeString()} ${name}: ${value}%`)
    last = value
  }
}

async function main() {
  if (!episodes.length) {
    console.log('No episodes registered yet. Scaffold your first episode with: pnpm new ep1 "视频标题"')
    return
  }
  const unknown = named.filter(id => !(covers && id === 'all') && !episodes.some(e => e.id === id))
  if (unknown.length) throw new Error(`unknown episodes: ${unknown.join(', ')}`)
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error('--concurrency takes a positive integer')
  const picked = episodes.filter(e => !named.length || named.includes(e.id))
  if (!covers) checkAssets(picked)

  const tierLabel = isDraft ? 'DRAFT (1080p fast)' : renderScale === 2 ? 'MASTER 4K (3840x2160)' : renderScale === 1 ? 'MASTER 1080p' : 'MASTER 2K (2560x1440)'
  console.log(`bundling [${tierLabel}]…`)
  const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src/index.ts'), webpackOverride, publicDir: PUBLIC })
  const browser = await openBrowser('chrome', { chromiumOptions })
  try {
    if (covers) {
      const wanted = new Set([...picked.map(e => e.id.toUpperCase()), ...(!named.length || named.includes('all') ? ['ALL'] : [])])
      const stills = (await getCompositions(serveUrl, { puppeteerInstance: browser })).filter(c => wanted.has(c.id.split('-')[1] ?? ''))
      fs.mkdirSync(path.join(OUT, 'covers'), { recursive: true })
      for (const composition of stills) {
        const [, episode, ratio] = composition.id.split('-')
        const output = path.join(OUT, 'covers', `${episode.toLowerCase()}-${ratio}.png`)
        await renderStill({ serveUrl, composition, frame: 0, scale: renderScale, output, puppeteerInstance: browser })
        console.log(output)
      }
      return
    }
    fs.mkdirSync(path.join(OUT, 'raw'), { recursive: true })
    for (const episode of picked) {
      const composition = await selectComposition({ serveUrl, id: episode.id.toUpperCase(), puppeteerInstance: browser })
      const outputLocation = path.join(OUT, 'raw', `${episode.id}.mp4`)
      await renderMedia({
        serveUrl,
        composition,
        outputLocation,
        puppeteerInstance: browser,
        chromiumOptions,
        codec: 'h264',
        crf: isDraft ? 20 : 14,
        scale: renderScale,
        imageFormat: isDraft ? 'jpeg' : 'png',
        jpegQuality: isDraft ? 90 : undefined,
        pixelFormat: 'yuv420p',
        colorSpace: 'bt709',
        audioBitrate: '320k',
        enforceAudioTrack: true,
        concurrency,
        timeoutInMilliseconds: 180_000,
        onProgress: logProgress(episode.id),
      })
      console.log(outputLocation)
    }
  } finally {
    await browser.close({ silent: true })
  }
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
