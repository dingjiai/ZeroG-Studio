/**
 * Runs local NVIDIA GPU zero-shot voice cloning (`Qwen3-TTS` + `Faster-Whisper large-v3-turbo`)
 * with line-level caching, writing straight into `src/script/tts-manifest.json`.
 *
 * Usage:
 *   pnpm tts:clone --ref ../voice/ref.wav [ep1 ...] [--model 1.7b|0.6b] [--speed 1.05] [--ref-text "..."]
 */
import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { config } from '../src/config'
import { episodes } from '../src/script/episodes'
import { FFMPEG, FFPROBE, PYTHON } from './bin'
import { spokenText } from './spoken-text'

const run = promisify(execFile)
const VIDEO_ROOT = path.resolve(import.meta.dirname, '..')
const OUT_DIR = path.join(VIDEO_ROOT, 'public/audio/tts')
const MANIFEST_PATH = path.join(VIDEO_ROOT, 'src/script/tts-manifest.json')

async function main() {
  const args = process.argv.slice(2)
  const flag = (name: string) => {
    const idx = args.indexOf(name)
    return idx >= 0 ? args[idx + 1] : undefined
  }
  const refArg = flag('--ref') ?? process.env.ZEROG_REF_VOICE
  if (!refArg) {
    console.error('Usage: pnpm tts:clone --ref ../voice/ref.wav [ep1 ...] [--model 1.7b|0.6b] [--speed 1.05]')
    process.exit(1)
  }

  const model = flag('--model') ?? '1.7b'
  const speed = flag('--speed') ?? '1.05'
  const refText = flag('--ref-text') ?? ''
  const flagNames = new Set(['--ref', '--model', '--speed', '--ref-text'])
  const epFilter = args.filter((a, i) => !a.startsWith('--') && !flagNames.has(args[i - 1] ?? ''))

  const picked = episodes.filter(ep => !epFilter.length || epFilter.includes(ep.id))
  const lines = picked.flatMap(ep =>
    ep.scenes.flatMap(s =>
      s.lines.map(l => {
        const raw = l.tts ?? l.text
        return {
          id: l.id,
          text: l.text,
          spoken: config.locale === 'zh' ? spokenText(raw) : raw,
        }
      }),
    ),
  )

  if (!lines.length) {
    console.log('No narration lines to synthesize yet.')
    return
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'zerog-gpu-tts-'))
  const jobFile = path.join(tmpDir, 'job.json')
  const resFile = path.join(tmpDir, 'result.json')
  try {
    await fs.writeFile(jobFile, JSON.stringify({ locale: config.locale, lines }, null, 2))
    await run(
      PYTHON,
      [
        path.join(VIDEO_ROOT, 'scripts/local-gpu-tts.py'),
        '--job',
        jobFile,
        '--ref',
        path.resolve(refArg),
        '--ref-text',
        refText,
        '--model',
        model,
        '--speed',
        speed,
        '--out-dir',
        OUT_DIR,
        '--ffmpeg',
        FFMPEG,
        '--ffprobe',
        FFPROBE,
        '--result',
        resFile,
      ],
      { maxBuffer: 1 << 24 },
    )

    let existing: Record<string, unknown> = {}
    try {
      existing = JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8'))
    } catch {
      existing = {}
    }
    const incoming = JSON.parse(await fs.readFile(resFile, 'utf8')) as Record<string, unknown>
    const merged = { ...existing, ...incoming }
    const allIds = episodes.flatMap(e => e.scenes.flatMap(s => s.lines.map(l => l.id)))
    const ordered = Object.fromEntries(allIds.filter(id => merged[id]).map(id => [id, merged[id]]))
    await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(ordered, null, 1)}\n`)
    console.log(`Updated ${path.relative(VIDEO_ROOT, MANIFEST_PATH)} (${Object.keys(incoming).length} cloned lines)`)
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true })
  }
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
