# Reel Maker (GetXtra)

Motion-graphics reels in the style of `Video-62442.mp4`: dark grid background with a teal glow, a mock product
screen with a glowing cursor trail and zooms, word-by-word captions with highlighted words, a step bar on top,
and a male Hindi/Hinglish voice. 1080 x 1920, 30 fps, about 40-50 seconds. No screen recording and no demo server.

## Chalane ka tarika (Hinglish)
1. **Actions → Reel Maker → Run workflow**, box *reel* mein file ka naam likhiye (jaise `chatbox-auto-reply`).
2. 8-10 minute mein reel ban jaati hai. Download: run ke neeche artifact `reel-<naam>`, ya branch
   `generated-reels` → `reels/<naam>/<naam>.mp4`. Saath mein `stills/` (har scene ki 2 photo) aur `sheet*.jpg`.
3. Nayi reel: `reels/` mein ek JSON copy kijiye aur `say` (voice, Devanagari Hinglish) aur `cap` (caption,
   Roman Hinglish; `[shabd]` = hara highlight) badaliye. Naye visuals `stage/scenes-<product>.js` mein bante hain.

## Files
- `reels/<id>.json`: scenes. `visual` = which picture (scenes in a row with the same visual share one picture),
  `tag` = small label above the caption, `step`/`steps`/`section`/`right` = the step bar, `say`, `cap`.
  `voice` = edge-tts voice (default `hi-IN-MadhurNeural`, `+10%`).
- `tts.py`: one voice clip per scene → `voice.wav` + `timeline.json` (start, length, voice length of each scene).
- `stage/`: `engine.js` (background, step bar, captions, cursor trail, scene transitions; every value is a
  function of the time), `scenes-chatbox.js` (ChatBox visuals), `style.css`, `index.html`.
- `render.mjs`: Chromium renders every frame, ffmpeg makes the MP4 and adds the voice (−14 LUFS).
- Fonts: Bricolage Grotesque, Instrument Sans, Hind (SIL OFL, from ChatBox's Relay theme, licences in `fonts/`).

## Notes
- The GetXtra logo is on every frame and the last scene shows WWW.GETXTRA.IN (RULE 6).
- No background music in the file: the store adds Instagram music when it posts (Admin → Marketing).
