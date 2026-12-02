#!/usr/bin/env python3
"""Voice for a reel: edge-tts per scene -> <out>/voice.wav (48 kHz mono, all scenes in a row)
and <out>/timeline.json (start and length of every scene, used by the renderer for animations and captions).

Usage: tts.py <reel.json> <out_dir>
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

import edge_tts


def duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout.strip()
    return float(out)


def silence(path: Path, secs: float) -> None:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono",
                    "-t", f"{secs:.3f}", str(path)], check=True)


async def speak(text: str, voice: str, rate: str, pitch: str, mp3: Path) -> None:
    for attempt in range(5):
        try:
            await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(str(mp3))
            if mp3.stat().st_size > 1000:
                return
        except Exception as exc:  # network hiccup: try again
            print(f"  tts retry {attempt + 1}: {exc}", file=sys.stderr)
        await asyncio.sleep(3 * (attempt + 1))
    raise SystemExit(f"tts failed: {mp3.name}")


async def main() -> None:
    reel = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    out = Path(sys.argv[2])
    aud = out / "aud"
    aud.mkdir(parents=True, exist_ok=True)
    v = reel.get("voice", {})
    voice, rate, pitch = v.get("name", "hi-IN-MadhurNeural"), v.get("rate", "+10%"), v.get("pitch", "+0Hz")
    lead, gap, tail = float(reel.get("lead", 0.25)), float(reel.get("gap", 0.22)), float(reel.get("tail", 1.4))

    parts = [aud / "lead.wav"]
    silence(parts[0], lead)
    gap_wav = aud / "gap.wav"
    silence(gap_wav, gap)
    timeline, t = [], lead
    scenes = reel["scenes"]
    for i, s in enumerate(scenes):
        mp3, wav = aud / f"{s['id']}.mp3", aud / f"{s['id']}.wav"
        await speak(s["say"], voice, rate, pitch, mp3)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(mp3), "-af",
                        "silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
                        "silenceremove=start_periods=1:start_threshold=-50dB,areverse",
                        "-ar", "48000", "-ac", "1", str(wav)], check=True)
        voice_len = duration(wav)
        last = i == len(scenes) - 1
        pad = tail if last else gap
        parts += [wav, aud / "tail.wav" if last else gap_wav]
        if last:
            silence(aud / "tail.wav", tail)
        # the first scene also owns the lead-in, so scenes cover the whole video
        start = 0.0 if i == 0 else t
        length = (t - start) + voice_len + pad
        timeline.append({"id": s["id"], "start": round(start, 3), "dur": round(length, 3),
                         "voice_at": round(t - start, 3), "voice": round(voice_len, 3)})
        print(f"{s['id']}: voice {voice_len:.2f}s")
        t += voice_len + pad

    lst = aud / "list.txt"
    lst.write_text("".join(f"file '{p.resolve()}'\n" for p in parts), encoding="utf-8")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
                    "-ar", "48000", "-ac", "1", str(out / "voice.wav")], check=True)
    total = duration(out / "voice.wav")
    (out / "timeline.json").write_text(json.dumps({"total": round(total, 3), "scenes": timeline}, indent=1),
                                       encoding="utf-8")
    print(f"== {len(scenes)} scenes, {total:.1f}s")


asyncio.run(main())
