/**
 * Normalizes video clips downloaded from Google Flow Web (Veo) or external sources
 * into Remotion-ready constant 30fps, 16:9 BT.709 H.264 MP4s in `public/broll/<id>.mp4`,
 * registering metadata in `src/script/broll-manifest.json`.
 *
 * Usage:
 *   pnpm broll:import <path-to-downloaded-video.mp4> <broll-id> [--keep-audio]
 */
import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { FFMPEG, FFPROBE } from './bin'

const run = promisify(execFile)
const VIDEO_ROOT = path.resolve(import.meta.dirname, '..')
const OUT_DIR = path.join(VIDEO_ROOT, 'public/broll')
const MANIFEST_PATH = path.join(VIDEO_ROOT, 'src/script/broll-manifest.json')

export type BrollEntry = {
  file: string
  seconds: number
  width: number
  height: number
  hasAudio: boolean
  importedAt: string
}

async function probe(file: string) {
  const { stdout } = await run(FFPROBE, [
    '-v',
    'error',
    '-show_entries',
    'stream=codec_type,width,height:format=duration',
    '-of',
    'json',
    file,
  ])
  const parsed = JSON.parse(stdout) as {
    streams?: { codec_type?: string; width?: number; height?: number }[]
    format?: { duration?: string }
  }
  const v = parsed.streams?.find(s => s.codec_type === 'video')
  const a = parsed.streams?.find(s => s.codec_type === 'audio')
  return {
    width: Number(v?.width ?? 1920),
    height: Number(v?.height ?? 1080),
    seconds: Number(parsed.format?.duration ?? 0),
    hasAudio: Boolean(a),
  }
}

async function main() {
  const args = process.argv.slice(2)
  const keepAudio = args.includes('--keep-audio')
  const [srcArg, brollId] = args.filter(a => !a.startsWith('--'))

  if (!srcArg || !brollId) {
    console.error('Usage: pnpm broll:import <source-video.mp4> <broll-id> [--keep-audio]')
    process.exit(1)
  }

  const srcPath = path.resolve(srcArg)
  await fs.access(srcPath).catch(() => {
    throw new Error(`Source B-roll video not found: ${srcPath}`)
  })

  await fs.mkdir(OUT_DIR, { recursive: true })
  const outPath = path.join(OUT_DIR, `${brollId}.mp4`)
  const srcMeta = await probe(srcPath)

  // Preserve native resolution up to 3840x2160 while enforcing exact 16:9 aspect & even dimensions
  const targetW = srcMeta.width >= 3200 ? 3840 : srcMeta.width >= 2200 ? 2560 : 1920
  const targetH = Math.round((targetW * 9) / 16)
  const vf = `fps=30,scale=${targetW}:${targetH}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH},setsar=1,format=yuv420p`

  await run(FFMPEG, [
    '-hide_banner',
    '-v',
    'error',
    '-y',
    '-i',
    srcPath,
    '-vf',
    vf,
    ...(keepAudio && srcMeta.hasAudio ? ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000'] : ['-an']),
    '-c:v',
    'libx264',
    '-crf',
    '14',
    '-preset',
    'fast',
    '-g',
    '15',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-movflags',
    '+faststart',
    outPath,
  ])

  const finalMeta = await probe(outPath)
  let manifest: Record<string, BrollEntry> = {}
  try {
    manifest = JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8'))
  } catch {
    manifest = {}
  }

  manifest[brollId] = {
    file: `broll/${brollId}.mp4`,
    seconds: Number(finalMeta.seconds.toFixed(3)),
    width: finalMeta.width,
    height: finalMeta.height,
    hasAudio: keepAudio && finalMeta.hasAudio,
    importedAt: new Date().toISOString(),
  }
  await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`Imported Flow/B-roll clip -> public/broll/${brollId}.mp4 (${finalMeta.width}x${finalMeta.height} @ 30fps, ${finalMeta.seconds.toFixed(2)}s)`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
