# ZeroG-Studio

[简体中文](./README.md) · **English**

> **Zero-G (Antigravity-Native) · G-Stack (Powered by Your Google Subscription) · Zero Extra API Bill**
>
> An open-source **4K Retina Web-Recording + Remotion 2K/4K Vector Compositing** studio for automated software tutorial videos.

Most open-source AI video generators immediately ask for expensive per-token API keys (OpenAI, ElevenLabs, commercial video APIs) and produce blurry screen recordings by digitally cropping Playwright's low-bitrate debug screencasts.

**ZeroG-Studio takes a zero-API-bill approach**: it turns the **Google subscription resources you already have (Antigravity + Gemini Web + Google Flow / Veo Web + Google Colab GPU)** into a cohesive video production pipeline, paired with **true 4K Retina (`3840×2160`) Playwright capture and lossless 2x vector cursor/camera zooms in Remotion**. You pitch the topic and approve the storyboard—your agent handles recording, voiceover, editing, and `-15 LUFS` broadcast mastering.

*(Also works seamlessly with Claude Code, Codex, and Cursor.)*

---

## How ZeroG-Studio Achieves a Zero Extra API Bill

| Production Stage | Typical Paid API Stack | ZeroG-Studio Solution |
| :--- | :--- | :--- |
| **Director & Code Editing** | High per-token agent API bills | **Antigravity** orchestrates storyboards, Playwright scripts, browser subagents & Remotion renders |
| **Research & Cover Graphics** | Paid image APIs / manual design | **Gemini Web / Nano Banana** researches live docs and generates diagrams & cover art |
| **Cinematic Hooks & B-Roll** | Dry screen-only intros or paid video APIs | **Google Flow Web (Veo)** generates 3–5s cinematic intro hooks & conceptual transitions |
| **Voiceover & Voice Cloning** | Paid ElevenLabs subscription | **Dual-mode zero cost**: instant local `edge-tts` drafts + **Google Colab Free T4 GPU** running `F5-TTS` zero-shot cloning & `Faster-Whisper` word alignment |
| **Web Screen Capture & Zoom** | Blurry `1x` DPI ~1 Mbps VP8 `recordVideo` | **Native Playwright 4K Retina (`3840×2160`) capture + frame-accurate telemetry**, composited with SVG vector cursors & lossless 2x zooms in Remotion |

---

## Quick Start

### Prerequisites

- **Node.js** `>= 22` and **pnpm** `>= 10`
- **Python** `>= 3.10` (for local `edge-tts` draft voiceovers)
- *No manual global `ffmpeg` / `ffprobe` required* (bundled automatically via `ffmpeg-static` and `ffprobe-static`).

### Install & Render the Built-In 4K-to-2K Demo (`ep3`)

```bash
python -m pip install "edge-tts>=7.2,<8"

cd video
pnpm install
pnpm exec playwright install chromium

# 1. Capture 3840x2160 Retina web recording + frame-accurate cursor/zoom telemetry
pnpm record demo-todomvc

# 2. Synthesize cached voiceover + word timestamps
pnpm tts

# 3. (Optional) Preview interactively in Remotion Studio
pnpm studio

# 4. Render native 2K (2560x1440, CRF 14) -- pass --4k for 3840x2160 or --1080p for 1920x1080
pnpm render ep3 --concurrency 4

# 5. Two-pass EBU R128 loudness normalization (-15 LUFS) -> ../out/ep3.mp4
pnpm finalize ep3

# 6. Verify frame count, resolution, BT.709 color, <1 frame A/V drift, and full decode
pnpm delivery-check ep3
```

---

## Authenticated Web Apps & Colab Voice Cloning

- **Reuse Real Chrome Login State**: Run `pnpm --dir video login my-app https://app.example.com/login` to log in once in a real Chrome window (supports Google OAuth) and save session state to gitignored `auth/my-app.json`. Reference `"storageState": "./auth/my-app.json"` in `recordings/*.json`.
- **Colab Zero-Shot Voice Cloning**: Run `pnpm --dir video colab:export ep3`, upload `colab/tts-job.json` + a 10–15s reference WAV to `colab/zerog_colab_tts.ipynb` on a free Colab T4 GPU, and import the resulting zip via `pnpm --dir video colab:import ../colab/colab-tts-pack.zip`.

---

## License & Credits

- Code and documentation in this repository are licensed under the **[MIT License](./LICENSE)**.
- The audio-driven timeline, caption chunking, loudness finalizer, and transcript foundation are derived from [yusixian/ai-tutorial-workflow](https://github.com/yusixian/ai-tutorial-workflow) (MIT), extended with the native Playwright 4K Retina deterministic capture engine, `<RetinaRecordingStage>` vector telemetry compositor, 2K/4K rendering pipeline, Colab zero-shot voice-cloning bridge, and Google-subscription agentic workflow skills.
- **Remotion License Notice**: [Remotion](https://www.remotion.dev/) uses a separate license (free for individuals, nonprofits, and for-profit companies with up to 3 people; larger commercial entities require a Company License). See the [Remotion License FAQ](https://www.remotion.dev/docs/license/faq).
