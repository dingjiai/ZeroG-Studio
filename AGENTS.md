# ZeroG-Studio · Antigravity 教程视频制片硬规则

本工作区是基于 **Google 订阅全家桶（Antigravity + Gemini 网页版 + Google Flow 网页版 + Google Colab 算力）+ 原生 Playwright 4K Retina 无损录屏 + Remotion 矢量舞台** 的 2K/4K 网页实操教程视频制片厂。

---

## 铁律：严格四步制片门禁（严禁跳步、严禁闭门造车）

任何新视频选题都**必须严格按以下 1 $\rightarrow$ 2 $\rightarrow$ 3 $\rightarrow$ 4 顺序推进，一步都不能省、一步都不能跳**：

### 第一步：用户出题
- 用户给出视频题目、目标网站或核心表达方向。

### 第二步：强制调用用户的 Gemini 网页版执行深度调研（硬性必走，严禁跳过！）
- 收到题目后的**第一动作**，必须读取 [`.agents/skills/tutorial-video-producer/SKILL.md`](./.agents/skills/tutorial-video-producer/SKILL.md) 并立即调用 `browser` 子代理打开用户的 **Gemini 网页版（`https://gemini.google.com`）**。
- **严禁偷懒跳过**：即使本地有目标网站的源码或文档，也**绝对禁止**不调 Gemini 网页版就自己闭门编分镜！必须通过用户的 Gemini 网页版完成联网竞品节奏调研、受众痛点提炼、3 组黄金前 5 秒开场 Hook 备选、口语化台词打磨以及 Google Flow 片头英文视觉 Prompt 设计。
- **Google 订阅登录态红线**：打开 `gemini.google.com` 或 `labs.google/fx/tools/flow` 时，必须先核验右上角是否已登录用户的 Google 账号；若显示“登录 / Sign in”，**必须立即暂停并请用户在浏览器面板完成登录**，严禁在未登录访客态下凑合提问！

### 第三步：产出分镜方案并停下等用户拍板（硬性必停门禁！）
- 汇总 **Gemini 网页版的调研策划结果** + **目标网页的真实界面动作**，写入 `storyboards/<ep-id>.md`（包含：目标时长、选用的 Hook、逐场画面来源、隐私打码选择器 `blurSelectors`、镜头推拉倍数、快捷键 `<KeyCombo>`、逐句口播台词）。
- **必须停下等待用户明确敲定方案**（如“敲定 / 开拍”）。未经用户确认，严禁提前启动录屏、Flow 生视频或全量渲染。

### 第四步：方案敲定后，按固定资源分工一条龙出片
- **片头与概念过渡 B-roll**：凡分镜标记需 AI 视频画面的镜头，必须调用 `browser` 子代理使用用户的 **Google Flow 网页版（`https://labs.google/fx/tools/flow`）** 生成下载，并通过 `pnpm --dir video broll:import <文件> <id>` 标准化为 `30fps + BT.709`。
- **封面底图与原理插图**：按需调用用户的 **Gemini 网页版 / Nano Banana** 生成。
- **真实网页 4K 无损录屏**：编写 `recordings/<clip-id>.json`（配置 `blurSelectors` 自动高斯打码个人邮箱/API Key/头像），运行 `pnpm --dir video record <clip-id>` 采集 `3840×2160` PNG 无损管道母带与三态光标/按键/缩放遥测。若目标站点需登录且 `auth/<site>.json` 不存在，先运行 `pnpm --dir video login <site> <url>` 由用户在真实 Chrome 登录一次。
- **配音与逐词时间戳对齐**：
  - 初剪审片：运行 `pnpm --dir video tts`（本地 `edge-tts` 默认 `YunxiNeural` 秒出样片）。
  - 正式克隆定稿：运行 `pnpm --dir video colab:export <ep-id>` 配合 **Google Colab（`colab/zerog_colab_tts.ipynb`）** 跑 `Qwen3-TTS-1.7B + Faster-Whisper large-v3-turbo` 导回（或本机有 NVIDIA GPU 时运行 `pnpm --dir video tts:clone --ref ../voice/ref.wav <ep-id>`）。
- **Remotion 2K/4K 渲染与质检交付**：
  - 真实录屏统一使用 `<RetinaRecordingStage id="..." fullBleed fitToScene>` 叠加 `<Spotlight>`、`<Callout>`、`<KeyCombo>`。
  - 依次通过门禁：`typecheck` $\rightarrow$ `test` $\rightarrow$ `render <ep-id>`（默认原生 2K `2560×1440` · CRF 14，审片可用 `render:draft`） $\rightarrow$ `finalize <ep-id>`（`-15 LUFS` 标准响度） $\rightarrow$ `delivery-check <ep-id>` $\rightarrow$ 输出 `out/<ep-id>.mp4`、`covers`、`transcript` 与 `publish-kit`。

---

## 安全与 Git 红线

- **凭据隔离**：`auth/` 目录下的所有登录态 `storageState`、Cookie、`.env` 严禁提交到 Git、回显明文或写入公开文档。
- **真人挑战接管**：浏览器遇到登录、2FA、Turnstile 或 CAPTCHA 时，立即停在可见页面交由用户本人操作，严禁绕过或伪造。
- **Git 授权**：严禁未经用户明确指令擅自执行 `git commit` 或 `git push`。
