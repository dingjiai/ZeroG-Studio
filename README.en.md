# ZeroG-Studio

[简体中文](./README.md) · **English**

> **Zero-G (Antigravity-Native) · G-Stack (Powered by Your Google Subscription) · Zero Extra API Bill**
>
> An open-source **4K Retina Lossless Web-Recording + Qwen3-TTS Voice Cloning + Remotion 2K/4K Vector Compositing** studio for automated software tutorial videos.

Most open-source AI video generators demand costly per-token API keys (OpenAI, ElevenLabs, commercial video APIs) and produce blurry screen recordings by digitally cropping Playwright's `1x` DPI ~1 Mbps debug screencasts.

**ZeroG-Studio takes a zero-API-bill engineering approach**: it connects your existing **Google subscription stack (Antigravity + Gemini Web + Google Flow / Veo Web + Google Colab GPU)** with **true 4K Retina (`3840×2160` lossless PNG pipe) Playwright capture, automatic privacy blurring, 3-state vector cursors, and lossless 2x zooms in Remotion**. Pitch a topic, approve the storyboard, and let your agent deliver `-15 LUFS` broadcast-ready 2K/4K MP4s.

*(Works seamlessly with Antigravity, Claude Code, Codex, and Cursor.)*

---

## Key Capabilities

1. **True 4K Lossless Retina Capture + Privacy Shield (`scripts/record.ts`)**
   Captures web apps at `1920×1080` CSS viewport with `deviceScaleFactor: 2` (`3840×2160` lossless PNG frames piped into `CRF 10` H.264 — delivering full 1080p 4:4:4 equivalent chroma sharpness). Built-in `blurSelectors` and `hideSelectors` automatically redact personal emails, avatars, and API keys across navigations, while `animate: true` captures live streaming AI UIs at 30fps.
2. **Real-DOM 3-State Vector Cursors & Procedural Stereo Foley (`Stage.tsx`, `sfx.ts`)**
   Automatically senses target DOM cursor states (`default` arrow, `pointer` hand, `text` I-beam) and keystroke frames, rendering razor-sharp SVG cursors, dual-ring physics click ripples, and 100% procedural 48kHz stereo microswitch clicks, lubricated mechanical keystrokes (`key`), marimba pops, and a low-pass ambient synth bed that stays clear of the vocal frequency band.
3. **Locked Studio Fonts & Tutorial HUD (`theme.ts`, `KeyCombo.tsx`, `Subtitles.tsx`)**
   Loads **Inter + Noto Sans SC + JetBrains Mono** via `@remotion/google-fonts` (with a 2.5s offline fallback guard), frosted-glass subtitles, `<Spotlight>` dimming, `<Callout>` badges, and tactile 3D `<KeyCombo keys={['Ctrl', 'K']} />` shortcut overlays.
4. **Triple-Mode Zero-Bill Voiceover (`Qwen3-TTS-1.7B` + `Faster-Whisper large-v3-turbo`)**
   - **Instant Local Drafts**: Free `edge-tts` (`YunxiNeural`, `XiaoxiaoNeural`, or native bilingual `AndrewMultilingual` / `AvaMultilingual` via `ZEROG_VOICE=andrew`).
   - **Free Cloud GPU Cloning**: `colab/zerog_colab_tts.ipynb` runs **Alibaba Qwen3-TTS-12Hz-1.7B** (Apache 2.0, 3-second zero-shot cloning & top-tier Zh/En code-switching) + **Faster-Whisper large-v3-turbo** on a free Google Colab T4 GPU.
   - **Local NVIDIA GPU Cloning**: Optional one-command `pnpm tts:clone --ref ../voice/ref.wav` with per-line SHA-1 caching.
5. **Google Flow B-Roll Normalizer & GPU Render Tiers (`broll.ts`, `render.ts`)**
   `pnpm broll:import` normalizes Veo clips to constant 30fps BT.709; `render.ts` supports `--draft` (3–4x faster iteration), default `2K` (`2560×1440`, CRF 14), and `--4k` (`3840×2160`, CRF 14) with hardware ANGLE GL acceleration.

---

## Quick Start

```bash
python -m pip install "edge-tts>=7.2,<8"

cd video
pnpm install
pnpm exec playwright install chromium

# 1. Scaffold a new episode (storyboard + recording JSON + script + Remotion scenes)
pnpm new ep1 "Automated Web Tutorial"

# 2. (Optional) Save real Chrome session for authenticated apps
pnpm login my-app https://app.example.com/login

# 3. Record 3840x2160 lossless Retina footage + cursor/keystroke/zoom telemetry
pnpm record ep1-main

# 4. Synthesize draft voiceover (or run Colab / local GPU Qwen3-TTS voice cloning)
pnpm tts

# 5. Fast draft preview or native 2K / 4K master render + -15 LUFS loudness normalization
pnpm render:draft ep1
pnpm render ep1 --concurrency 4
pnpm finalize ep1
pnpm delivery-check ep1
```

---

## License & Credits

- Licensed under the **[MIT License](./LICENSE)**.
- Timeline, caption chunking, loudness finalizer, and transcript foundation derived from [yusixian/ai-tutorial-workflow](https://github.com/yusixian/ai-tutorial-workflow) (MIT), heavily expanded with the 4K lossless Retina Playwright engine, privacy redaction, 3-state vector cursor & `<KeyCombo>` HUD, stereo DSP foley synthesizer, `Qwen3-TTS-1.7B + Whisper large-v3-turbo` cloud/local cloning pipeline, Flow B-roll normalizer, and agentic production skills.
- **Remotion License Notice**: [Remotion](https://www.remotion.dev/) uses its own license (free for individuals, nonprofits, and companies with up to 3 people). See the [Remotion License FAQ](https://www.remotion.dev/docs/license/faq).
