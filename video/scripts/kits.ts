/** Upload metadata per episode for `pnpm publish-kit`. */

export type Kit = {
  title: string
  intro: string
  tags: string[]
  docs?: [name: string, url: string][]
  source?: string
}

export const LINKS = {
  materials: 'https://github.com/dingjiai/ZeroG-Studio',
  community: 'https://github.com/dingjiai/ZeroG-Studio/discussions',
  docs: [
    ['ZeroG-Studio GitHub', 'https://github.com/dingjiai/ZeroG-Studio'],
  ] as [string, string][],
}

export const KITS: Record<string, Kit> = {
  // @zerog-kits
}

export const COMPILATION: Kit = {
  title: 'ZeroG-Studio 教程合集',
  intro: '基于 ZeroG-Studio 自动化流水线制作的高清实操教程合集。章节时间码由音频时间轴自动生成。',
  tags: ['教程', 'ZeroG-Studio', 'Remotion', 'Playwright', '4K录屏', 'AI视频'],
}
