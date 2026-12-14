import type { EpisodeScript } from './types'

export const ep3: EpisodeScript = {
  id: 'ep3',
  number: 3,
  title: '网页真实录屏实战',
  subtitle: '自动点击、平滑缩放与口播时间轴联动',
  sections: {
    '3-1': '自动录屏与聚焦',
  },
  music: [{ track: 'demo-bed', scene: 'ep3-title' }],
  scenes: [
    {
      id: 'ep3-title',
      section: '3-0',
      title: '标题',
      lead: 0,
      minSeconds: 3,
      lines: [],
    },
    {
      id: 'ep3-demo',
      section: '3-1',
      title: '网页真实录屏',
      tail: 0.8,
      lines: [
        {
          id: 'ep3-demo-01',
          text: '网页实操不用反复手动重录，声明式配置会自动驱动浏览器输入并平滑移动光标。',
          em: ['自动驱动浏览器'],
        },
        {
          id: 'ep3-demo-02',
          text: '点击关键控件时镜头自动放大聚焦，再和配音字幕精准对齐，直接导出成片。',
          em: ['自动放大聚焦'],
        },
      ],
    },
  ],
}
