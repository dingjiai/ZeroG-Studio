import type { FC, ReactNode } from 'react'
import { useCurrentFrame } from 'remotion'
import { easeOut, progress } from '../lib/anim'
import type { SubtitleCue } from '../lib/captions'
import { FRAME, fonts, theme } from '../theme'

const emphasize = (text: string, em: string[] = []): ReactNode[] => {
  if (!em.length) return [text]
  const pattern = new RegExp(`(${em.map(e => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g')
  return text.split(pattern).map((part, i) =>
    em.includes(part) ? (
      <span
        key={i}
        style={{
          color: theme.accent,
          textShadow: '0 0 18px rgba(255, 212, 71, 0.28)',
        }}
      >
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/** Frosted-glass studio subtitle capsule with subtle cue-entry motion and high contrast over light or dark web UIs. */
export const Subtitles: FC<{ cues: SubtitleCue[]; fullscreenRanges: [number, number][]; locale?: 'zh' | 'en' }> = ({
  cues,
  fullscreenRanges,
  locale = 'zh',
}) => {
  const frame = useCurrentFrame()
  const cue = cues.find(c => frame >= c.from && frame < c.from + c.duration)
  if (!cue) return null
  const fullscreen = fullscreenRanges.some(([a, b]) => frame >= a && frame < b)
  const bottom = fullscreen ? 56 : FRAME.bottom + 32
  const enter = progress(frame, cue.from, 6, easeOut)

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        opacity: 0.35 + 0.65 * enter,
        transform: `translateY(${(1 - enter) * 6}px)`,
      }}
    >
      <div
        style={{
          maxWidth: 1520,
          padding: '11px 28px 13px',
          borderRadius: 16,
          background: 'rgba(11, 13, 19, 0.86)',
          backdropFilter: 'blur(16px) saturate(140%)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          color: '#FFFFFF',
          fontFamily: fonts.sans,
          fontWeight: 600,
          fontSize: 40,
          lineHeight: 1.42,
          letterSpacing: locale === 'en' ? 0 : 0.6,
          textAlign: 'center',
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.36)',
        }}
      >
        {emphasize(cue.text, cue.em)}
      </div>
    </div>
  )
}
