import type { FC } from 'react'
import { AbsoluteFill, Composition, Folder, Still } from 'remotion'
import { Cover } from './cover/Cover'
import { Episode } from './episode/Episode'
import { entries } from './episode/entries'
import { FPS } from './lib/timeline'
import { FRAME, fonts, theme, useStudioFonts } from './theme'

const COVER_SIZES = [
  { ratio: '16x9', width: 1920, height: 1080 },
  { ratio: '4x3', width: 1440, height: 1080 },
]

const StudioReadyScreen: FC = () => {
  useStudioFonts()
  return (
    <AbsoluteFill
      style={{
        background: theme.ink,
        color: theme.text,
        fontFamily: fonts.sans,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
      }}
    >
      <div
        style={{
          padding: '6px 16px',
          borderRadius: 999,
          background: 'rgba(79, 124, 255, 0.16)',
          border: '1px solid rgba(79, 124, 255, 0.4)',
          color: theme.brandLight,
          fontFamily: fonts.mono,
          fontSize: 20,
          fontWeight: 700,
        }}
      >
        ZeroG-Studio · 4K Retina Engine Ready
      </div>
      <div style={{ fontSize: 72, fontWeight: 800, letterSpacing: -1 }}>等待创建第一期教程剧集</div>
      <div style={{ fontSize: 28, color: theme.dim, maxWidth: 1100, textAlign: 'center', lineHeight: 1.5 }}>
        直接向 Antigravity 发送你的视频选题，或在终端运行下方命令一键生成新剧集骨架：
      </div>
      <div
        style={{
          marginTop: 12,
          padding: '16px 32px',
          borderRadius: 14,
          background: theme.inkRaise,
          border: `1px solid ${theme.line}`,
          fontFamily: fonts.mono,
          fontSize: 26,
          color: theme.accent,
        }}
      >
        pnpm --dir video new ep1 &quot;你的第一期教程标题&quot;
      </div>
    </AbsoluteFill>
  )
}

const episodeComponents = entries.map(({ script, registry, timing, music }) => {
  const Component: FC = () => <Episode timing={timing} registry={registry} sectionTitles={script.sections} music={music} />
  return { id: script.id.toUpperCase(), Component, duration: timing.duration }
})

export const RemotionRoot = () => {
  if (!episodeComponents.length) {
    return <Composition id="ZEROG-READY" component={StudioReadyScreen} durationInFrames={150} fps={FPS} width={FRAME.width} height={FRAME.height} />
  }

  return (
    <>
      <Folder name="episodes">
        {episodeComponents.map(({ id, Component, duration }) => (
          <Composition key={id} id={id} component={Component} durationInFrames={duration} fps={FPS} width={FRAME.width} height={FRAME.height} />
        ))}
      </Folder>
      <Folder name="covers">
        {[...entries.map(e => e.script.id), 'all'].flatMap(episode =>
          COVER_SIZES.map(({ ratio, width, height }) => (
            <Still key={`${episode}-${ratio}`} id={`Cover-${episode.toUpperCase()}-${ratio}`} component={Cover} width={width} height={height} defaultProps={{ episode }} />
          )),
        )}
      </Folder>
    </>
  )
}
