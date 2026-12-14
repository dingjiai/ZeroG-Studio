/**
 * Dual-mode TTS bridge for Google Colab zero-shot voice cloning (F5-TTS / CosyVoice / IndexTTS):
 *
 * 1) Export script lines for Colab:
 *      pnpm colab:export [ep1 ...]
 *    -> writes `../colab/tts-job.json`
 *
 * 2) Import Colab output pack (`colab-tts-pack.zip` containing `tts-manifest.json` + `audio/tts/*`):
 *      pnpm colab:import ../colab/colab-tts-pack.zip
 *    -> extracts audio into `public/audio/tts/`, validates durations & word boundaries,
 *       and updates `src/script/tts-manifest.json`.
 */
import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import AdmZip from 'adm-zip'
import { config } from '../src/config'
import type { SpeechTiming, SpeechWord } from '../src/lib/captions'
import { episodes } from '../src/script/episodes'
import { FFPROBE } from './bin'
import { spokenText } from './spoken-text'

const run = promisify(execFile)
const VIDEO_ROOT = path.resolve(import.meta.dirname, '..')
const REPO_ROOT = path.resolve(VIDEO_ROOT, '..')
const COLAB_DIR = path.join(REPO_ROOT, 'colab')
const PUBLIC_DIR = path.join(VIDEO_ROOT, 'public')
const MANIFEST_PATH = path.join(VIDEO_ROOT, 'src/script/tts-manifest.json')

type ManifestEntry = { file: string; seconds: number; speech: SpeechTiming }

async function probeSeconds(file: string): Promise<number> {
  const { stdout } = await run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])
  return Number(stdout.trim())
}

const lettersOnly = (text: string) => [...text.toLowerCase()].filter(c => /[\p{L}\p{N}]/u.test(c))

/**
 * Ensures `speech.text` and `speech.words` strictly satisfy `captions.ts` invariants:
 * - non-empty words
 * - monotonic `from` / `to` within `[0, seconds + 0.15]`
 * - `letters(speech.text)` matches `letters(words.map(w => w.text).join(''))`
 */
function normalizeSpeech(spokenFallback: string, seconds: number, raw?: Partial<SpeechTiming>): SpeechTiming {
  const validWords: SpeechWord[] = []
  let cursor = 0
  for (const w of raw?.words ?? []) {
    if (!w?.text || !lettersOnly(w.text).length) continue
    const from = Math.max(cursor, Math.max(0, Number(w.from ?? cursor)))
    const to = Math.min(seconds + 0.1, Math.max(from + 0.02, Number(w.to ?? from + 0.08)))
    validWords.push({ text: w.text, from: Number(from.toFixed(3)), to: Number(to.toFixed(3)) })
    cursor = from
  }

  if (!validWords.length) {
    // Fallback proportional character timing if alignment wasn't run in Colab
    const chars = lettersOnly(spokenFallback)
    const span = Math.max(0.2, seconds * 0.96)
    const step = span / Math.max(1, chars.length)
    const fallbackWords = (chars.length ? chars : [spokenFallback]).map((ch, i) => ({
      text: ch,
      from: Number((i * step).toFixed(3)),
      to: Number(((i + 1) * step).toFixed(3)),
    }))
    return {
      text: fallbackWords.map(w => w.text).join(''),
      words: fallbackWords,
    }
  }

  return {
    text: validWords.map(w => w.text).join(' '),
    words: validWords,
  }
}

async function exportJob(episodeFilter: string[]) {
  await fs.mkdir(COLAB_DIR, { recursive: true })
  const picked = episodes.filter(ep => !episodeFilter.length || episodeFilter.includes(ep.id))
  if (!picked.length) throw new Error(`No episodes matched: ${episodeFilter.join(', ')}`)

  const lines = picked.flatMap(ep =>
    ep.scenes.flatMap(scene =>
      scene.lines.map(line => {
        const rawSpoken = line.tts ?? line.text
        const spoken = config.locale === 'zh' ? spokenText(rawSpoken) : rawSpoken
        return {
          id: line.id,
          episode: ep.id,
          scene: scene.id,
          text: line.text,
          spoken,
        }
      }),
    ),
  )

  const outFile = path.join(COLAB_DIR, 'tts-job.json')
  await fs.writeFile(
    outFile,
    `${JSON.stringify({ exportedAt: new Date().toISOString(), locale: config.locale, count: lines.length, lines }, null, 2)}\n`,
  )
  console.log(`Exported ${lines.length} narration lines -> ${path.relative(REPO_ROOT, outFile)}`)
  console.log('Upload `colab/tts-job.json` to `colab/zerog_colab_tts.ipynb` on Google Colab (T4 GPU).')
}

async function importPack(zipArg?: string) {
  const zipPath = path.resolve(zipArg ?? path.join(COLAB_DIR, 'colab-tts-pack.zip'))
  await fs.access(zipPath).catch(() => {
    throw new Error(`Colab TTS pack not found: ${zipPath}\nUsage: pnpm colab:import <path-to-colab-tts-pack.zip>`)
  })

  const zip = new AdmZip(zipPath)
  const manifestEntry = zip.getEntry('tts-manifest.json')
  if (!manifestEntry) {
    throw new Error(`Invalid pack (${zipPath}): missing tts-manifest.json at root of zip`)
  }

  const incoming = JSON.parse(manifestEntry.getData().toString('utf8')) as Record<string, ManifestEntry>
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory || entry.entryName === 'tts-manifest.json') continue
    const normalizedRel = entry.entryName.replace(/\\/g, '/')
    if (!normalizedRel.startsWith('audio/tts/')) continue
    const target = path.join(PUBLIC_DIR, normalizedRel)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, entry.getData())
  }

  let existing: Record<string, ManifestEntry> = {}
  try {
    existing = JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8'))
  } catch {
    existing = {}
  }

  const allLines = episodes.flatMap(ep => ep.scenes.flatMap(s => s.lines))
  const lineMap = new Map(allLines.map(l => [l.id, l]))

  let updatedCount = 0
  for (const [lineId, item] of Object.entries(incoming)) {
    const absAudio = path.join(PUBLIC_DIR, item.file)
    await fs.access(absAudio).catch(() => {
      throw new Error(`Missing extracted audio file for ${lineId}: ${absAudio}`)
    })
    const seconds = Number((await probeSeconds(absAudio)).toFixed(3))
    const scriptLine = lineMap.get(lineId)
    const rawSpoken = scriptLine ? (scriptLine.tts ?? scriptLine.text) : (item.speech?.text ?? lineId)
    const spoken = config.locale === 'zh' ? spokenText(rawSpoken) : rawSpoken
    existing[lineId] = {
      file: item.file.replace(/\\/g, '/'),
      seconds,
      speech: normalizeSpeech(spoken, seconds, item.speech),
    }
    updatedCount++
  }

  const ordered = Object.fromEntries(
    allLines.filter(l => existing[l.id]).map(l => [l.id, existing[l.id]]),
  )
  await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(ordered, null, 1)}\n`)
  console.log(`Imported ${updatedCount} Colab voiceover clips -> ${path.relative(VIDEO_ROOT, MANIFEST_PATH)}`)
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  if (cmd === 'export') {
    await exportJob(rest)
  } else if (cmd === 'import') {
    await importPack(rest[0])
  } else {
    console.error('Usage:\n  pnpm colab:export [ep1 ...]\n  pnpm colab:import [../colab/colab-tts-pack.zip]')
    process.exit(1)
  }
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
