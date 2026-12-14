---
name: tutorial-video-producer
description: ZeroG-Studio 16:9 网页实操教程视频一条龙生产指南（分镜提案 -> 原生 Playwright 4K 无损 PNG 录屏/隐私打码/三态光标遥测 -> Google Flow 片头标准化 -> Edge-TTS 多声线 / Colab & 本地 GPU Qwen3-TTS-1.7B 克隆 -> Remotion 2K/4K 矢量渲染成片）。当用户提出新视频选题、修改分镜、录制网页操作、替换配音或渲染导出成片时激活。
---

# ZeroG-Studio 教程视频一条龙制片 Skill

本技能把 **Google 订阅全家桶（Antigravity + Gemini 网页版 + Google Flow 网页版 + Colab 算力）** 与 **本地 4K Retina 无损录屏 + Remotion 矢量后期** 串联为标准化制片流水线。

---

## Step 1（对应铁律第 1~3 步）：用户出题 $\rightarrow$ 强制调用 Gemini 网页版深度调研 $\rightarrow$ 产出分镜等用户拍板（严禁跳步！）

1. **【硬性必走】调用用户的 Gemini 网页版（`https://gemini.google.com`）执行调研与策划**：
   - 收到用户选题后的第一步，必须立即调用 `invoke_subagent`（`TypeName: "browser"`）打开 `https://gemini.google.com`。
   - **严禁偷懒跳过**：即便本地存在目标项目的源代码或文档，也绝不允许跳过 Gemini 网页版自行闭门编造分镜！
   - **登录态红线核验**：若页面右上角显示“登录 / Sign in”（未登录用户的 Google 订阅账号），必须立即暂停并通知用户在浏览器面板完成登录，待用户确认后通过 `send_message` 在原标签页继续，**严禁在未登录访客态下提问凑数**。
   - 向已登录的 Gemini 网页版发送结构化调研提示词：请 Gemini 联网调研同类高完播实操教程节奏，产出 **3 个不同风格的黄金前 5 秒开场 Hook 与标题备选、分幕实操节奏与口语化台词打磨、以及配套的 Google Flow（Veo）片头英文视频 Prompt**。
2. 汇总 **Gemini 网页版返回的调研结果** 与目标网页真实交互路径，写入 `storyboards/<ep-id>.md`（或运行 `pnpm.cmd --dir video new <ep-id> "<视频标题>"` 初始化），明确列出：
   - 预计时长与母带规格（默认原生 2K `2560×1440` @ 30fps · `-15 LUFS`）
   - 所需登录态（`auth/<site>.json`）与**需要隐私高斯打码的选择器（`blurSelectors`，如右上角个人邮箱、头像、API Key、余额）**
   - 逐场画面类型（`4K Retina 网页录屏` / `Google Flow 片头 B-roll` / `Remotion 动态图文卡片`）、镜头推拉倍数、快捷键提示 `<KeyCombo>` 及逐句口播台词。
4. **停下并向用户展示 `storyboards/<ep-id>.md` 等待拍板**。未经用户敲定不得进入 Step 2。

---

## Step 2：采集视觉素材（4K 无损网页录屏 + Google Flow 网页版）

### 2A. 真实网页 4K 无损录屏 + 隐私打码 + 三态光标遥测（`scripts/record.ts`）

1. **登录态准备**（如需录制已登录后台且 `auth/<site>.json` 尚未保存）：
   ```powershell
   pnpm.cmd --dir video login <site> <https://target-site.com/login>
   ```
2. **编写 `recordings/<clip-id>.json`**：
   - 引擎默认以 `1920×1080` 逻辑视口 + `deviceScaleFactor: 2` 采集 **`3840×2160` PNG 无损帧 $\rightarrow$ CRF 10 母带**。
   - 自动探测目标 DOM 的真实光标形态（`default` 箭头 / `pointer` 点击小手 / `text` 输入框 I 型标）并记录逐键打字帧 `keyFrames`。
   - 录制 AI 对话等流式动态生成页面时，在 `wait` 或 `waitForSelector` 上开启 `"animate": true` 即可按 30fps 连续捕获动态全过程：
   ```json
   {
     "url": "https://app.example.com/dashboard",
     "storageState": "./auth/my-site.json",
     "blurSelectors": [".user-email", ".secret-token", "img.avatar"],
     "hideSelectors": [".cookie-banner", "#intercom-container"],
     "steps": [
       { "action": "wait", "ms": 400 },
       { "action": "click", "selector": "button.create-new", "zoom": 2.0, "zoomHoldMs": 800, "pauseAfter": 500 },
       { "action": "type", "selector": "input[name='title']", "text": "ZeroG 自动化演示", "delay": 45, "keySfx": true, "zoom": 1.65 },
       { "action": "keyboard", "key": "Enter", "pauseAfter": 300 },
       { "action": "waitForSelector", "selector": ".result-ready", "animate": true, "pauseAfter": 800 }
     ]
   }
   ```
3. **执行录制**：
   ```powershell
   pnpm.cmd --dir video record <clip-id>
   ```

### 2B. Google Flow 网页版（Veo）片头与过渡素材标准化（`scripts/broll.ts`）

1. 调用 `browser` 子代理打开 `https://labs.google/fx/tools/flow` 生成 3~5 秒 16:9 概念短片。高出片率英文 Prompt 配方：
   - *科技玻璃拟态片头*：`Cinematic macro shot of translucent frosted glass UI panels floating in a dark obsidian studio, soft sapphire and warm gold rim lighting, shallow depth of field, smooth slow push-in camera movement, 4k, 60fps aesthetic`
   - *数据流/自动化转场*：`Minimalist glowing optical light trails connecting sleek dark geometric nodes on a matte charcoal surface, subtle volumetric haze, Apple keynote motion design style`
2. 下载视频后，必须通过标准化管线导入（自动统一为恒定 30fps、`BT.709`、去杂音轨并写入 `broll-manifest.json`）：
   ```powershell
   pnpm.cmd --dir video broll:import <下载视频路径> <broll-id>
   ```

---

## Step 3：三通道 0 账单配音（单一时间轴事实源）

1. **草稿期本地秒出预览**（默认 `YunxiNeural` 技术男声；可通过环境变量一键切 `ZEROG_VOICE=andrew` 中英双语男声、`ava` 双语女声或 `xiaoxiao` 女声）：
   ```powershell
   pnpm.cmd --dir video tts
   pnpm.cmd --dir video timing <ep-id>
   ```
2. **定稿期高保真零样本克隆（二选一）**：
   - **通道 A（云端免费 Colab T4 GPU）**：
     ```powershell
     pnpm.cmd --dir video colab:export <ep-id>
     # 上传 colab/tts-job.json 与参考干音到 colab/zerog_colab_tts.ipynb（默认 Qwen3-TTS-1.7B + Whisper large-v3-turbo）
     pnpm.cmd --dir video colab:import ../colab/colab-tts-pack.zip
     ```
   - **通道 B（本机 NVIDIA GPU 直跑，按句缓存免上传）**：
     ```powershell
     # 首次使用需安装 CUDA 版 PyTorch 及 python -m pip install -r colab/requirements-local-gpu.txt
     pnpm.cmd --dir video tts:clone --ref ../voice/ref.wav <ep-id>
     ```

---

## Step 4：Remotion 场景编排与三档渲染交付

1. **场景组件最佳实践（`video/src/scenes/<ep-id>/`）**：
   - 真实录屏场景设 `fullscreen: true`，使用 `<RetinaRecordingStage id="<clip-id>" fullBleed fitToScene>`（自动接入 4K 原画、三态矢量光标、双圈波纹、鼠标微动与机械键盘打字音效、2x 无损放大）。
   - 快捷键操作处叠加 `<KeyCombo keys={['Ctrl', 'Shift', 'P']} label="打开命令面板" from={...} to={...} />`。
   - 重点区域配合 `cueTextFrame(lines[i], '关键词')` 叠加 `<Spotlight>` 聚光灯与毛玻璃 `<Callout>` 标注。
2. **分档渲染与质检门禁**：
   ```powershell
   pnpm.cmd --dir video typecheck
   pnpm.cmd --dir video test
   # 快速审片用 --draft（提速 3~4 倍）；正式交付默认直出 2K (2560×1440 · CRF 14)，或用 render:4k 出 4K
   pnpm.cmd --dir video render <ep-id> --concurrency 4
   pnpm.cmd --dir video finalize <ep-id>
   pnpm.cmd --dir video delivery-check <ep-id>
   pnpm.cmd --dir video covers
   pnpm.cmd --dir video transcript
   pnpm.cmd --dir video publish-kit
   ```
