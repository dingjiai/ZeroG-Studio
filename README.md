# ZeroG-Studio

**简体中文** · [English](./README.en.md)

> **Zero-G（Antigravity 驱动） · G-Stack（吃透 Google 订阅全家桶） · Zero Extra API Bill（零额外按量 API 账单）**
>
> 专为 **网页实操教程视频** 打造的 **4K Retina 自动录屏 + Remotion 2K/4K 矢量合成** 开源制片工厂。

大多数开源 AI 视频工具一上来就要配置昂贵的按量计费 API（OpenAI、ElevenLabs 语音、各类商用生视频接口），而且做出来的网页录屏经过低清裁剪放大后文字一片模糊。

**ZeroG-Studio 换了一条更聪明、零额外账单的路线**：直接把你手里现有的 **Google 订阅资源（Antigravity + Gemini 网页版 + Google Flow 网页版 + Google Colab 算力）** 串成一条自动化流水线，搭配本地 **真 4K Retina（`3840×2160`）网页原画采集 + Remotion 矢量鼠标 2 倍无损放大**，你只管出选题和拍板分镜，剩下的录屏、配音、剪辑、响度标准化全自动成片。

*(同时兼容 Claude Code / Codex / Cursor 等主流 AI Coding Agent)*

---

## 核心设计：如何用 Google 订阅全家桶实现「0 额外 API 账单」出大片？

| 制片环节 | 传统方案的开销与痛点 | ZeroG-Studio 的零账单解法 |
| :--- | :--- | :--- |
| **总导演与自动剪辑** | 手写脚本或昂贵 Agent API Token | **Antigravity** 本地规划分镜、生成自动化脚本并驱动浏览器子代理 |
| **深度调研与封面插图** | 付费生图 API / 手工找素材 | **Gemini 网页版 / Nano Banana** 联网核实教程细节、生成架构插图与封面底图 |
| **片头 Hook 与概念过渡** | 纯录屏开头枯燥，或买昂贵视频 API | **Google Flow 网页版（Veo）** 利用订阅额度生成 3~5s 电影感片头与概念 B-roll |
| **高拟真配音与声音克隆** | ElevenLabs 等按字数高价订阅 | **双模 0 成本**：本地 `edge-tts` 秒出预览样片 + **Google Colab 免费 T4** 跑 `F5-TTS` 零样本声音克隆与 `Faster-Whisper` 词级对齐 |
| **网页实操录屏与聚焦放大** | 手动录屏易错重录；普通 Playwright `recordVideo` 仅 1x 缩放 1Mbps，放大必糊 | **原生 Playwright 4K Retina（`3840×2160`）超采样采集 + 帧级坐标遥测**，在 Remotion 内做对数推拉与 SVG 矢量光标——**放大 2 倍依然 1:1 点对点锐利** |

---

## 四大技术亮点

1. **真 4K Retina 原画采集（拒绝 720p 套娃发糊）**
   摒弃 Playwright 内置的低码率 VP8 测试录屏接口，直接以 `1920×1080` 逻辑视口 + `deviceScaleFactor: 2` 确定性步进采集 **`3840×2160`（CRF 12 近无损）** 网页画面，零掉帧、零双层黑边套娃。
2. **鼠标与镜头遥测分离（Screen Studio 同款无损矢量放大）**
   录屏阶段不烧录假光标、不做有损裁剪，只导出精确到帧的 `(frame, x, y, boundingBox)` 遥测 JSON；渲染期由 Remotion `<RetinaRecordingStage>` 在 4K 原画上执行恒定支点对数放大，并实时绘制高分屏 SVG 矢量光标、点击波纹与音效。
3. **文案脚本即唯一事实源（Audio-Driven Timeline）**
   每句口播时长与逐词时间戳自动驱动全片时间轴、底部动态字幕分块、顶部章节进度条、重点聚光灯（`<Spotlight>`）、人声响起时 BGM 自动压低（Ducking）以及 B 站 / YouTube 章节时间码导出。
4. **真实登录态安全隔离复用**
   `pnpm login` 一键唤起本机真实 Google Chrome（或通过 CDP 挂载已有浏览器），手动过完一次 OAuth / 二次验证后，会话保存在严格 `.gitignore` 隔离的 `auth/` 目录，后续录屏直接免登录进入后台页面。

---

## 流水线架构

```text
你出选题 ──► Antigravity 调研并生成分镜 (storyboards/*.md) ──► 你拍板确认（必停门禁）
                                                                   │
      ┌────────────────────────────────┬───────────────────────────┴────────────────────┐
      ▼                                ▼                                                ▼
recordings/*.json                Flow / Gemini 网页版                       video/src/script/ep*.ts
      │                         (Browser Agent 自动采集)                                │
      ▼                                │                                   ┌────────────┴────────────┐
pnpm record                            ▼                                   ▼                         ▼
(3840×2160 4K Retina 原画      video/public/broll/*.mp4               pnpm tts                 Colab T4 GPU
 + 鼠标/缩放遥测清单)                                            (本地 Edge-TTS 秒出预览)  (F5-TTS 克隆 + Whisper 对齐)
      │                                │                                   └────────────┬────────────┘
      └────────────────────────────────┴──────────► Remotion 合成舞台 ◄─────────────────┘
                                       (<RetinaRecordingStage> + 矢量光标/聚光灯/字幕/BGM闪避)
                                                               │
                                                               ▼
                                   pnpm render (默认原生 2K 2560×1440 · CRF 14 / 可选 --4k)
                                                               │
                                                               ▼
                                   pnpm finalize (-15 LUFS 标准响度) ──► pnpm delivery-check
                                                               │
                                                               ▼
                                      out/<ep>.mp4 + 封面 + 逐字稿 + B站/YouTube 章节时间码
```

---

## 目录结构

```text
ZeroG-Studio/
├── AGENTS.md                        # Agent 协作总纲（分镜确认门禁、资源调度与凭据安全红线）
├── .agents/skills/
│   └── tutorial-video-producer/     # 一条龙制片 Skill（联动 4K 录屏、Flow、Gemini、Colab 与 Remotion）
├── auth/                            # 已登录网页会话 storageState 隔离区（已 gitignore，绝不入库）
├── recordings/                      # 声明式网页录屏配置（JSON，控制点击、输入与自动放大倍数）
├── storyboards/                     # 选题分镜方案归档
├── colab/
│   └── zerog_colab_tts.ipynb        # Google Colab 免费 T4 零样本声音克隆 + 逐词时间戳一键打包器
├── docs/                            # 专题指南（工作流、发音修正、TTS 选型、渲染提速、逐字稿与投稿）
└── video/                           # Remotion 4 + Playwright 核心工程（内置 ffmpeg/ffprobe，免装全局环境）
    ├── scripts/                     # record / login / tts / colab-sync / render / finalize / delivery-check
    └── src/                         # 脚本数据、时间轴引擎、<RetinaRecordingStage>、字幕与场景组件
```

---

## 快速开始

### 1. 环境准备

- **Node.js** `>= 22` 与 **pnpm** `>= 10`
- **Python** `>= 3.10`（用于本地免费 `edge-tts` 秒出预览配音）
- *无需手动安装全局 `ffmpeg` / `ffprobe`*（工程已通过 `ffmpeg-static` / `ffprobe-static` 自动内置）。

### 2. 安装依赖

```bash
python -m pip install "edge-tts>=7.2,<8"

cd video
pnpm install
pnpm exec playwright install chromium
```

### 3. 一键跑通内置的 4K Retina 网页录屏样片（`ep3`）

```bash
# 在 video/ 目录下执行：
pnpm record demo-todomvc          # 1. 自动打开网页采集 3840×2160 原画与帧级鼠标/缩放遥测
pnpm tts                          # 2. 合成口播配音与逐词时间戳（按句缓存）
pnpm studio                       # 3. （可选）打开浏览器可视化预览时间轴与矢量镜头
pnpm render ep3 --concurrency 4   # 4. 渲染原生 2K (2560×1440 · CRF 14) 成片（加 --4k 出 4K，--1080p 出 1080p）
pnpm finalize ep3                 # 5. EBU R128 两遍响度标准化至 -15 LUFS -> ../out/ep3.mp4
pnpm delivery-check ep3           # 6. 校验帧数、分辨率、BT.709 色彩空间、音画同步误差与完整解码
```

渲染完成后打开根目录下的 `out/ep3.mp4` 即可查看 2K 超清成片。

---

## 进阶用法

### 1. 和 Antigravity 配合一条龙做新视频

在 Antigravity 中打开 `ZeroG-Studio` 目录，直接输入选题：

> “我们要做一期 3 分钟实操教程：教新手怎么用 XXX 网页工具完成 YYY。先给我出分镜方案。”

Agent 会自动遵循 [`AGENTS.md`](./AGENTS.md) 与 [`SKILL.md`](./.agents/skills/tutorial-video-producer/SKILL.md)，先输出 `storyboards/<ep>.md` 等你拍板；你确认后自动调用浏览器录制 4K 网页操作、去 Flow 生成片头过渡、合成配音并导出成片。

### 2. 录制需要登录账号的后台页面

```bash
cd video
# 唤起本机真实 Google Chrome（支持 Google OAuth 等登录），登录完毕回终端按回车即可保存
pnpm login my-app https://app.example.com/login
```

在 `recordings/<clip>.json` 中加入 `"storageState": "./auth/my-app.json"`，录屏将直接从已登录状态开始，不会把账号密码输入过程录进视频。

### 3. 使用 Google Colab 免费算力克隆你自己的声音

1. 本地导出待配音台词：`pnpm --dir video colab:export ep3`（生成 `colab/tts-job.json`）。
2. 在 Google Colab（切换为 **T4 GPU**）打开 `colab/zerog_colab_tts.ipynb`，上传 `tts-job.json` 和一段 10~15 秒干净参考干音，运行完成后自动下载 `colab-tts-pack.zip`。
3. 本地一键导回并自动重排全片时间轴：`pnpm --dir video colab:import ../colab/colab-tts-pack.zip`，随后重跑 `render` 与 `finalize`。

---

## 致谢与开源协议

- 本仓库代码与文档采用 **[MIT License](./LICENSE)** 开源。
- 音频驱动时间轴、字幕分块、响度归一与逐字稿底座衍生自 [yusixian/ai-tutorial-workflow](https://github.com/yusixian/ai-tutorial-workflow)（MIT），在此之上设计并实现了原生 Playwright 4K Retina 步进采集引擎、帧级遥测矢量无损放大舞台 `<RetinaRecordingStage>`、2K/4K 高画质输出管线、Google Colab 零样本声音克隆桥接及 Google 订阅生态 Agent 制片工作流。
- **Remotion 许可说明**：底层渲染引擎 [Remotion](https://www.remotion.dev/) 采用独立许可证——个人（含商业用途）、非营利组织以及总人数不超过 3 人的营利性团队可免费使用；超过 3 人的商业机构需购买 Remotion Company License，详见 [Remotion License FAQ](https://www.remotion.dev/docs/license/faq)。
- 公开发布合成语音视频前，请核对所选语音引擎服务条款、参考音频授权及各视频平台 AI 合成内容声明规范。
