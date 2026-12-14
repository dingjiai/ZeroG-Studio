import { useEffect, useState } from 'react'
import { cancelRender, continueRender, delayRender } from 'remotion'

export const theme = {
  ink: '#0B0D12',
  inkRaise: '#141821',
  inkCard: 'rgba(20, 24, 33, 0.92)',
  line: 'rgba(255, 255, 255, 0.11)',
  text: '#F5F7FA',
  dim: 'rgba(245, 247, 250, 0.66)',
  faint: 'rgba(245, 247, 250, 0.36)',
  brand: '#4F7CFF',
  brandLight: '#9DB8FF',
  accent: '#FFD447',
  good: '#5CE6A0',
  paper: '#F5F6F9',
  paperInk: '#14171F',
  paperDim: '#5A6270',
  paperLine: 'rgba(20, 23, 31, 0.10)',
}

/**
 * Prioritizes Inter (Latin/digits) + Noto Sans SC (CJK) + JetBrains Mono (code) loaded via
 * `@remotion/google-fonts`, with graceful local fallbacks (HarmonyOS Sans / PingFang / YaHei UI)
 * when rendering offline.
 */
export const fonts = {
  sans: '"Inter", "Noto Sans SC", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif',
  mono: '"JetBrains Mono", "SF Mono", "Cascadia Mono", Menlo, Consolas, ui-monospace, monospace',
}

/** Screen layout of the framed content: 56 px top bar, 44 px bottom timeline. */
export const FRAME = {
  width: 1920,
  height: 1080,
  top: 56,
  bottom: 44,
  get contentHeight() {
    return this.height - this.top - this.bottom
  },
}

let fontsRequested = false

/**
 * Loads Inter, JetBrains Mono, and Noto Sans SC in the browser bundle with a 2.5s offline guard
 * so renders never hang in restricted network environments.
 */
export function useStudioFonts(): void {
  const [handle] = useState(() => (typeof document !== 'undefined' && !fontsRequested ? delayRender('Loading studio fonts') : null))

  useEffect(() => {
    if (handle === null) return
    fontsRequested = true
    let settled = false
    const finish = () => {
      if (!settled) {
        settled = true
        continueRender(handle)
      }
    }
    const timer = setTimeout(finish, 2500)

    Promise.all([
      import('@remotion/google-fonts/Inter').then(m => m.loadFont('normal', { weights: ['500', '600', '700', '800'], subsets: ['latin'] }).waitUntilDone()),
      import('@remotion/google-fonts/JetBrainsMono').then(m => m.loadFont('normal', { weights: ['500', '700'], subsets: ['latin'] }).waitUntilDone()),
      import('@remotion/google-fonts/NotoSansSC').then(m =>
        m.loadFont('normal', { weights: ['500', '700'], ignoreTooManyRequestsWarning: true }).waitUntilDone(),
      ),
    ])
      .catch(err => {
        // Offline or blocked font CDN: gracefully fall back to system font stack instead of crashing render
        if (err instanceof Error && err.name === 'AbortError') cancelRender(err)
      })
      .finally(() => {
        clearTimeout(timer)
        finish()
      })
  }, [handle])
}
