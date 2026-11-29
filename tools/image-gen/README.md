# Product Demo Image Generator

GetXtra ke har product ke home page / demo ke liye AI photo. Product chuno, uske taiyaar scene apne aap bante hain;
ya apna prompt likho. Phone se GitHub par hi chalta hai.

- Workflow: **Actions → Product Demo Image Generator → Run workflow** (public repo `getxtra-image-maker`
  me chalao: wahan GitHub minute free hain).
- Code: `tools/image-gen/` — `gen.py` (photo banana), `presets.json` (products, scenes, styles), `gallery.py`
  (gallery page), `summary.py` (run ka result).
- Photos: branch **`generated-images`** → `images/<product>/<date>/`. Us branch ka page (README) hi **gallery**
  hai: har product ki nayi 12 photo, thumbnail ke saath.

## Har photo ke saath kya milta hai

| File | Kis kaam ki |
|---|---|
| `<naam>.jpg` / `.webp` | Original, poori quality |
| `<naam>-web.webp` | Website ke liye halki WebP (lambi side max 1600 px). **Home page par yahi lagao** |
| `<naam>-thumb.webp` | 640 px chhoti photo (card, list, gallery) |
| `<naam>.json` | Record: prompt, poora prompt, product, style, provider + model, **seed**, size, time |

Wahi photo dobara chahiye: uske `.json` se **seed** lo, wahi product / prompt / style / size chuno, Seed box me
number daalo.

## Run workflow ke boxes

| Box | Matlab |
|---|---|
| **Product** | 36 products (School ERP, ChatBox, FoodXtra, MenuXtra, CardXtra, BillXtra … Emitra). Prompt khaali = us product ke 4-6 taiyaar scene |
| **Your own prompt** | Apna prompt (English). Kai prompt: ` \| ` se alag. Product bhi chuna ho to uska context jud jaata hai |
| **Style** | photo, cinematic, studio, illustration, 3d, minimal, none |
| **Who makes it** | `auto` (default): Cloudflare → Gemini → Hugging Face → FLUX Space → Pollinations. Jiska quota khatam, us run me dobara nahi poocha jaata |
| **Size** | 1280×720 home page (default), 1920×1080 hero, 1024×1024 post, 1080×1920 story, 1200×630 share, 768×1024 portrait |
| **Pictures per prompt** | Har scene / prompt ki kitni photo (run me total max 20) |
| **Enhance** | `yes` (default): har photo par finishing pass — thoda colour + contrast, phir halka sharpen. Photo saaf-saaf dikhti hai. `no` = jaisi AI ne banai, waisi hi |
| **File name / Seed / Model** | Optional |

Har prompt me apne aap ye judta hai: product ka context, style, aur quality words (ultra detailed, crisp focus,
rich colours, **no text, no letters, no watermark, no logo**). Screen / laptop / phone wale scene me "screen par
kuch padhne layak nahi" bhi judta hai, kyunki AI galat akshar likhta hai. Uske baad enhance pass photo ko aur
nikharta hai (record `.json` me `"enhanced": true`). Computer se chalate waqt `--no-enhance` se band.

## Providers

| Provider | Key | Free? | Note |
|---|---|---|---|
| **`cloudflare` (sabse achhi)** | `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` | Haan: roz 10,000 neurons (subah 5:30 India reset) | Default FLUX.2-klein-4b: ~96 square ya ~90 photo 1280×720 roz, size bilkul sahi (max 1920). Model `black-forest-labs/flux-1-schnell`: ~173 roz, hamesha 1024×1024. Run summary me "kitne neurons lage" dikhta hai |
| `flux` | Nahi chahiye | Haan (Hugging Face Space, roz kuch minute GPU) | 1280×704 jaisa (32 ke guna), building par galat naam likh deta hai |
| `gemini` | `GEMINI_API_KEY` | **Nahi** (API me image ka free quota 0; billing chahiye) | Billing on ho to ~₹3-11 / photo |
| `pollinations` | Nahi chahiye | Haan (1 photo / 45 s per IP) | Draft quality; logo apne aap kat jaata hai |
| `huggingface` | `HF_TOKEN` | Free account me credit nahi | — |

Keys sirf repo ke **secret** me (Settings → Secrets and variables → Actions). Chat / code me kabhi nahi.

## Cloudflare token (phone se, Cloudflare docs ke hisaab se)

1. dash.cloudflare.com/sign-up par free account banao (email verify karo), phir login karo.
2. Menu → **AI** → **Workers AI** page kholo → **Use REST API** dabao.
3. **Create a Workers AI API Token** → bhari hui jaankari dekho → **Create API Token** → **Copy API Token**
   (token sirf ek baar dikhta hai; khud token banao to `Workers AI - Read` aur `Workers AI - Edit` dono chahiye).
   Usi page par **Account ID** bhi copy karo (32 akshar).
4. Repo → Settings → Secrets and variables → Actions → **New repository secret**: `CLOUDFLARE_ACCOUNT_ID` aur
   `CLOUDFLARE_API_TOKEN` (do alag secret).

## Computer / AI se chalana

```bash
pip install pillow gradio_client          # web copies + flux
python3 tools/image-gen/gen.py --list     # products aur styles
python3 tools/image-gen/gen.py --product school-erp --web -o out/school-erp
python3 tools/image-gen/gen.py "school bus at the gate" --product school-erp --style cinematic -n 3 --web
python3 tools/image-gen/gen.py "red rose on a table" --raw -p flux -W 1024 -H 1024
```

Har photo ki ek JSON line stdout par aati hai (wahi record jo `.json` me hai). `--raw` = prompt waisa hi bhejo.

## Naya product / scene jodna

`presets.json` → `products` me ek entry: `name`, `context` (kaun / kahan), `scenes` (har scene = ek photo; koi
likha hua text mat maango). Workflow ke **Product** list me slug bhi jodo (`.github/workflows/image-gen.yml`).

## Galti aaye to

- `today's free 10,000 neurons are used up`: Cloudflare ka aaj ka quota khatam; `auto` khud agle provider par jaata hai.
- `HTTP 429` / `FREE_LIMIT` (Pollinations): script khud ruk kar dobara try karti hai.
- `this key has no free image quota` (Gemini): billing chahiye.
- `token refused (401/403)`: token galat ya permission kam.
- Kuch photo nahi bani to run ke log me `not made:` ke neeche wajah likhi hoti hai; baaki photo phir bhi save hoti hain.

## Dhyan rakhe

- AI kabhi-kabhi kone me ya board par bekaar text likh deta hai (jaise "7:30 AM"). Lagane se pehle dekh lo; zaroorat ho
  to crop karo ya wahi prompt naye seed se dobara chalao.
- Model licence: Cloudflare model page FLUX.2-klein ke liye BFL ke terms batata hai. Bechne wale cover / logo me lagane
  se pehle model ka licence dekh lo. Website demo photo ke liye theek hai.
- Public repo me photo aur prompt sabko dikhte hain. Prompt me gupt baat mat likho.
- Free limits badalti rehti hain; ye page 29 Nov 2026 ki jaankari par hai.
