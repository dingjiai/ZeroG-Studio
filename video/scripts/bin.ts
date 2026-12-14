/**
 * Resolves bundled or system binaries (ffmpeg, ffprobe, python) on Windows/macOS/Linux
 * without requiring manual global installations of ffmpeg or uv.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import ffmpegStatic from 'ffmpeg-static'
import ffprobeStatic from 'ffprobe-static'

function resolvePython(): string {
  if (process.env.PYTHON_PATH && fs.existsSync(process.env.PYTHON_PATH)) {
    return process.env.PYTHON_PATH
  }
  for (const candidate of process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python']) {
    try {
      execFileSync(candidate, ['--version'], { stdio: 'ignore' })
      return candidate
    } catch {
      // try next
    }
  }
  return 'python'
}

export const FFMPEG =
  (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH) ? process.env.FFMPEG_PATH : null) ??
  (typeof ffmpegStatic === 'string' && fs.existsSync(ffmpegStatic) ? ffmpegStatic : 'ffmpeg')

export const FFPROBE =
  (process.env.FFPROBE_PATH && fs.existsSync(process.env.FFPROBE_PATH) ? process.env.FFPROBE_PATH : null) ??
  (ffprobeStatic?.path && fs.existsSync(ffprobeStatic.path) ? ffprobeStatic.path : 'ffprobe')

export const PYTHON = resolvePython()

/** Prepend bundled binary directories to PATH so sub-tools (e.g. testreel) find ffmpeg automatically. */
export function ensureMediaBinsInPath(): void {
  const dirs = [FFMPEG, FFPROBE]
    .filter(p => path.isAbsolute(p))
    .map(p => path.dirname(p))
  if (!dirs.length) return
  const current = process.env.PATH ?? ''
  process.env.PATH = [...new Set([...dirs, ...current.split(path.delimiter)])].join(path.delimiter)
}
