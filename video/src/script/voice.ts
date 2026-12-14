/**
 * Built-in local draft voice presets (`pnpm tts`, powered by free Edge Neural TTS).
 * Switch the default preset below or override per command via `ZEROG_VOICE=andrew pnpm tts`.
 */
export const VOICE_PRESETS = {
  /** Crisp, steady male narrator — gold standard for Chinese tech & coding tutorials. */
  yunxi: { name: 'zh-CN-YunxiNeural', rate: '+16%', pitch: '+0Hz' },
  /** Clear, warm female narrator for general product walkthroughs. */
  xiaoxiao: { name: 'zh-CN-XiaoxiaoNeural', rate: '+18%', pitch: '+0Hz' },
  /** Native multilingual male voice — seamless Chinese + English code-term code-switching. */
  andrew: { name: 'en-US-AndrewMultilingualNeural', rate: '+10%', pitch: '+0Hz' },
  /** Native multilingual female voice — seamless Chinese + English code-term code-switching. */
  ava: { name: 'en-US-AvaMultilingualNeural', rate: '+10%', pitch: '+0Hz' },
} as const

export type VoicePresetName = keyof typeof VOICE_PRESETS

const envPreset = (typeof process !== 'undefined' ? process.env.ZEROG_VOICE : undefined) as VoicePresetName | undefined

export const VOICE = (envPreset && VOICE_PRESETS[envPreset]) || VOICE_PRESETS.yunxi
