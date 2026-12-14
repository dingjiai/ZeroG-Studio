import type { FC } from 'react'
import { EpisodeTitle } from '../../chrome/EpisodeTitle'
import { RetinaRecordingStage } from '../../chrome/RecordingVideo'
import { Callout } from '../../chrome/Stage'
import { type SceneDef, useScene } from '../../episode/Episode'
import { Sfx } from '../../episode/Sfx'
import { cueTextFrame } from '../../lib/captions'
import { ep3 } from '../../script/ep3'

const Title: FC = () => (
  <>
    <EpisodeTitle episode={ep3} />
    <Sfx at={4} name="whoosh" volume={0.35} />
  </>
)

const WebRecordingDemo: FC = () => {
  const { lines, E } = useScene()
  const zoomCue = cueTextFrame(lines[1], '自动放大聚焦')
  return (
    <>
      <RetinaRecordingStage id="demo-todomvc" fullBleed fitToScene>
        <Callout
          box={[675, 241, 560, 62]}
          from={zoomCue}
          to={E(1) - 10}
          text="4K 原画 2.0x 无损矢量放大"
          side="bottom"
          size={22}
        />
      </RetinaRecordingStage>
      <Sfx at={zoomCue} name="pop" volume={0.28} />
    </>
  )
}

export const ep3Scenes: Record<string, SceneDef> = {
  'ep3-title': { component: Title, fullscreen: true },
  // fullscreen: true eliminates double borders so the 4K Retina web page fills 100% of the 2K frame
  'ep3-demo': { component: WebRecordingDemo, fullscreen: true },
}
