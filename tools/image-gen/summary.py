#!/usr/bin/env python3
"""Copy a run's pictures into the gallery folder and print the run summary (Markdown).

Usage: python3 summary.py <result.jsonl> <folder that holds out/> <target dir> <owner/repo> [path in the gallery]
The files are copied to <target dir>; links and records use [path in the gallery] (default: <target dir>).
"""
import json
import os
import shutil
import sys

# Cloudflare Workers AI neurons (pricing page, Nov 2026); free = 10,000 a day
TILE = 512 * 512


def neurons(rec):
    if not rec.get("provider", "").startswith("cloudflare"):
        return 0.0
    w, h = (int(x) for x in (rec.get("made") or rec.get("asked") or "1024x1024").split("x"))
    tiles = w * h / TILE
    if "flux-1-schnell" in rec["provider"]:
        return 4 * 4.80 + 4 * 9.60                                      # always 1024x1024 (4 tiles), 4 steps
    return tiles * 26.05                                               # flux-2-klein-4b, per output tile


def main():
    results, src_root, target, repo = sys.argv[1:5]
    rel = sys.argv[5] if len(sys.argv) > 5 else target
    os.makedirs(target, exist_ok=True)
    recs = []
    with open(results, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line.startswith("{"):
                recs.append(json.loads(line))
    raw = f"https://raw.githubusercontent.com/{repo}/generated-images/"
    blob = f"https://github.com/{repo}/blob/generated-images/"
    print(f"## {len(recs)} picture(s) ready")
    print()
    used = 0.0
    for r in recs:
        stem = os.path.splitext(r["file"])[0]
        for p in [r["file"], stem + ".json", r.get("web"), r.get("thumb")]:
            if p and os.path.exists(os.path.join(src_root, p)):
                shutil.copy2(os.path.join(src_root, p), os.path.join(target, os.path.basename(p)))
        # the record points to the gallery copies
        rec_path = os.path.join(target, os.path.basename(stem) + ".json")
        r2 = dict(r)
        for k in ("file", "web", "thumb"):
            if r2.get(k):
                r2[k] = rel.rstrip("/") + "/" + os.path.basename(r2[k])
        with open(rec_path, "w", encoding="utf-8") as f:
            json.dump(r2, f, ensure_ascii=False, indent=1)
        name = os.path.basename(r["file"])
        thumb = os.path.basename(r.get("thumb") or r["file"])
        web = os.path.basename(r.get("web") or r["file"])
        used += neurons(r)
        print(f'<img src="{raw}{rel}/{thumb}" width="320"><br>')
        print(f"**{name}** · {r.get('made') or r.get('asked')} · {r['provider']} · seed `{r.get('seed')}`  ")
        print(f"[web]({blob}{rel}/{web}) · [full]({blob}{rel}/{name}) · prompt: {r['prompt'][:140]}")
        print()
    if used:
        print(f"Cloudflare: about **{used:,.0f}** of the 10,000 free neurons a day used by this run "
              "(resets 05:30 India time).")


if __name__ == "__main__":
    main()
