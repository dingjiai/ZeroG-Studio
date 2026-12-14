# ZeroG-Studio · Antigravity 教程视频制片规则

本工作区用于基于 **原生 Playwright 4K Retina 录屏 + Remotion 矢量舞台 + 双模 TTS（本地 `edge-tts` / Google Colab 零样本克隆）+ Gemini/Flow 网页版** 一条龙生产 2K/4K 超清 16:9 网页实操教程视频。

## 核心协作流程（强制两段式门禁）

每次用户给出新选题时，**严禁未确认分镜就直接开跑长耗时录屏或全量渲染**，必须遵循以下两段式闭环：

1. **阶段一：选题调研与分镜提案（Agent 输出 $\rightarrow$ 等待用户拍板）**
   - 读取 [`.agents/skills/tutorial-video-producer/SKILL.md`](./.agents/skills/tutorial-video-producer/SKILL.md)。
   - 如需深度联网检索最新页面变化或补充视觉脑暴，按需调用内置搜索或 `browser` 子代理访问用户的 **Gemini 网页版**。
   - 在 `storyboards/<ep-id>.md` 生成结构化分镜方案，明确列出：
     - 目标时长、章节划分（16:9 横屏，默认原生 2K `2560×1440` @ 30fps，支持 `--4k`）
     - 逐句口播台词（字幕文案 + 特殊术语读音 `tts`）
     - 每个场景的画面来源：`4K Retina 真实网页录屏` / `Google Flow 片头或概念过渡 B-roll` / `Remotion 动态图文卡片`
     - 是否涉及需要登录态的后台页面（检查 `auth/<site>.json` 是否已就绪）
   - **停下并请用户敲定或修改分镜方案**。

2. **阶段二：自动化制片与成片交付（用户敲定后一条龙执行）**
   - **网页录屏**：编写 `recordings/<clip-id>.json`，运行 `pnpm --dir video record <clip-id>` 生成带平滑光标、点击波纹与自动放大的 30fps MP4（存入 `video/public/recordings/`）。若目标站点需登录且 `auth/<site>.json` 不存在，先提示或运行 `pnpm --dir video login <site> <url>` 由用户完成一次真实 Chrome 登录。
   - **Flow 片头/过渡素材**：对分镜中标记为 `Flow B-roll` 的镜头，调用 `browser` 子代理打开 Google Flow 网页版生成 3~5 秒无水印视频并保存到 `video/public/broll/`。
   - **双模配音与时间轴**：
     - **快速样片预览**：运行 `pnpm --dir video tts`（本地 Python `edge-tts` 秒出逐句音频与词级时间戳 `tts-manifest.json`）。
     - **正式克隆配音**：运行 `pnpm --dir video colab:export <ep-id>` 导出 `colab/tts-job.json`，交由用户在 Google Colab（T4 GPU）运行 `colab/zerog_colab_tts.ipynb` 产出 `colab-tts-pack.zip`，再执行 `pnpm --dir video colab:import ../colab/colab-tts-pack.zip` 无缝替换时间轴。
   - **Remotion 编排与质检导出**：
     - 在 `video/src/script/<ep-id>.ts` 与 `video/src/scenes/<ep-id>/` 编写脚本和画面（真实录屏使用 `<RetinaRecordingStage id="..." fullBleed fitToScene>` 叠加 `<Spotlight>`、`<Callout>`；Flow 片头使用 `<RecordingVideo>`）。
     - 依次执行门禁：`pnpm --dir video typecheck` $\rightarrow$ `pnpm --dir video test` $\rightarrow$ `pnpm --dir video render <ep-id>` $\rightarrow$ `pnpm --dir video finalize <ep-id>`（-15 LUFS 标准响度） $\rightarrow$ `pnpm --dir video delivery-check`。
     - 输出成片 `out/<ep-id>.mp4`、封面 `out/covers/` 与 B站/YouTube 章节简介 `publish/<ep-id>.md`。

## 安全红线

- **登录态隔离**：`auth/` 目录下的所有 Playwright `storageState`、Cookie 与 Token 文件已永久加入 `.gitignore`，严禁提交到 Git、回显明文敏感 Cookie 或写入公开分镜/文档。
- **真人验证接管**：自动化浏览器遇到 Turnstile / CAPTCHA / 二次验证码时，立即停在可见窗口交由用户亲自点击完成，严禁尝试任何绕过手段。
