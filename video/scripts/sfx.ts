/**
 * Synthesizes studio-grade 48 kHz stereo UI foley effects (`click`, `key`, `pop`, `whoosh`, `chime`)
 * and a warm low-pass filtered ambient music bed (`demo-bed`) that stays clear of the 1.5–4 kHz
 * human vocal presence band: `pnpm sfx`.
 *
 * 100% procedural DSP — zero external assets, zero copyright claims on YouTube or Bilibili.
 */
import fs from 'node:fs/promises'
import path from 'node:path'

const RATE = 48_000
const OUT_DIR = path.resolve(import.meta.dirname, '../public/audio/sfx')

type Stereo = [Float32Array, Float32Array]

const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 2 ** 32
}

const stereoBuffer = (seconds: number): Stereo => {
  const n = Math.ceil(seconds * RATE)
  return [new Float32Array(n), new Float32Array(n)]
}

/** One-pole & RBJ biquad filters for warm organic shaping. */
function lowPass(input: Float32Array, cutoffHz: number): Float32Array {
  const out = new Float32Array(input.length)
  const rc = 1 / (2 * Math.PI * cutoffHz)
  const dt = 1 / RATE
  const alpha = dt / (rc + dt)
  let prev = 0
  for (let i = 0; i < input.length; i++) {
    prev += alpha * (input[i] - prev)
    out[i] = prev
  }
  return out
}

function bandPass(input: Float32Array, freqAt: (i: number) => number, q: number): Float32Array {
  const out = new Float32Array(input.length)
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  for (let i = 0; i < input.length; i++) {
    const w0 = (2 * Math.PI * freqAt(i)) / RATE
    const alpha = Math.sin(w0) / (2 * q)
    const a0 = 1 + alpha
    const b0 = alpha / a0
    const b2 = -alpha / a0
    const a1 = (-2 * Math.cos(w0)) / a0
    const a2 = (1 - alpha) / a0
    const x0 = input[i]
    const y0 = b0 * x0 + b2 * x2 - a1 * y1 - a2 * y2
    out[i] = y0
    x2 = x1
    x1 = x0
    y2 = y1
    y1 = y0
  }
  return out
}

function normalizeStereo([L, R]: Stereo, peak = 0.78): Stereo {
  let max = 0
  for (let i = 0; i < L.length; i++) {
    max = Math.max(max, Math.abs(L[i]), Math.abs(R[i]))
  }
  if (max > 0) {
    const g = peak / max
    for (let i = 0; i < L.length; i++) {
      L[i] *= g
      R[i] *= g
    }
  }
  return [L, R]
}

function declickStereo([L, R]: Stereo, fadeMs = 2.5): Stereo {
  const n = Math.floor((fadeMs / 1000) * RATE)
  for (let i = 0; i < n && i < L.length; i++) {
    const k = i / n
    L[i] *= k
    R[i] *= k
    L[L.length - 1 - i] *= k
    R[R.length - 1 - i] *= k
  }
  return [L, R]
}

/** Tactile dual-transient mouse microswitch (actuation snap + damped shell body). */
function click(): Stereo {
  const [L, R] = stereoBuffer(0.055)
  const rand = seeded(11)
  for (let i = 0; i < L.length; i++) {
    const t = i / RATE
    const snap = t < 0.0018 ? (rand() * 2 - 1) * Math.exp(-t * 1600) : 0
    const release = t > 0.011 && t < 0.016 ? (rand() * 2 - 1) * 0.28 * Math.exp(-(t - 0.011) * 1200) : 0
    const shell =
      Math.sin(2 * Math.PI * 1420 * t) * Math.exp(-t * 135) * 0.55 +
      Math.sin(2 * Math.PI * 2950 * t) * Math.exp(-t * 210) * 0.32
    const sample = snap * 0.65 + release + shell
    L[i] = sample * 0.98
    R[i] = sample * 1.02
  }
  return declickStereo(normalizeStereo([lowPass(L, 7500), lowPass(R, 7500)], 0.58), 0.8)
}

/** Soft lubricated PBT mechanical keyboard switch ("thock": warm low-mid body + gentle switch bottom-out). */
function key(): Stereo {
  const [L, R] = stereoBuffer(0.048)
  const rand = seeded(29)
  const noise = new Float32Array(L.length).map(() => rand() * 2 - 1)
  const woody = bandPass(noise, () => 680, 1.4)
  for (let i = 0; i < L.length; i++) {
    const t = i / RATE
    const transient = t < 0.0025 ? woody[i] * Math.exp(-t * 950) : 0
    const thock =
      Math.sin(2 * Math.PI * 285 * t) * Math.exp(-t * 115) * 0.65 +
      Math.sin(2 * Math.PI * 840 * t) * Math.exp(-t * 170) * 0.3
    const v = transient * 0.9 + thock
    L[i] = v * 1.02
    R[i] = v * 0.96
  }
  return declickStereo(normalizeStereo([lowPass(L, 4200), lowPass(R, 4200)], 0.5), 0.8)
}

/** Organic marimba/droplet UI callout pop. */
function pop(): Stereo {
  const [L, R] = stereoBuffer(0.13)
  let phase1 = 0
  let phase2 = 0
  for (let i = 0; i < L.length; i++) {
    const t = i / RATE
    const freq = 420 + 540 * Math.min(1, (t / 0.038) ** 0.75)
    phase1 += (2 * Math.PI * freq) / RATE
    phase2 += (2 * Math.PI * freq * 2.01) / RATE
    const env = Math.min(1, t / 0.003) * Math.exp(-t * 34)
    const v = (Math.sin(phase1) * 0.85 + Math.sin(phase2) * 0.15) * env
    L[i] = v
    R[i] = v * 0.97
  }
  return declickStereo(normalizeStereo([L, R], 0.56), 1.5)
}

/** Stereo-panned silky air transition whoosh. */
function whoosh(seconds = 0.62): Stereo {
  const [L, R] = stereoBuffer(seconds)
  const randL = seeded(42)
  const randR = seeded(108)
  const noiseL = new Float32Array(L.length).map(() => randL() * 2 - 1)
  const noiseR = new Float32Array(R.length).map(() => randR() * 2 - 1)
  const sweptL = bandPass(noiseL, i => 240 + 2400 * Math.sin((Math.PI * i) / L.length) ** 1.3, 1.1)
  const sweptR = bandPass(noiseR, i => 260 + 2500 * Math.sin((Math.PI * i) / R.length) ** 1.3, 1.1)
  for (let i = 0; i < L.length; i++) {
    const x = i / L.length
    const env = Math.sin(Math.PI * x) ** 2.2
    const pan = 0.35 + 0.3 * x
    L[i] = sweptL[i] * env * (1 - pan * 0.45)
    R[i] = sweptR[i] * env * (0.55 + pan * 0.45)
  }
  return declickStereo(normalizeStereo([lowPass(L, 5800), lowPass(R, 5800)], 0.52), 4)
}

/** Warm major-9th bell shimmer with subtle stereo chorus. */
function chime(): Stereo {
  const [L, R] = stereoBuffer(1.1)
  const partials = [
    [523.25, 0.7], // C5
    [783.99, 0.55], // G5
    [1174.66, 0.38], // D6
    [1318.51, 0.26], // E6
  ]
  for (let i = 0; i < L.length; i++) {
    const t = i / RATE
    let vl = 0
    let vr = 0
    for (const [f, a] of partials) {
      const decay = Math.exp(-t * (2.6 + f / 1400))
      vl += a * Math.sin(2 * Math.PI * f * 0.999 * t) * decay
      vr += a * Math.sin(2 * Math.PI * f * 1.001 * t + 0.25) * decay
    }
    const attack = Math.min(1, t / 0.004)
    L[i] = vl * attack
    R[i] = vr * attack
  }
  return declickStereo(normalizeStereo([L, R], 0.45), 3)
}

/**
 * 24-second seamless stereo warm ambient synth bed (`Fmaj9 -> Em7 -> Dm9 -> Cmaj9`).
 * Low-pass filtered at 1150 Hz so the human voice band (1.5–4 kHz) cuts through crystal clear.
 */
function bed(): Stereo {
  const loop = 24
  const [L, R] = stereoBuffer(loop)
  const chords = [
    [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
    [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
    [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
    [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
  ]
  const hold = loop / chords.length
  const attack = 1.8
  const release = 2.6

  for (let i = 0; i < L.length; i++) {
    const t = i / RATE
    let vl = 0
    let vr = 0
    chords.forEach((notes, k) => {
      const local = (t - k * hold + loop) % loop
      if (local > hold + release) return
      const env =
        Math.sin((Math.PI / 2) * Math.min(1, local / attack)) *
        (local > hold ? Math.cos((Math.PI / 2) * ((local - hold) / release)) : 1)
      notes.forEach((f, idx) => {
        const sub = idx === 0 ? 0.55 * Math.sin(Math.PI * f * local) : 0
        vl += env * (Math.sin(2 * Math.PI * f * 0.9985 * local) * 0.6 + Math.sin(4 * Math.PI * f * local) * 0.12 + sub)
        vr += env * (Math.sin(2 * Math.PI * f * 1.0015 * local + 0.4) * 0.6 + Math.sin(4 * Math.PI * f * 1.001 * local) * 0.12 + sub)
      })
    })
    L[i] = vl
    R[i] = vr
  }

  return normalizeStereo([lowPass(L, 1150), lowPass(R, 1150)], 0.34)
}

function toStereoWav([L, R]: Stereo): Buffer {
  const frames = L.length
  const channels = 2
  const data = Buffer.alloc(frames * channels * 2)
  for (let i = 0; i < frames; i++) {
    const sl = Math.round(Math.max(-1, Math.min(1, L[i])) * 32767)
    const sr = Math.round(Math.max(-1, Math.min(1, R[i])) * 32767)
    data.writeInt16LE(sl, i * 4)
    data.writeInt16LE(sr, i * 4 + 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(channels, 22)
  header.writeUInt32LE(RATE, 24)
  header.writeUInt32LE(RATE * channels * 2, 28)
  header.writeUInt16LE(channels * 2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

const CLIPS: Record<string, () => Stereo> = {
  click,
  key,
  pop,
  whoosh,
  chime,
  'demo-bed': bed,
}

await fs.mkdir(OUT_DIR, { recursive: true })
await Promise.all(Object.entries(CLIPS).map(([name, build]) => fs.writeFile(path.join(OUT_DIR, `${name}.wav`), toStereoWav(build()))))
console.log(`wrote ${Object.keys(CLIPS).join(', ')} (48kHz stereo) to ${path.relative(process.cwd(), OUT_DIR)}`)
