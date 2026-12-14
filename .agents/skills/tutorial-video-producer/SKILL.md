---
name: tutorial-video-producer
description: 16:9 网页实操教程视频一条龙生产指南（分镜提案 -> 原生 Playwright 4K Retina 录屏与坐标遥测 -> Google Flow 片头 -> 本地 Edge-TTS / Colab 声音克隆 -> Remotion 2K/4K 矢量渲染成片）。当用户提出新视频选题、修改分镜、录制网页操作、替换配音或渲染导出成片时激活。
---

# Tutorial Video Producer 工作流技能

本技能将开源社区的 **脚本唯一事实源时间轴（`ai-tutorial-workflow`）**、**声明式带光标自动缩放网页录屏（`testreel`）**、**Google Flow / Gemini 网页版协同** 与 **Colab 零样本声音克隆** 串联成标准化制片流水线。

---

## Step 1：接收选题 $\rightarrow$ 产出分镜方案（必停门禁）

1. 在 `storyboards/<ep-id>.md` 创建分镜方案，采用以下表格模板：

```markdown
# <集号>：<视频标题>
- **目标受众与核心痛点**：...
- **预计时长**：X 分 X 秒（16:9 · 1920×1080 · 30fps）
- **所需登录态**：无 / `auth/<site>.json`

| 场景 ID | 章节 | 画面类型 | 画面动作与镜头焦点（录屏步骤 / Flow 提示词 / 高亮框） | 逐句口播台词 |
| :--- | :--- | :--- | :--- | :--- |
| `epX-hook` | `X-0` 开场 | Flow B-roll + 标题 | Flow 提示词：`...`（3.5s 科技感概念镜头） | 无或开场金句 |
| `epX-step1` | `X-1` 核心操作 | Testreel 真实录屏 | 打开 `https://...` -> 点击 `...` (`zoom: 1.8`) -> 输入 `...` | 1. ...<br>2. ... |
```

2. 向用户展示 `storyboards/<ep-id>.md` 链接并询问确认。**未经用户确认，不得进入 Step 2 全量制作**。

---

## Step 2：采集视觉素材（真实网页录屏 + Flow 网页版）

### 2A. 真实网页 4K Retina 超采样录屏 + 坐标遥测（`scripts/record.ts`）

1. **检查登录态**（如涉及需要登录的 SaaS 后台）：
   - 查看 `auth/<site>.json` 是否存在。
   - 若不存在，运行（或在终端提示用户完成交互登录）：
     ```powershell
     pnpm.cmd --dir video login <site> <https://target-site.com/login>
     ```
     浏览器弹出真实 Chrome 后，用户手动登录并在终端按回车，登录态即保存在 `auth/<site>.json`。

2. **编写声明式录屏配置 `recordings/<clip-id>.json`**：
   - 录屏引擎固定开启 `1920×1080` 逻辑视口 + `deviceScaleFactor: 2`（**原生 `3840×2160` 4K Retina 超采样无损采集**），同时将鼠标点击坐标与镜头缩放目标导出为精确到帧的遥测清单，交给 Remotion 渲染期做**无损矢量鼠标与 2x 放大**：
   ```json
   {
     "url": "https://example.com",
     "storageState": "./auth/my-site.json",
     "steps": [
       { "action": "wait", "ms": 500 },
       { "action": "click", "selector": "button.primary", "zoom": 2.0, "zoomHoldMs": 800, "pauseAfter": 500 },
       { "action": "type", "selector": "input[name='q']", "text": "hello world", "delay": 45, "zoom": 1.65 },
       { "action": "wait", "ms": 800 }
     ]
   }
   ```

3. **执行录制并同步到 Remotion 资产库**：
   ```powershell
   pnpm.cmd --dir video record <clip-id>
   ```
   产物自动转码为恒定 30fps H.264 写入 `video/public/recordings/<clip-id>.mp4`，时长与分辨率自动登记在 `video/src/script/recordings-manifest.json`。

### 2B. 调用 Google Flow 网页版 / Gemini 网页版补充片头与插图

- 当分镜需要电影感片头 Hook、抽象原理解释过渡动画时：
  1. 调用 `invoke_subagent`（`TypeName: "browser"`）访问用户的 Google Flow 网页版（`https://labs.google/fx/tools/flow`）。
  2. 若检测到未登录，暂停并通知用户在浏览器面板登录后用 `send_message` 继续。
  3. 输入分镜中的英文视觉 Prompt 生成 16:9 短片并下载，拷贝至 `video/public/broll/<clip-id>.mp4`。
- 当需要架构示意图或封面底图时，可直接调用 `image-generator` 子代理或通过 `browser` 访问 Gemini 网页版生成后放入 `video/public/images/`。

---

## Step 3：写入脚本与双模配音（单一时间轴事实源）

1. **编写台词数据 `video/src/script/<ep-id>.ts`** 并在 `video/src/script/episodes.ts` 注册：
   - 每句台词必须有全局唯一 `id`（例如 `ep3-login-01`）。
   - 数字、缩写、容易误读的多音字在行内添加 `tts: '...'` 读法覆盖，或在 `video/scripts/spoken-text.ts` 沉淀全局发音字典。
   - 重点词填入 `em: ['关键词']`，字幕渲染时自动高亮强调色。

2. **模式一：本地秒出预览配音（改稿期首选）**：
   ```powershell
   pnpm.cmd --dir video tts
   pnpm.cmd --dir video timing <ep-id>
   ```

3. **模式二：Colab 零样本克隆正式配音（定稿后替换）**：
   - 本地导出待配音文本清单：
     ```powershell
     pnpm.cmd --dir video colab:export <ep-id>
     ```
   - 用户打开 Google Colab（免费 T4 GPU）上传并运行 `colab/zerog_colab_tts.ipynb`，传入 `colab/tts-job.json` 与 10~15 秒参考干音，下载生成的 `colab-tts-pack.zip` 到 `colab/`。
   - 本地一键导入并自动重排全片时间轴：
     ```powershell
     pnpm.cmd --dir video colab:import ../colab/colab-tts-pack.zip
     pnpm.cmd --dir video timing <ep-id>
     ```

---

## Step 4：Remotion 场景编排与成片质检交付

1. **编写场景组件 `video/src/scenes/<ep-id>/`** 并注册到 `video/src/episode/entries.ts`：
   - 真实网页录屏场景推荐设置 `fullscreen: true` 并使用 `<RetinaRecordingStage id="<clip-id>" fullBleed fitToScene>`（消除多余黑边套娃，自动接入 4K 原画、Remotion 矢量鼠标轨迹、点击波纹音效与无损 2x 镜头放大）。
   - Flow 片头或外部视频使用 `<RecordingVideo src="broll/<clip-id>.mp4" loop />`。
   - 配合 `useScene()` 的 `L(i)` / `E(i)` 以及 `cueTextFrame(lines[i], '某个词')`，在口播念到对应术语的精确帧弹出 `<Spotlight box={[x, y, w, h]} />` 聚光灯或 `<Callout text="..." />` 标注框。

2. **执行编译、2K/4K 渲染（默认原生 2K `2560×1440` · CRF 14）、响度标准化与交付检查**：
   ```powershell
   pnpm.cmd --dir video typecheck
   pnpm.cmd --dir video test
   pnpm.cmd --dir video render <ep-id> --concurrency 4
   pnpm.cmd --dir video finalize <ep-id>
   pnpm.cmd --dir video delivery-check
   pnpm.cmd --dir video covers
   pnpm.cmd --dir video transcript --no-stills
   pnpm.cmd --dir video publish-kit
   ```

3. **向用户交付最终产物清单**：
   - 成片：`out/<ep-id>.mp4`（1920×1080, 30fps, BT.709, -15 LUFS 标准响度）
   - 封面：`out/covers/`
   - 逐字稿与 B站/YouTube 章节时间码：`transcript/<ep-id>.md`、`publish/<ep-id>.md`
