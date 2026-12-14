/**
 * Software & web-tutorial pronunciation normalizer for Chinese + English technical scripts.
 *
 * Rules in `READINGS` expand symbols that both human narrators and TTS engines read aloud.
 * Rules in `pinPolyphones` pin notorious Chinese polyphones in software tutorials using
 * equal-length homophones so character-offset alignment in `captions.ts` and `prompter.ts` stays exact.
 */
export const READINGS: [pattern: RegExp, reading: string][] = [
  [/[「」『』]/g, ''],
  [/(\d+)\s*[×xX]\s*(?=\d+)/g, '$1乘'],
  [/(\d)\s*[~～]\s*(?=\d)/g, '$1到'],
]

export const readingText = (text: string) =>
  READINGS.reduce((result, [pattern, reading]) => result.replace(pattern, reading), text)

export const pinPolyphones = (text: string) =>
  text
    // chóng (repeat / rebuild / rerun)
    .replace(/重(新|跑|启|构|试|录|渲|排|装|连|写|置|复|建|算)/g, '虫$1')
    // háng (lines of code / CLI)
    .replace(/(命令|代码|单|多|首|尾|空|换|逐|几|一|两|三|四|五)行/g, '$1航')
    .replace(/行(号|数|内|代码)/g, '航$1')
    // tán (modal / popup)
    .replace(/弹(窗|出|框)/g, '坛$1')
    // zài (load / download)
    .replace(/载(入|进)/g, '在$1')
    // tiáo (debug / invoke / tune — excludes 色调/基调/强调/语调)
    .replace(/微调/g, '微条')
    .replace(/(?<![色基冷强格语音腔])调(试|用|取|参|参数|整|优|度|配|起)/g, '条$1')
    // dàng (treat as — excludes 当前/当时 which are dāng)
    .replace(/当(成|作|做)/g, '荡$1')

/** Pinyin annotations shown in `pnpm prompter` for pinned homophone characters. */
export const PINYIN: Record<string, string> = {
  虫: 'chóng',
  航: 'háng',
  坛: 'tán',
  在: 'zài',
  条: 'tiáo',
  荡: 'dàng',
}

/** Final text sent to Edge-TTS / Qwen3-TTS / F5-TTS when locale is `zh`. */
export const spokenText = (text: string) => pinPolyphones(readingText(text))
