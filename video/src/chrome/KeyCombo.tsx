import type { CSSProperties, FC } from 'react'
import { useCurrentFrame } from 'remotion'
import { Sfx } from '../episode/Sfx'
import { easeInOut, land, progress } from '../lib/anim'
import { fonts, theme } from '../theme'

export type KeyComboProps = {
  /** Keys to display as tactile 3D keycaps, e.g. `['Ctrl', 'Shift', 'P']` or `['Enter']`. */
  keys: string[]
  /** Optional description next to the shortcut, e.g. `"打开命令面板"`. */
  label?: string
  /** Scene-relative start frame. */
  from: number
  /** Scene-relative end frame. */
  to: number
  /** Screen anchor position. */
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'center'
  /** Play subtle mechanical key sound when appearing. Default: true. */
  sound?: boolean
}

const POSITIONS: Record<NonNullable<KeyComboProps['position']>, CSSProperties> = {
  'top-right': { top: 84, right: 56 },
  'top-left': { top: 84, left: 56 },
  'bottom-right': { bottom: 152, right: 56 },
  'bottom-left': { bottom: 152, left: 56 },
  center: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
}

/**
 * Tactile 3D keyboard shortcut HUD overlay for web & software tutorials.
 */
export const KeyCombo: FC<KeyComboProps> = ({
  keys,
  label,
  from,
  to,
  position = 'bottom-right',
  sound = true,
}) => {
  const frame = useCurrentFrame()
  const enter = land(frame, from)
  const fade = progress(frame, from, 8) * (1 - progress(frame, to - 8, 8, easeInOut))

  return (
    <>
      {sound && <Sfx at={from} name="key" volume={0.32} />}
      {fade > 0 ? (
        <div
          style={{
            position: 'absolute',
            ...POSITIONS[position],
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 20px',
            borderRadius: 16,
            background: 'rgba(13, 16, 23, 0.88)',
            backdropFilter: 'blur(16px) saturate(140%)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: '0 18px 44px rgba(0, 0, 0, 0.42)',
            opacity: fade,
            transform:
              position === 'center'
                ? `translate(-50%, -50%) scale(${0.92 + 0.08 * enter})`
                : `translateY(${(1 - enter) * 12}px) scale(${0.94 + 0.06 * enter})`,
            pointerEvents: 'none',
            zIndex: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {keys.map((k, i) => (
              <span key={`${k}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <kbd
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: 42,
                    height: 40,
                    padding: '0 13px',
                    borderRadius: 10,
                    background: 'linear-gradient(180deg, #2A3040 0%, #1C212D 100%)',
                    border: '1px solid rgba(255, 255, 255, 0.22)',
                    boxShadow: '0 3px 0 #0D1017, inset 0 1px 0 rgba(255, 255, 255, 0.18)',
                    color: '#FFFFFF',
                    fontFamily: fonts.mono,
                    fontSize: 21,
                    fontWeight: 700,
                    letterSpacing: 0.4,
                  }}
                >
                  {k}
                </kbd>
                {i < keys.length - 1 ? (
                  <span style={{ color: theme.faint, fontFamily: fonts.mono, fontSize: 18, fontWeight: 700 }}>+</span>
                ) : null}
              </span>
            ))}
          </div>
          {label ? (
            <span
              style={{
                marginLeft: 6,
                paddingLeft: 14,
                borderLeft: `1px solid ${theme.line}`,
                color: theme.text,
                fontFamily: fonts.sans,
                fontSize: 22,
                fontWeight: 600,
              }}
            >
              {label}
            </span>
          ) : null}
        </div>
      ) : null}
    </>
  )
}
