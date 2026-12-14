# ZeroG-Studio

**简体中文** · [English](./README.en.md)

> **Zero-G（Antigravity 驱动） · G-Stack（吃透 Google 订阅全家桶） · Zero Extra API Bill（零额外按量 API 账单）**
>
> 专为 **网页实操教程视频** 打造的 **4K Retina 无损自动录屏 + Qwen3-TTS 声音克隆 + Remotion 2K/4K 矢量合成** 开源制片工厂。

大多数开源 AI 视频工具一上来就要配置昂贵的按量计费 API（OpenAI、ElevenLabs 语音、各类商用生视频接口），而且做出来的网页录屏经过低清裁剪放大后文字一片模糊。

**ZeroG-Studio 换了一条零额外账单的硬核路线**：把你手里现有的 **Google 订阅资源（Antigravity + Gemini 网页版 + Google Flow 网页版 + Google Colab 算力）** 串成一条自动化流水线，搭配本地 **真 4K Retina（`3840×2160` PNG 无损管道）网页采集 + 三态矢量光标 2 倍无损放大**。你只管出选题和拍板分镜，剩下的录屏、隐私打码、配音、剪辑、`-15 LUFS` 响度标准化全自动成片。

*(同时兼容 Claude Code / Codex / Cursor 等主流 AI Coding Agent)*

---

## 核心设计：如何用 Google 订阅全家桶实现「0 额外 API 账单」出大片？

| 制片环节 | 传统方案的开销与痛点 | ZeroG-Studio 的最优解法 |
| :--- | :--- | :--- |
| **总导演与自动剪辑** | 手写脚本或高昂 Agent API Token | **Antigravity** 本地规划分镜、一键生成剧集骨架并调度浏览器子代理 |
| **深度调研与封面插图** | 付费生图 API / 手工找素材 | **Gemini 网页版 / Nano Banana** 联网核实教程细节、生成架构插图与封面底图 |
| **片头 Hook 与概念过渡** | 纯录屏开头枯燥，或买昂贵视频 API | **Google Flow 网页版（Veo）** 生成电影感片头，`pnpm broll:import` 自动标准化为 `30fps + BT.709` |
| **高拟真配音与声音克隆** | ElevenLabs 等按字数高价订阅 | **三通道 0 账单**：本地 `edge-tts`（云希/双语声线）秒出预览 + **Colab 免费 T4**（或本机 NVIDIA GPU）跑 **`Qwen3-TTS-1.7B` 3秒零样本克隆 + `Faster-Whisper large-v3-turbo` 逐词对齐** |
| **网页实操录屏与聚焦放大** | 手动录屏易错重录；普通 Playwright `recordVideo` 仅 1x 缩放 1Mbps，放大必糊 | **原生 Playwright 4K Retina（`3840×2160` PNG 无损管道 $\rightarrow$ CRF 10）+ 真实 DOM 三态光标探测 + `blurSelectors` 隐私自动打码**，Remotion 内对数放大 2 倍依然 **1:1 点对点锐利** |

---

## 六大工程级特性

1. **真 4K 无损原画采集 + 自动隐私护盾**
   以 `1920×1080` 逻辑视口 + `deviceScaleFactor: 2` 采集 **`3840×2160` PNG 无损中间帧（CRF 10 母带，等效 1080p 全 4:4:4 色度清晰度）**；支持 `"blurSelectors"` 与 `"hideSelectors"` 在录制已登录后台时自动对个人邮箱、头像、API Key 施加高斯模糊脱敏，并支持 `"animate": true` 连续捕获 AI 流式吐字动画。
2. **真实 DOM 三态矢量光标 + 物理拟真音效**
   自动读取网页元素真实光标状态，在 Remotion 渲染期用高分屏 SVG 平滑切换 **`default` 箭头 / `pointer` 点击小手 / `text` I 型输入标**，配备双圈物理阻尼点击波纹，以及 48kHz 立体声物理建模合成的微动鼠标 `click`、PBT 机械键盘打字 `key`、气泡 `pop` 与避让人声频段的低通环境音乐床（100% 纯代码生成，零版权风险）。
3. **跨平台专业字体锁定 + 教程专属 HUD 组件**
   内置 `@remotion/google-fonts` 自动加载 **`Inter` + `Noto Sans SC` + `JetBrains Mono`**（带 2.5 秒离线防卡死回退），内置毛玻璃高对比度动态字幕、聚光灯 `<Spotlight>`、毛玻璃 `<Callout>` 以及 3D 机械键帽快捷键浮层 **`<KeyCombo keys={['Ctrl', 'K']} />`**。
4. **文案即唯一事实源（Audio-Driven Timeline）**
   内置软件/网页教程专属中文多音字词典（`重跑/命令行/弹窗/微调/当成` 等自动纠音）；改一句台词，全片镜头、字幕分块、章节进度条、BGM 人声闪避（Ducking）与 B 站 / YouTube 章节时间码全部自动重排。
5. **三档 GPU 硬件加速渲染**
   支持 `pnpm render:draft`（极速审片，提速 3~4 倍）、`pnpm render`（默认原生 2K `2560×1440` · CRF 14 母带，触发视频平台高码率档位）与 `pnpm render:4k`（`3840×2160` 4K 超清母带）。
6. **真实 Chrome 登录态安全隔离复用**
   `pnpm login` 唤起真实 Chrome（支持 Google OAuth）完成一次登录，会话保存在严格 `.gitignore` 隔离的 `auth/` 目录。

---

## 目录结构

```text
ZeroG-Studio/
├── AGENTS.md                        # Agent 协作总纲（分镜确认门禁、资源调度与凭据安全红线）
├── .agents/skills/
│   └── tutorial-video-producer/     # 一条龙制片 Skill（含 Flow 高出片率 Prompt 库与全链路规范）
├── auth/                            # 已登录网页会话 storageState 隔离区（已 gitignore，绝不入库）
├── recordings/                      # 声明式网页录屏配置（JSON，支持隐私打码、流式等待与自动放大）
├── storyboards/                     # 选题分镜方案归档
├── colab/
│   ├── zerog_colab_tts.ipynb        # Colab 免费 T4 旗舰克隆笔记本（Qwen3-TTS-1.7B / F5-TTS + Whisper large-v3-turbo）
│   └── requirements-local-gpu.txt   # （可选）本机有 NVIDIA 显卡时的本地一键克隆依赖清单
├── docs/                            # 专题指南（工作流、发音修正、TTS 选型、渲染提速、逐字稿与投稿）
└── video/                           # Remotion 4 + Playwright 核心工程（内置 ffmpeg/ffprobe，免装全局环境）
    ├── scripts/                     # new / record / login / broll / tts / tts-clone / colab-sync / render / finalize
    └── src/                         # 时间轴引擎、<RetinaRecordingStage>、三态光标、<KeyCombo>、毛玻璃字幕等
```

---

## 快速开始

### 1. 安装环境

需要 **Node.js `>= 22`**、**pnpm `>= 10`** 与 **Python `>= 3.10`**（无需手动安装全局 `ffmpeg`，工程已自动内置）：

```bash
python -m pip install "edge-tts>=7.2,<8"

cd video
pnpm install
pnpm exec playwright install chromium
```

### 2. 创建并制作你的第一期教程

你可以直接在 **Antigravity / Claude Code / Cursor** 中打开本仓库并输入选题（Agent 会自动先出分镜等你拍板），也可以用命令行体验全流程：

```bash
cd video

# 1. 一键生成新剧集骨架（自动创建分镜表、录屏 JSON、脚本、场景组件并完成注册）
pnpm new ep1 "三分钟上手网页自动化"

# 2. （可选）若目标网页需登录，先用真实 Chrome 保存一次登录态
pnpm login my-site https://app.example.com/login

# 3. 执行 4K Retina (3840×2160) 无损网页录屏 + 三态光标/键盘/缩放遥测采集
pnpm record ep1-main

# 4. 生成口播配音与词级时间戳（草稿默认 YunxiNeural；加 ZEROG_VOICE=andrew 可切中英双语声线）
pnpm tts

# 5. （可选）打开 Remotion Studio 实时预览，或先跑极速草稿审片
pnpm studio
pnpm render:draft ep1

# 6. 定稿后切换 Qwen3-TTS-1.7B 零样本克隆配音（Colab 云端或本机 GPU 二选一）
pnpm colab:export ep1                           # 方式 A：上传至 Colab 跑完后执行 pnpm colab:import ../colab/colab-tts-pack.zip
pnpm tts:clone --ref ../voice/ref.wav ep1       # 方式 B：本机有 NVIDIA 显卡时直接本地缓存克隆

# 7. 渲染原生 2K 母带（加 --4k 出 4K）+ -15 LUFS 响度标准化 + 成片硬核质检 + 导出封面与投稿章节
pnpm render ep1 --concurrency 4
pnpm finalize ep1
pnpm delivery-check ep1
pnpm covers
pnpm publish-kit
```

---

## 致谢与开源协议

- 本仓库代码与文档采用 **[MIT License](./LICENSE)** 开源。
- 音频驱动时间轴、字幕分块、响度归一与逐字稿底座衍生自 [yusixian/ai-tutorial-workflow](https://github.com/yusixian/ai-tutorial-workflow)（MIT），在此之上重构并新增了原生 Playwright 4K PNG 无损采集引擎（含真实 DOM 三态光标探测、隐私自动高斯打码、键盘遥测与流式捕获）、`<RetinaRecordingStage>` 矢量无损放大舞台、`<KeyCombo>` 快捷键组件、立体声物理建模音效、`Qwen3-TTS-1.7B + Faster-Whisper large-v3-turbo` 云端/本地双通道克隆管线、Google Flow 素材标准化及 Agent 一条龙制片 Skill。
- **Remotion 许可说明**：[Remotion](https://www.remotion.dev/) 采用独立许可证——个人（含商业用途）、非营利组织及总人数不超过 3 人的营利性团队可免费使用；超过 3 人的商业机构需购买 Company License，详见 [Remotion License FAQ](https://www.remotion.dev/docs/license/faq)。
