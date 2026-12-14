"""Local NVIDIA GPU Zero-Shot Voice Cloning Worker (Qwen3-TTS + Faster-Whisper large-v3-turbo).

Invoked by `pnpm --dir video tts:clone --ref ../voice/ref.wav`.
Caches generated MP3s + word-level `.words.json` by content hash so editing one line only re-runs that single line!
"""
import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description="Local GPU Qwen3-TTS + Whisper forced-alignment worker")
    parser.add_argument("--job", required=True, help="Path to JSON job file")
    parser.add_argument("--ref", required=True, help="Path to 5-15s clean reference voice WAV/MP3")
    parser.add_argument("--ref-text", default="", help="Optional transcript of reference audio")
    parser.add_argument("--model", default="1.7b", choices=["1.7b", "0.6b"], help="Qwen3-TTS checkpoint size")
    parser.add_argument("--speed", type=float, default=1.05, help="Playback tempo multiplier")
    parser.add_argument("--out-dir", required=True, help="Directory for public/audio/tts")
    parser.add_argument("--ffmpeg", default="ffmpeg", help="FFmpeg binary path")
    parser.add_argument("--ffprobe", default="ffprobe", help="FFprobe binary path")
    parser.add_argument("--result", required=True, help="Output JSON manifest path")
    args = parser.parse_args()

    try:
        import soundfile as sf
        import torch
        from faster_whisper import WhisperModel
        from qwen_tts import Qwen3TTSModel
    except ImportError as exc:
        print(
            f"Missing local GPU TTS packages ({exc}). Install PyTorch CUDA first, then:\n"
            "  python -m pip install -r colab/requirements-local-gpu.txt",
            file=sys.stderr,
        )
        sys.exit(1)

    if not torch.cuda.is_available():
        print("CUDA GPU not detected in PyTorch. Install CUDA-enabled PyTorch or use colab/zerog_colab_tts.ipynb.", file=sys.stderr)
        sys.exit(1)

    with open(args.job, "r", encoding="utf-8") as jf:
        job = json.load(jf)

    ref_path = Path(args.ref)
    if not ref_path.exists():
        print(f"Reference audio not found: {ref_path}", file=sys.stderr)
        sys.exit(1)

    ref_sig = hashlib.sha1(ref_path.read_bytes()).hexdigest()[:10]
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    ckpt = "Qwen/Qwen3-TTS-12Hz-1.7B-Base" if args.model == "1.7b" else "Qwen/Qwen3-TTS-12Hz-0.6B-Base"
    is_zh = job.get("locale", "zh") == "zh"

    # Check which lines actually need synthesis before loading 3GB GPU weights!
    pending = []
    entries = {}
    for item in job["lines"]:
        digest = hashlib.sha1(f"{ckpt}|{item['spoken']}|{ref_sig}|{args.speed}".encode("utf-8")).hexdigest()[:16]
        mp3_path = out_dir / f"qwen-{digest}.mp3"
        meta_path = out_dir / f"qwen-{digest}.meta.json"
        if mp3_path.exists() and meta_path.exists():
            entries[item["id"]] = json.loads(meta_path.read_text(encoding="utf-8"))
        else:
            pending.append((item, digest, mp3_path, meta_path))

    if pending:
        print(f"Synthesizing {len(pending)} uncached lines on {torch.cuda.get_device_name(0)} ({ckpt})...")
        aligner = WhisperModel("large-v3-turbo", device="cuda", compute_type="float16")
        ref_text = args.ref_text.strip()
        if not ref_text:
            segs, _ = aligner.transcribe(str(ref_path), beam_size=5)
            ref_text = "".join(s.text for s in segs).strip()
            print(f"Transcribed reference voice: {ref_text}")

        major_cc, _ = torch.cuda.get_device_capability(0)
        dtype = torch.bfloat16 if major_cc >= 8 else torch.float16
        tts = Qwen3TTSModel.from_pretrained(ckpt, device_map="cuda:0", dtype=dtype)

        for idx, (item, digest, mp3_path, meta_path) in enumerate(pending, 1):
            raw_wav = out_dir / f"tmp-{digest}.wav"
            wavs, sr = tts.generate_voice_clone(
                text=item["spoken"],
                language="Chinese" if is_zh else "English",
                ref_audio=str(ref_path),
                ref_text=ref_text,
            )
            sf.write(str(raw_wav), wavs[0], sr)

            atempo = f",atempo={args.speed}" if abs(args.speed - 1.0) > 0.01 else ""
            subprocess.run(
                [
                    args.ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                    "-i", str(raw_wav),
                    "-af", f"loudnorm=I=-16:TP=-1.5:LRA=11{atempo}",
                    "-ar", "48000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "192k",
                    str(mp3_path),
                ],
                check=True,
            )
            raw_wav.unlink(missing_ok=True)

            dur_str = subprocess.check_output(
                [args.ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3_path)],
                text=True,
            ).strip()
            seconds = round(float(dur_str), 3)

            segments, _ = aligner.transcribe(
                str(mp3_path),
                language="zh" if is_zh else "en",
                word_timestamps=True,
                initial_prompt=item["spoken"],
            )
            words = []
            for seg in segments:
                for w in (seg.words or []):
                    tok = w.word.strip()
                    if tok:
                        words.append({
                            "text": tok,
                            "from": round(max(0.0, float(w.start)), 3),
                            "to": round(min(seconds, max(float(w.start) + 0.02, float(w.end))), 3),
                        })

            entry = {
                "file": f"audio/tts/{mp3_path.name}",
                "seconds": seconds,
                "speech": {
                    "text": "".join(w["text"] for w in words) if words else item["spoken"],
                    "words": words,
                },
            }
            meta_path.write_text(json.dumps(entry, ensure_ascii=False, indent=2), encoding="utf-8")
            entries[item["id"]] = entry
            print(f"  [{idx}/{len(pending)}] {item['id']}: {seconds:.2f}s ({len(words)} tokens)")
    else:
        print(f"All {len(job['lines'])} cloned narration lines hit local cache!")

    ordered = {item["id"]: entries[item["id"]] for item in job["lines"]}
    Path(args.result).write_text(json.dumps(ordered, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
