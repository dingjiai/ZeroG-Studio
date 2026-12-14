/**
 * Scaffolds a brand-new episode across storyboard, 4K Retina recording JSON, script, scene registry,
 * and upload kit in one command:
 *
 *   pnpm new ep1 "用 ZeroG-Studio 制作超清网页教程"
 */
import fs from 'node:fs/promises'
import path from 'node:path'

const VIDEO_ROOT = path.resolve(import.meta.dirname, '..')
const REPO_ROOT = path.resolve(VIDEO_ROOT, '..')

async function main() {
  const [rawId, rawTitle] = process.argv.slice(2)
  if (!rawId || !/^[a-z][a-z0-9]*$/i.test(rawId)) {
    console.error('Usage: pnpm new <ep-id> "<episode-title>"\nExample: pnpm new ep1 "三分钟上手网页自动化"')
    process.exit(1)
  }

  const id = rawId.toLowerCase()
  const title = rawTitle?.trim() || '新教程剧集'
  const numMatch = id.match(/(\d+)$/)
  const epNum = numMatch ? Number(numMatch[1]) : 1

  const scriptFile = path.join(VIDEO_ROOT, 'src/script', `${id}.ts`)
  const sceneDir = path.join(VIDEO_ROOT, 'src/scenes', id)
  const sceneFile = path.join(sceneDir, 'index.tsx')
  const recordingFile = path.join(REPO_ROOT, 'recordings', `${id}-main.json`)
  const storyboardFile = path.join(REPO_ROOT, 'storyboards', `${id}.md`)

  const exists = await fs
    .access(scriptFile)
    .then(() => true)
    .catch(() => false)
  if (exists) {
    throw new Error(`Episode "${id}" already exists at ${scriptFile}`)
  }

  await fs.mkdir(sceneDir, { recursive: true })
  await fs.mkdir(path.dirname(recordingFile), { recursive: true })
  await fs.mkdir(path.dirname(storyboardFile), { recursive: true })

  await fs.writeFile(
    storyboardFile,
    `# ${id.toUpperCase()}：${title}

- **画幅与母带规格**：16:9 横屏（默认直出原生 2K \`2560×1440\` @ 30fps · \`-15 LUFS\` 标准响度）
- **配音模式**：草稿期 \`pnpm tts\`（YunxiNeural） / 定稿期 \`Qwen3-TTS-1.7B\` 克隆
- **所需登录态**：无（如需登录态请先跑 \`pnpm --dir video login <site> <url>\`）

| 场景 ID | 章节 | 画面来源 | 画面动作与镜头设计 | 逐句口播台词 |
| :--- | :--- | :--- | :--- | :--- |
| \`${id}-title\` | \`${epNum}-0\` 开场 | 标题卡 / Flow B-roll | 展示本期主题与副标题 | *(无口播，3 秒)* |
| \`${id}-main\` | \`${epNum}-1\` 实操演示 | 4K Retina 录屏 (\`recordings/${id}-main.json\`) | 自动打开目标网页 -> 三态矢量光标点击并 2.0x 无损放大 | 1. 这里填写第一句实操讲解台词。<br>2. 这里填写第二句关键步骤台词。 |
`,
  )

  await fs.writeFile(
    recordingFile,
    `${JSON.stringify(
      {
        url: 'https://example.com',
        blurSelectors: [],
        hideSelectors: [],
        steps: [
          { action: 'wait', ms: 500 },
          { action: 'click', selector: 'a', zoom: 1.85, zoomHoldMs: 700, pauseAfter: 500 },
          { action: 'wait', ms: 600 },
        ],
      },
      null,
      2,
    )}\n`,
  )

  await fs.writeFile(
    scriptFile,
    `import type { EpisodeScript } from './types'

export const ${id}: EpisodeScript = {
  id: '${id}',
  number: ${epNum},
  title: ${JSON.stringify(title)},
  subtitle: '基于 ZeroG-Studio 4K Retina 流水线制作',
  sections: {
    '${epNum}-1': '核心实操',
  },
  music: [{ track: 'demo-bed', scene: '${id}-title' }],
  scenes: [
    {
      id: '${id}-title',
      section: '${epNum}-0',
      title: '开场',
      lead: 0,
      minSeconds: 3,
      lines: [],
    },
    {
      id: '${id}-main',
      section: '${epNum}-1',
      title: '核心实操',
      tail: 0.8,
      lines: [
        { id: '${id}-main-01', text: '欢迎收看本期教程，下面开始实操演示。' },
        { id: '${id}-main-02', text: '点击关键区域时，镜头会基于 4K 原画执行二倍无损放大。', em: ['二倍无损放大'] },
      ],
    },
  ],
}
`,
  )

  await fs.writeFile(
    sceneFile,
    `import type { FC } from 'react'
import { EpisodeTitle } from '../../chrome/EpisodeTitle'
import { KeyCombo } from '../../chrome/KeyCombo'
import { RetinaRecordingStage } from '../../chrome/RecordingVideo'
import { Callout } from '../../chrome/Stage'
import { type SceneDef, useScene } from '../../episode/Episode'
import { Sfx } from '../../episode/Sfx'
import { ${id} } from '../../script/${id}'

const Title: FC = () => (
  <>
    <EpisodeTitle episode={${id}} />
    <Sfx at={4} name="whoosh" volume={0.35} />
  </>
)

const MainDemo: FC = () => {
  const { L, E } = useScene()
  return (
    <RetinaRecordingStage id="${id}-main" fullBleed fitToScene>
      <KeyCombo keys={['Ctrl', 'K']} label="快捷操作示例" from={L(0) + 12} to={E(0)} position="top-right" />
      <Callout box={[640, 320, 640, 120]} from={L(1)} to={E(1) - 8} text="4K Retina 无损聚焦" side="bottom" />
    </RetinaRecordingStage>
  )
}

export const ${id}Scenes: Record<string, SceneDef> = {
  '${id}-title': { component: Title, fullscreen: true },
  '${id}-main': { component: MainDemo, fullscreen: true },
}
`,
  )

  // Register in episodes.ts
  const episodesPath = path.join(VIDEO_ROOT, 'src/script/episodes.ts')
  let episodesSrc = await fs.readFile(episodesPath, 'utf8')
  episodesSrc = episodesSrc
    .replace('// @zerog-episode-imports', `import { ${id} } from './${id}'\n// @zerog-episode-imports`)
    .replace('// @zerog-episode-list', `${id},\n  // @zerog-episode-list`)
  await fs.writeFile(episodesPath, episodesSrc)

  // Register in entries.ts
  const entriesPath = path.join(VIDEO_ROOT, 'src/episode/entries.ts')
  let entriesSrc = await fs.readFile(entriesPath, 'utf8')
  entriesSrc = entriesSrc
    .replace('// @zerog-scene-imports', `import { ${id}Scenes } from '../scenes/${id}'\n// @zerog-scene-imports`)
    .replace('// @zerog-scene-registries', `${id}: ${id}Scenes,\n  // @zerog-scene-registries`)
  await fs.writeFile(entriesPath, entriesSrc)

  // Register in kits.ts
  const kitsPath = path.join(VIDEO_ROOT, 'scripts/kits.ts')
  let kitsSrc = await fs.readFile(kitsPath, 'utf8')
  kitsSrc = kitsSrc.replace(
    '// @zerog-kits',
    `${id}: {\n    title: ${JSON.stringify(title)},\n    intro: ${JSON.stringify(`${title} —— 章节时间码由 ZeroG-Studio 自动生成。`)},\n    tags: ['教程', '实操', 'ZeroG-Studio'],\n  },\n  // @zerog-kits`,
  )
  await fs.writeFile(kitsPath, kitsSrc)

  console.log(`Scaffolded episode [${id}] "${title}":`)
  console.log(`  - Storyboard : storyboards/${id}.md`)
  console.log(`  - Recording  : recordings/${id}-main.json`)
  console.log(`  - Script     : video/src/script/${id}.ts`)
  console.log(`  - Scenes     : video/src/scenes/${id}/index.tsx`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
