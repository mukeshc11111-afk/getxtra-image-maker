#!/usr/bin/env python3
"""GetXtra Product Demo Image Generator: text prompts or product presets -> demo images for home pages.

Providers
  pollinations  Pollinations.ai. Without a key it uses the free Classic API (no sign-up, rate-limited).
                With POLLINATIONS_KEY (an sk_ key from enter.pollinations.ai) it uses gen.pollinations.ai
                and falls back to the Classic API when the key is refused or out of balance.
  huggingface   Hugging Face Inference Providers (router.huggingface.co). Needs HF_TOKEN, a fine-grained
                token with the "Make calls to Inference Providers" permission.
  auto          Hugging Face when HF_TOKEN is set and it works, otherwise Pollinations.

Keys are read only from the environment and are never printed.
Finishing pass (Pillow, on by default; --no-enhance turns it off)
  Every picture gets a gentle enhance after it is made: a little more colour and contrast, then a soft
  sharpen (unsharp mask). It makes AI pictures visibly crisper; the picture itself is not changed.
  The record (.json) notes "enhanced": true/false.

Only the Python standard library is used, except for the logo strip and the enhance pass (Pillow).

Pollinations logo (free Classic API only)
  The Classic API puts a small "pollinations.ai" logo in the bottom-right corner. By default the image is asked
  about 8% taller and the bottom strip with the logo is cut off, then the picture is trimmed back to the asked
  shape. This needs Pillow (pip install pillow). --keep-logo turns it off. Images made with a key have no logo.

Examples
  python3 gen.py "orange food delivery logo, flat" -o out/logo.png
  python3 gen.py "school building at sunrise" -p huggingface -W 1024 -H 576
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from io import BytesIO

UA = "GetXtra-image-gen/1.0"
LOGO_EXTRA = 1.08   # ask this much taller when the logo strip will be cut
LOGO_STRIP = 0.065  # part of the height cut from the bottom (the logo is ~20-30 px high near the edge)
LOGO_MIN_PX = 48
TIMEOUT = 180
TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/svg+xml": ".svg",
}
DEFAULT_MODEL = {
    "pollinations": "flux",  # Classic API name; with a key the default is the API's own default
    "huggingface": "black-forest-labs/FLUX.1-schnell",
    "flux": "black-forest-labs/FLUX.1-schnell",  # a Hugging Face Space id
}


class GenError(Exception):
    def __init__(self, msg, status=None):
        super().__init__(msg)
        self.status = status


def http(url, data=None, headers=None, tries=3):
    """GET (or POST when data is given). Returns (content_type, body). Retries 429 / 5xx."""
    headers = dict(headers or {})
    headers.setdefault("User-Agent", UA)
    last = None
    for attempt in range(1, tries + 1):
        req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data else "GET")
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
                return ctype, r.read()
        except urllib.error.HTTPError as e:
            full = e.read()[:4000].decode("utf-8", "replace")
            body = full[:400]
            # Gemini "limit: 0" = no quota at all on this plan: retrying cannot help
            if e.code == 429 and re.search(r"limit:\s*0\b", full):
                raise GenError(f"HTTP 429: limit: 0 (no quota on this plan) {body.strip()}", 429)
            last = GenError(f"HTTP {e.code}: {body.strip() or e.reason}", e.code)
            # Classic API: 402 FREE_LIMIT = "1 image every 45 seconds per IP. Retry after Ns" -> wait, not a balance error
            free_limit = e.code == 402 and "FREE_LIMIT" in body
            if (e.code not in (429, 500, 502, 503, 504) and not free_limit) or attempt == tries:
                raise last
            wait = e.headers.get("Retry-After")
            m = re.search(r"Retry after (\d+)\s*s", body)
            if wait and wait.isdigit():
                wait = int(wait) + (2 if free_limit else 0)
            elif m:
                wait = int(m.group(1)) + 2
            else:
                wait = 47 if free_limit else 5 * attempt
        except (urllib.error.URLError, TimeoutError) as e:
            last = GenError(f"network: {getattr(e, 'reason', e)}")
            if attempt == tries:
                raise last
            wait = 5 * attempt
        print(f"  retry {attempt}/{tries - 1} in {min(wait, 60)} s ({last})", file=sys.stderr)
        time.sleep(min(wait, 60))
    raise last


def check_image(ctype, body):
    if ctype not in TYPES:
        text = body[:300].decode("utf-8", "replace")
        raise GenError(f"not an image ({ctype or 'no type'}): {text}")
    if len(body) < 100:
        raise GenError("image is empty")
    return ctype, body


def enhance_image(ctype, body):
    """Gentle finishing pass (Pillow): a little more colour and contrast, then a soft sharpen.
    Makes AI pictures visibly crisper without changing what they show. Returns (ctype, body)."""
    try:
        from PIL import Image, ImageEnhance, ImageFilter
    except ImportError:
        raise GenError("the enhance pass needs Pillow: pip install pillow (or use --no-enhance)")
    im = Image.open(BytesIO(body))
    im.load()
    im = im.convert("RGB")
    im = ImageEnhance.Color(im).enhance(1.07)        # richer colours
    im = ImageEnhance.Contrast(im).enhance(1.05)     # a little depth
    im = ImageEnhance.Brightness(im).enhance(1.01)   # tiny lift
    im = im.filter(ImageFilter.UnsharpMask(radius=2, percent=65, threshold=2))
    buf = BytesIO()
    if ctype == "image/png":
        im.save(buf, "PNG", optimize=True)
    elif ctype == "image/webp":
        im.save(buf, "WEBP", quality=94, method=6)
    else:
        im.save(buf, "JPEG", quality=95, optimize=True)
        ctype = "image/jpeg"
    return ctype, buf.getvalue()


def cut_logo(ctype, body, width, height):
    """Cut the bottom strip (Pollinations logo) and trim back to width:height. Returns (ctype, body, size)."""
    try:
        from PIL import Image
    except ImportError:
        raise GenError("removing the logo needs Pillow: pip install pillow (or use --keep-logo)")
    im = Image.open(BytesIO(body))
    im.load()
    w, h = im.size
    strip = max(LOGO_MIN_PX, round(h * LOGO_STRIP))
    if h - strip < 64:
        raise GenError(f"image too small to cut the logo ({w}x{h})")
    box_h = h - strip
    want = width / height
    if w / box_h > want:            # too wide: trim both sides
        new_w = round(box_h * want)
        left = (w - new_w) // 2
        box = (left, 0, left + new_w, box_h)
    else:                           # too tall: trim from the top
        new_h = round(w / want)
        top = box_h - new_h
        box = (0, max(0, top), w, box_h)
    out = im.crop(box)
    buf = BytesIO()
    if ctype == "image/png":
        out.save(buf, "PNG", optimize=True)
    elif ctype == "image/webp":
        out.save(buf, "WEBP", quality=92)
    else:
        out.convert("RGB").save(buf, "JPEG", quality=92, optimize=True)
        ctype = "image/jpeg"
    return ctype, buf.getvalue(), out.size


def pollinations(prompt, width, height, seed, model, keep_logo=False):
    key = os.environ.get("POLLINATIONS_KEY", "").strip()
    path = urllib.parse.quote(prompt, safe="")
    if key:
        q = {"width": width, "height": height}
        if seed is not None:
            q["seed"] = seed
        if model and model != "flux":
            q["model"] = model
        url = f"https://gen.pollinations.ai/image/{path}?{urllib.parse.urlencode(q)}"
        try:
            return check_image(*http(url, headers={"Authorization": f"Bearer {key}"})) + ("pollinations (key)",)
        except GenError as e:
            if e.status not in (401, 402, 403):
                raise
            print(f"  key not accepted ({e.status}), using the free Classic API", file=sys.stderr)
    ask_h = height if keep_logo else min(2048, round(height * LOGO_EXTRA))
    q = {"width": width, "height": ask_h, "nologo": "true", "model": model or "flux"}
    if seed is not None:
        q["seed"] = seed
    url = f"https://image.pollinations.ai/prompt/{path}?{urllib.parse.urlencode(q)}"
    ctype, body = check_image(*http(url))
    if keep_logo:
        return ctype, body, "pollinations (free)"
    ctype, body, size = cut_logo(ctype, body, width, height)
    print(f"  logo strip cut, now {size[0]}x{size[1]}", file=sys.stderr)
    return ctype, body, "pollinations (free, logo cut)"


def huggingface(prompt, width, height, seed, model):
    token = os.environ.get("HF_TOKEN", "").strip()
    if not token:
        raise GenError("HF_TOKEN is not set (add it as a repository secret)")
    model = model or DEFAULT_MODEL["huggingface"]
    params = {"width": width, "height": height}
    if seed is not None:
        params["seed"] = seed
    body = json.dumps({"inputs": prompt, "parameters": params}).encode()
    url = f"https://router.huggingface.co/hf-inference/models/{urllib.parse.quote(model, safe='/')}"
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        "Accept": "image/png",
    }
    try:
        return check_image(*http(url, data=body, headers=headers)) + ("huggingface",)
    except GenError as e:
        if e.status == 402:
            raise GenError("Hugging Face: no credits left on this account (HTTP 402)", 402)
        if e.status in (401, 403):
            raise GenError(f"Hugging Face: token refused ({e.status}); it needs the Inference Providers permission", e.status)
        raise


def flux_space(prompt, width, height, seed, model):
    """FLUX.1-schnell on its free Hugging Face Space (ZeroGPU), through gradio_client. No key needed:
    without HF_TOKEN the Space gives a small free GPU time per day per IP (~2 min, a few s per image);
    with HF_TOKEN (any free token) the account's own free quota is used."""
    try:
        from gradio_client import Client
    except ImportError:
        raise GenError("the flux provider needs gradio_client: pip install gradio_client")
    space = model or DEFAULT_MODEL["flux"]
    token = os.environ.get("HF_TOKEN", "").strip() or None
    # FLUX sizes: multiples of 32, at most 2048 (the Space's own limit)
    w, h = (max(256, min(2048, round(v / 32) * 32)) for v in (width, height))
    try:
        client = Client(space, token=token, verbose=False) if token else Client(space, verbose=False)
        result = client.predict(
            prompt=prompt, seed=seed or 0, randomize_seed=seed is None,
            width=w, height=h, num_inference_steps=4, api_name="/infer")
    except Exception as e:  # gradio raises many kinds; keep the message, never the token
        msg = str(e).replace(token, "***") if token else str(e)
        raise GenError(f"Space {space}: {msg[:300]}")
    path = result[0] if isinstance(result, (list, tuple)) else result
    if isinstance(path, dict):
        path = path.get("path") or path.get("url")
    if not path or not os.path.exists(path):
        raise GenError(f"Space {space}: no image file in the answer")
    with open(path, "rb") as f:
        body = f.read()
    ext = os.path.splitext(path)[1].lower()
    ctype = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}.get(ext)
    return check_image(ctype or "", body) + (f"flux ({space})",)


CF_DEFAULT = "@cf/black-forest-labs/flux-2-klein-4b"
# Models that take multipart form data (prompt, width, height); the others take JSON {prompt, steps}
CF_MULTIPART = ("flux-2-",)


def sniff(body):
    if body[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if body[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if body[:4] == b"RIFF" and body[8:12] == b"WEBP":
        return "image/webp"
    return ""


def cloudflare(prompt, width, height, seed, model):
    """Cloudflare Workers AI (free: 10,000 neurons a day, reset 00:00 UTC). Needs CLOUDFLARE_ACCOUNT_ID and
    CLOUDFLARE_API_TOKEN (a token with the Workers AI permission). Default FLUX.2 [klein] 4B (~96 free 1024x1024
    images a day); @cf/black-forest-labs/flux-1-schnell gives ~173 a day but always 1024x1024."""
    import base64
    acct = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
    token = os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()
    if not acct or not token:
        raise GenError("CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN are not set (add them as repository secrets)")
    if not re.fullmatch(r"[0-9a-f]{32}", acct):
        raise GenError("CLOUDFLARE_ACCOUNT_ID must be the 32-character Account ID")
    model = model or CF_DEFAULT
    if not model.startswith("@cf/"):
        model = "@cf/" + model
    if not re.fullmatch(r"@cf/[a-z0-9._/-]+", model):
        raise GenError(f"bad Cloudflare model name: {model}")
    url = f"https://api.cloudflare.com/client/v4/accounts/{acct}/ai/run/{model}"
    headers = {"Authorization": f"Bearer {token}"}
    cap = 1920 if "klein" in model else 2048  # flux-2-klein-4b: 256-1920 (Cloudflare docs)
    w, h = (max(256, min(cap, round(v / 16) * 16)) for v in (width, height))
    if any(p in model for p in CF_MULTIPART):
        boundary = "----gx" + os.urandom(12).hex()
        fields = {"prompt": prompt, "width": str(w), "height": str(h)}
        if seed is not None:
            fields["seed"] = str(seed)
        parts = []
        for k, v in fields.items():
            parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n')
        data = ("".join(parts) + f"--{boundary}--\r\n").encode()
        headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
    else:
        data = json.dumps({"prompt": prompt, "steps": 4}).encode()  # flux-1-schnell: no size, 1024x1024
        headers["Content-Type"] = "application/json"
    try:
        ctype, raw = http(url, data=data, headers=headers)
    except GenError as e:
        msg = str(e).replace(token, "***")
        if e.status in (401, 403):
            raise GenError(f"Cloudflare: token refused ({e.status}); it needs the Workers AI permission", e.status)
        if e.status == 429 or "4006" in msg or "neurons" in msg.lower():
            raise GenError("Cloudflare: today's free 10,000 neurons are used up (resets 05:30 IST)", e.status)
        raise GenError(f"Cloudflare ({model}): {msg[:300]}", e.status)
    if ctype in TYPES:                       # some models answer with the raw image
        return check_image(ctype, raw) + (f"cloudflare ({model.split('/')[-1]})",)
    try:
        res = json.loads(raw)
        b64 = (res.get("result") or {}).get("image") or res.get("image")
    except ValueError:
        b64 = None
    if not b64:
        raise GenError(f"Cloudflare ({model}): no image in the answer: {raw[:200]!r}")
    body = base64.b64decode(b64)
    return check_image(sniff(body), body) + (f"cloudflare ({model.split('/')[-1]})",)


GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta"
# Preferred Gemini image models (Nano Banana family), first one the key can use wins. -m picks one by hand.
GEMINI_PREFER = ["gemini-3.1-flash-image", "gemini-3.1-flash-lite-image", "gemini-2.5-flash-image",
                 "gemini-3-pro-image"]
GEMINI_RATIOS = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "5:4", "4:5", "21:9"]


def gemini_model(key):
    """Pick an image model this key can call (ListModels), in GEMINI_PREFER order."""
    names, page = [], ""
    for _ in range(5):
        url = f"{GEMINI_BASE}/models?pageSize=200" + (f"&pageToken={page}" if page else "")
        _, body = http(url, headers={"x-goog-api-key": key})
        data = json.loads(body)
        for m in data.get("models", []):
            if "generateContent" in m.get("supportedGenerationMethods", []):
                names.append(m["name"].split("/", 1)[-1])
        page = data.get("nextPageToken", "")
        if not page:
            break
    image = [n for n in names if "image" in n and "gemini" in n]
    for want in GEMINI_PREFER:
        for n in image:
            if n == want or n.startswith(want + "-"):
                return n
    if image:
        return sorted(image)[0]
    raise GenError("Gemini: this key sees no image model (ListModels)")


def gemini(prompt, width, height, seed, model):
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        raise GenError("GEMINI_API_KEY is not set (add it as a repository secret)")
    try:
        model = model or gemini_model(key)
        want = width / height
        ratio = min(GEMINI_RATIOS, key=lambda r: abs(int(r.split(":")[0]) / int(r.split(":")[1]) - want))
        cfg = {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": ratio}}
        if seed is not None:
            cfg["seed"] = seed
        # Nano Banana Pro (gemini-3-pro-image) takes 1K/2K/4K; flash image models are 1K only
        if "pro-image" in model:
            cfg["imageConfig"]["imageSize"] = "2K" if max(width, height) > 1024 else "1K"
        body = json.dumps({"contents": [{"role": "user", "parts": [{"text": prompt}]}],
                           "generationConfig": cfg}).encode()
        url = f"{GEMINI_BASE}/models/{urllib.parse.quote(model, safe='-.')}:generateContent"
        _, raw = http(url, data=body, headers={"x-goog-api-key": key, "Content-Type": "application/json"})
    except GenError as e:
        text = str(e)
        if e.status == 429 and ("limit: 0" in text or "free_tier" in text.lower()):
            raise GenError("Gemini: this key has no free image quota (Google: image models are paid; "
                           "turn on billing in Google AI Studio)", 429)
        if e.status in (400, 401, 403) and ("API key" in text or "PERMISSION" in text):
            raise GenError(f"Gemini: key refused ({e.status})", e.status)
        raise GenError(f"Gemini ({model}): {text.replace(key, '***')[:300]}", e.status)
    data = json.loads(raw)
    for cand in data.get("candidates", []):
        for part in (cand.get("content") or {}).get("parts", []):
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data"):
                import base64
                return check_image(inline.get("mimeType") or inline.get("mime_type") or "",
                                   base64.b64decode(inline["data"])) + (f"gemini ({model}, {ratio})",)
    why = (data.get("promptFeedback") or {}).get("blockReason") or \
        ((data.get("candidates") or [{}])[0].get("finishReason")) or "no image in the answer"
    raise GenError(f"Gemini ({model}): {why}")


PROVIDERS = ["auto", "cloudflare", "flux", "gemini", "pollinations", "huggingface"]
MAX_IMAGES = 20
HERE = os.path.dirname(os.path.abspath(__file__))
WEB_MAX = 1600   # longest side of the web copy
THUMB_W = 640    # width of the thumbnail


def load_presets(path=None):
    with open(path or os.path.join(HERE, "presets.json"), encoding="utf-8") as f:
        return json.load(f)


def build_prompt(text, product, style, presets):
    """User text or a product scene + product context + style + quality words."""
    parts = [text.strip()]
    if product:
        parts.append(product["context"])
    if any(w in text.lower() for w in ("screen", "laptop", "monitor", "tablet", "phone", "board", "computer")):
        parts.append(presets["screen"])
    if style:
        parts.append(presets["styles"][style])
    parts.append(presets["quality"])
    return ", ".join(p for p in parts if p)


def auto_order():
    """Best first: Cloudflare (free quota, sharp), Gemini, Hugging Face (when keys are set), then the free Space and
    Pollinations, so a run still makes pictures when a quota is used up."""
    order = []
    if os.environ.get("CLOUDFLARE_API_TOKEN"):
        order.append("cloudflare")
    if os.environ.get("GEMINI_API_KEY"):
        order.append("gemini")
    if os.environ.get("HF_TOKEN"):
        order.append("huggingface")
    return order + ["flux", "pollinations"]


def make_one(prompt, a, seed, skip):
    """Try the providers in order; returns (ctype, data, used, provider) or raises GenError with every reason.
    `skip` keeps providers that already said "no quota" in this run, so they are not asked again."""
    order = auto_order() if a.provider == "auto" else [a.provider]
    errors = []
    for prov in order:
        if prov in skip:
            continue
        model = a.model if a.provider != "auto" else ""   # --model belongs to the chosen provider
        print(f"  {prov}: {a.width}x{a.height}, seed {seed} ...", file=sys.stderr)
        try:
            if prov == "pollinations":
                r = pollinations(prompt, a.width, a.height, seed, model, a.keep_logo)
            elif prov == "cloudflare":
                r = cloudflare(prompt, a.width, a.height, seed, model)
            elif prov == "gemini":
                r = gemini(prompt, a.width, a.height, seed, model)
            elif prov == "flux":
                r = flux_space(prompt, a.width, a.height, seed, model)
            else:
                r = huggingface(prompt, a.width, a.height, seed, model)
            return r + (prov,)
        except GenError as e:
            errors.append(f"{prov}: {e}")
            print(f"    failed: {e}", file=sys.stderr)
            if a.provider == "auto" and (e.status in (401, 402, 403, 429) or "quota" in str(e) or "used up" in str(e)):
                skip.add(prov)
    raise GenError("; ".join(errors) or "every provider is out of quota in this run")


def web_copies(path, data):
    """A web copy (WebP, longest side <= WEB_MAX) and a thumbnail (WebP, THUMB_W wide). Needs Pillow."""
    try:
        from PIL import Image
    except ImportError:
        return {}
    im = Image.open(BytesIO(data))
    im.load()
    im = im.convert("RGB")
    out = {}
    stem = os.path.splitext(path)[0]
    web = im.copy()
    web.thumbnail((WEB_MAX, WEB_MAX))
    web.save(stem + "-web.webp", "WEBP", quality=82, method=6)
    out["web"] = stem + "-web.webp"
    th = im.copy()
    th.thumbnail((THUMB_W, THUMB_W * 4))
    th.save(stem + "-thumb.webp", "WEBP", quality=78, method=6)
    out["thumb"] = stem + "-thumb.webp"
    out["size"] = f"{im.width}x{im.height}"
    return out


def main():
    ap = argparse.ArgumentParser(description="Product Demo Image Generator: demo images from prompts or presets.")
    ap.add_argument("prompt", nargs="?", default="",
                    help='one prompt, or several separated by " | "; empty with --product = the product\'s scenes')
    ap.add_argument("--product", default="", help="product preset (see --list)")
    ap.add_argument("--style", default="photo", help="style preset (see --list), 'none' = no style words")
    ap.add_argument("--raw", action="store_true", help="send the prompt as it is (no product / style / quality words)")
    ap.add_argument("-p", "--provider", choices=PROVIDERS, default="auto")
    ap.add_argument("-W", "--width", type=int, default=1280)
    ap.add_argument("-H", "--height", type=int, default=720)
    ap.add_argument("-s", "--seed", type=int, default=None, help="same seed + prompt = same picture")
    ap.add_argument("-n", "--count", type=int, default=1, help=f"pictures per prompt (at most {MAX_IMAGES} a run)")
    ap.add_argument("-m", "--model", default="", help="model name (empty = the provider's default)")
    ap.add_argument("-o", "--out", default="image", help="output path without extension")
    ap.add_argument("--web", action="store_true", help="also write <name>-web.webp and <name>-thumb.webp (Pillow)")
    ap.add_argument("--no-enhance", action="store_true",
                    help="skip the finishing pass (colour + contrast + sharpen, Pillow)")
    ap.add_argument("--keep-logo", action="store_true", help="keep the Pollinations logo strip (free API)")
    ap.add_argument("--list", action="store_true", help="print the products and styles, then stop")
    a = ap.parse_args()

    presets = load_presets()
    if a.list:
        print("styles:", ", ".join(presets["styles"]))
        for slug, p in presets["products"].items():
            print(f"{slug:26} {p['name']} ({len(p['scenes'])} scenes)")
        return
    product = None
    if a.product and a.product != "none":
        product = presets["products"].get(a.product)
        if not product:
            sys.exit(f"error: unknown product '{a.product}' (see --list)")
    style = None if a.style in ("", "none") else a.style
    if style and style not in presets["styles"]:
        sys.exit(f"error: unknown style '{a.style}' (see --list)")

    texts = [p.strip() for p in a.prompt.split(" | ") if p.strip()]
    if not texts and product:
        texts = list(product["scenes"])
    if not texts:
        sys.exit("error: write a prompt or choose a product")
    if any(len(t) > 1500 for t in texts):
        sys.exit("error: a prompt is longer than 1500 characters")
    for v, name in ((a.width, "width"), (a.height, "height")):
        if not 256 <= v <= 2048:
            sys.exit(f"error: {name} must be 256-2048")
    if not 1 <= a.count <= MAX_IMAGES:
        sys.exit(f"error: count must be 1-{MAX_IMAGES}")
    jobs = [(t, i) for t in texts for i in range(a.count)]
    if len(jobs) > MAX_IMAGES:
        print(f"note: {len(jobs)} pictures asked, making the first {MAX_IMAGES} (one run's limit)", file=sys.stderr)
        jobs = jobs[:MAX_IMAGES]

    base = os.path.splitext(a.out)[0] if os.path.splitext(a.out)[1].lower() in TYPES.values() else a.out
    made, failed, skip = 0, [], set()
    for k, (text, i) in enumerate(jobs, 1):
        final = text if a.raw else build_prompt(text, product, style, presets)
        # every picture gets a seed and keeps it, so a good one can be made again (same seed + prompt + model)
        seed = (a.seed + i) if a.seed is not None else int.from_bytes(os.urandom(4), "big") % 2147483647
        print(f"[{k}/{len(jobs)}] {text[:80]}", file=sys.stderr)
        try:
            ctype, data, used, prov = make_one(final, a, seed, skip)
        except GenError as e:
            failed.append(f"[{k}] {e}")
            continue
        enhanced = False
        if not a.no_enhance:
            try:
                ctype, data = enhance_image(ctype, data)
                enhanced = True
            except GenError as e:
                print(f"  enhance skipped: {e}", file=sys.stderr)
        path = (base if len(jobs) == 1 else f"{base}-{k:02d}") + TYPES[ctype]
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        with open(path, "wb") as f:
            f.write(data)
        extra = web_copies(path, data) if a.web else {}
        record = {
            "file": path, "bytes": len(data), "type": ctype, "provider": used, "prompt": text,
            "final_prompt": final, "product": a.product if product else "", "style": style or "",
            "enhanced": enhanced,
            "seed": seed if prov in ("cloudflare", "flux", "pollinations", "huggingface", "gemini") else None,
            "asked": f"{a.width}x{a.height}", "made": extra.get("size", ""),
            "web": extra.get("web", ""), "thumb": extra.get("thumb", ""),
            "time": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }
        with open(os.path.splitext(path)[0] + ".json", "w", encoding="utf-8") as f:
            json.dump(record, f, ensure_ascii=False, indent=1)
        made += 1
        print(json.dumps(record, ensure_ascii=False), flush=True)
    if failed:
        print("not made:\n" + "\n".join(failed), file=sys.stderr)
    if not made:
        sys.exit("error: no image.")


if __name__ == "__main__":
    main()
