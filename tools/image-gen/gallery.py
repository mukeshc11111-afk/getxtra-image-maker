#!/usr/bin/env python3
"""Write README.md (the gallery) of the generated-images branch from images/<product>/<date>/*.json.

Usage: python3 gallery.py <folder of the generated-images checkout> [presets.json]
Newest first; each product shows its latest PER_PRODUCT pictures as thumbnails, 3 in a row,
each with links to the web copy, the full picture and its record (prompt, seed, model).
"""
import glob
import json
import os
import sys
from urllib.parse import quote

PER_PRODUCT = 12
COLS = 3


def main():
    root = sys.argv[1]
    presets_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), "presets.json")
    names = {}
    try:
        with open(presets_path, encoding="utf-8") as f:
            names = {k: v["name"] for k, v in json.load(f)["products"].items()}
    except (OSError, ValueError, KeyError):
        pass
    groups = {}
    for rec_path in glob.glob(os.path.join(root, "images", "*", "*", "*.json")):
        try:
            with open(rec_path, encoding="utf-8") as f:
                rec = json.load(f)
        except (OSError, ValueError):
            continue
        rel_dir = os.path.relpath(os.path.dirname(rec_path), root)
        group = rel_dir.split(os.sep)[1]
        stem = os.path.splitext(os.path.basename(rec_path))[0]
        full = next((os.path.join(rel_dir, stem + e) for e in (".jpg", ".png", ".webp", ".gif")
                     if os.path.exists(os.path.join(root, rel_dir, stem + e))), None)
        if not full:
            continue
        thumb = os.path.join(rel_dir, stem + "-thumb.webp")
        web = os.path.join(rel_dir, stem + "-web.webp")
        groups.setdefault(group, []).append({
            "time": rec.get("time", ""), "full": full,
            "thumb": thumb if os.path.exists(os.path.join(root, thumb)) else full,
            "web": web if os.path.exists(os.path.join(root, web)) else full,
            "rec": os.path.relpath(rec_path, root), "prompt": rec.get("prompt", ""),
            "provider": rec.get("provider", ""), "made": rec.get("made") or rec.get("asked", ""),
        })

    def link(p):
        return quote(p.replace(os.sep, "/"))

    total = sum(len(v) for v in groups.values())
    out = ["# Product Demo Image Generator — gallery", "",
           f"{total} pictures. Newest first, the latest {PER_PRODUCT} of each product. Made by "
           "**Actions → Product Demo Image Generator**. Every picture: **web** = WebP for the site, **full** = "
           "original, **info** = prompt, seed and model (same seed + prompt + model = same picture).", ""]
    order = sorted(groups, key=lambda g: max(i["time"] for i in groups[g]), reverse=True)
    if order:
        out += ["Products: " + " · ".join(f"[{names.get(g, g)}](#{g})" for g in order), ""]
    for g in order:
        items = sorted(groups[g], key=lambda i: i["time"], reverse=True)
        out += [f'<a id="{g}"></a>', f"## {names.get(g, g)} ({len(items)})", ""]
        shown = items[:PER_PRODUCT]
        out.append("| " + " | ".join([" "] * COLS) + " |")
        out.append("|" + "---|" * COLS)
        for r in range(0, len(shown), COLS):
            cells = []
            for it in shown[r:r + COLS]:
                alt = it["prompt"][:80].replace("|", "/").replace("]", ")").replace("[", "(")
                cells.append(f'<img src="{link(it["thumb"])}" width="240" alt="{alt}"><br>'
                             f'[web]({link(it["web"])}) · [full]({link(it["full"])}) · [info]({link(it["rec"])})'
                             f'<br><sub>{it["made"]} · {it["provider"]}</sub>')
            cells += [" "] * (COLS - len(cells))
            out.append("| " + " | ".join(cells) + " |")
        if len(items) > PER_PRODUCT:
            out.append(f"\nOlder: folder [images/{g}](images/{g}).")
        out.append("")
    with open(os.path.join(root, "README.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(out) + "\n")
    print(f"gallery: {total} pictures in {len(groups)} groups")


if __name__ == "__main__":
    main()
