import { Video } from '@remotion/media'
import type { CSSProperties, FC, ReactNode } from 'react'
import { staticFile, useCurrentFrame } from 'remotion'
import { useScene } from '../episode/Episode'
import { Sfx } from '../episode/Sfx'
import { type Box, place } from '../lib/boxes'
import { FPS } from '../lib/timeline'
import recordingsManifestJson from '../script/recordings-manifest.json'
import { gatherSpotlights } from './Spotlight'
import { type CameraKey, Cursor, type CursorKey, cameraAt, FIT_SCALE, PAGE, Stage } from './Stage'

type ManifestRecord = {
  file: string
  frames: number
  seconds: number
  width: number
  height: number
  cursor?: CursorKey[]
  camera?: CameraKey[]
  keyFrames?: number[]
}

const MANIFEST = recordingsManifestJson as Record<string, ManifestRecord>

export type RetinaRecordingStageProps = {
  /** Clip ID from `recordings/<id>.json` -> `recordings-manifest.json`. */
  id: string
  /** Fill the entire 16:9 viewport edge-to-edge (recommended for maximum sharpness; set scene `fullscreen: true`). */
  fullBleed?: boolean
  /** Fit recording playback speed & cursor/camera keyframes proportionally to the voiced scene duration. */
  fitToScene?: boolean
  /** Optional extra camera keyframes (merged or overriding auto-recorded zoom telemetry). */
  camera?: CameraKey[]
  /** Play subtle click sound effects at each recorded mouse click. */
  clickSfx?: boolean
  /** Play tactile mechanical key sounds on recorded typing keystrokes. */
  keySfx?: boolean
  /** Optional `<Spotlight>` / `<Callout>` / `<KeyCombo>` overlays in 1920×1080 page coordinates. */
  children?: ReactNode
}

/**
 * High-DPI 4K Retina (3840×2160) web recording stage:
 * - Plays the near-lossless 4K raw browser recording
 * - Applies lossless mathematical camera pan/zoom from recorded telemetry
 * - Renders Remotion's crisp vector SVG `<Cursor>`, click ripples, and click SFX
 */
export const RetinaRecordingStage: FC<RetinaRecordingStageProps> = ({
  id,
  fullBleed = true,
  fitToScene = true,
  camera: customCamera,
  clickSfx = true,
  keySfx = true,
  children,
}) => {
  const scene = useScene()
  const frame = useCurrentFrame()
  const entry = MANIFEST[id]
  if (!entry) {
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          background: '#0F1116',
          color: '#F4F5F7',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ fontSize: 36, fontWeight: 700 }}>4K Retina 录屏尚未生成：{id}</div>
        <div style={{ fontSize: 24, opacity: 0.7, fontFamily: 'monospace' }}>请先运行：pnpm record {id}</div>
      </div>
    )
  }

  const clipFrames = Math.max(1, entry.frames || Math.round(entry.seconds * FPS))
  const playbackRate = fitToScene ? Math.min(2.2, Math.max(0.45, clipFrames / Math.max(1, scene.duration))) : 1
  const scaleFrame = (f: number) => Math.round(f / playbackRate)

  const cursorKeys: CursorKey[] = (entry.cursor ?? []).map(k => ({
    ...k,
    at: scaleFrame(k.at),
  }))

  const cameraKeys: CameraKey[] =
    customCamera ??
    (entry.camera ?? [{ at: 0 }]).map(k => ({
      ...k,
      at: scaleFrame(k.at),
      dur: k.dur ? Math.max(14, scaleFrame(k.dur)) : undefined,
    }))

  const clickFrames = clickSfx ? cursorKeys.filter(k => k.click).map(k => k.at) : []
  // Throttle keystrokes to >= 2 frames apart so fast typing sounds crisp without clipping
  const typingFrames: number[] = []
  if (keySfx && entry.keyFrames?.length) {
    for (const rawF of entry.keyFrames) {
      const sf = scaleFrame(rawF)
      if (!typingFrames.length || sf - typingFrames[typingFrames.length - 1] >= 2) {
        typingFrames.push(sf)
      }
    }
  }

  if (!fullBleed) {
    return (
      <>
        <Stage camera={cameraKeys}>
          <div style={{ position: 'absolute', inset: 0, background: '#FFFFFF' }}>
            <Video
              src={staticFile(entry.file)}
              muted
              objectFit="cover"
              playbackRate={playbackRate}
              style={{ width: '100%', height: '100%' }}
            />
          </div>
          {children}
          {cursorKeys.length > 0 && <Cursor keys={cursorKeys} hideAt={scene.duration - 6} />}
        </Stage>
        {clickFrames.map((at, idx) => (
          <Sfx key={`c-${at}-${idx}`} at={at} name="click" volume={0.28} />
        ))}
        {typingFrames.map((at, idx) => (
          <Sfx key={`k-${at}-${idx}`} at={at} name="key" volume={0.18} />
        ))}
      </>
    )
  }

  // Full-bleed 1920×1080 logical viewport (scaled natively to 2560×1440 2K / 3840×2160 4K by Remotion):
  // Zero wasted borders, 1:1 edge-to-edge clarity, clamped so camera zoom never exposes black edges.
  const cam = cameraAt(frame, cameraKeys)
  const s = Math.max(1, cam.s / FIT_SCALE)
  const rawTx = PAGE.width / 2 - cam.cx * s
  const rawTy = PAGE.height / 2 - cam.cy * s
  const tx = Math.min(0, Math.max(PAGE.width - PAGE.width * s, rawTx))
  const ty = Math.min(0, Math.max(PAGE.height - PAGE.height * s, rawTy))

  return (
    <>
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#0F1116' }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: PAGE.width,
            height: PAGE.height,
            transformOrigin: '0 0',
            transform: `translate(${tx}px, ${ty}px) scale(${s})`,
          }}
        >
          <Video
            src={staticFile(entry.file)}
            muted
            objectFit="cover"
            playbackRate={playbackRate}
            style={{ width: '100%', height: '100%' }}
          />
          {gatherSpotlights(
            <>
              {children}
              {cursorKeys.length > 0 && <Cursor keys={cursorKeys} hideAt={scene.duration - 6} />}
            </>,
          )}
        </div>
      </div>
      {clickFrames.map((at, idx) => (
        <Sfx key={`c-${at}-${idx}`} at={at} name="click" volume={0.28} />
      ))}
      {typingFrames.map((at, idx) => (
        <Sfx key={`k-${at}-${idx}`} at={at} name="key" volume={0.18} />
      ))}
    </>
  )
}

export type RecordingVideoProps = {
  /** Path under `video/public/`, e.g. `"broll/flow-intro.mp4"`. */
  src: string
  box?: Box
  clipSeconds?: number
  fitToScene?: boolean
  playbackRate?: number
  trimBeforeSeconds?: number
  loop?: boolean
  borderRadius?: number
  shadow?: boolean
  style?: CSSProperties
}

const DEFAULT_BOX: Box = [0, 0, 1920, 1080]

/** Generic video layer for Google Flow B-roll intros or custom video clips. */
export const RecordingVideo: FC<RecordingVideoProps> = ({
  src,
  box = DEFAULT_BOX,
  clipSeconds,
  fitToScene = false,
  playbackRate = 1,
  trimBeforeSeconds = 0,
  loop = false,
  borderRadius = 0,
  shadow = false,
  style,
}) => {
  const scene = useScene()
  const sceneSeconds = Math.max(0.5, scene.duration / FPS)
  const resolvedRate =
    fitToScene && clipSeconds && clipSeconds > 0
      ? Math.min(2.5, Math.max(0.4, clipSeconds / sceneSeconds))
      : playbackRate

  return (
    <div
      style={{
        ...place(box),
        borderRadius,
        overflow: 'hidden',
        background: '#0F1117',
        boxShadow: shadow ? '0 30px 90px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.1)' : undefined,
        ...style,
      }}
    >
      <Video
        src={staticFile(src)}
        muted
        loop={loop}
        objectFit="cover"
        playbackRate={resolvedRate}
        trimBefore={trimBeforeSeconds > 0 ? Math.round(trimBeforeSeconds * FPS) : undefined}
        style={{
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  )
}
