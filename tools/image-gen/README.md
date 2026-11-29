# Image maker (Pollinations.ai + Hugging Face)

Ek prompt likho, ek image ban jaati hai. Phone se GitHub par hi chalta hai.

- Script: `tools/image-gen/gen.py` (sirf Python, koi package install nahi).
- Workflow: `.github/workflows/image-gen.yml` (GitHub → **Actions** → **Image maker**).
- Images save hoti hain branch **`generated-images`** me: `images/<date>/<name>.<ext>` + `prompts.tsv`
  (kaunsa prompt, kis provider se). Saath me run ke **Artifacts** me download bhi milti hai (30 din).

## Providers

| Provider | Key | Free? | Kab use kare |
|---|---|---|---|
| **`flux` (default, sabse achhi)** | Kuch nahi chahiye | Haan. FLUX.1-schnell ka Hugging Face Space (ZeroGPU); bina login har IP ko roz ~2 minute GPU milta hai, ek image ~kuch second. Test 28 Nov 2026: 1280×704 (size 32 ke guna me), saaf, logo nahi | Website, home page, posts |
| `pollinations` (default) | Kuch nahi chahiye | Haan, Classic API free hai, bina sign-up (rate limit hai). Test 28 Nov 2026: 1024 maanga, **768×768** mila, neeche-daayein **pollinations.ai watermark**, quality draft jaisi. **Logo apne aap kat jaata hai** (neeche dekho) | Idea / draft, jaldi ka kaam |
| `pollinations` + `POLLINATIONS_KEY` | `sk_...` key, enter.pollinations.ai se | Sign-up par kuch free credit, phir paid | Achhe model (GPT Image, Seedream, Flux 2) chahiye tab |
| `huggingface` | `HF_TOKEN` | **Free account me monthly credit nahi milta** (HF docs, Nov 2026). Credit kharidna ya PRO lena padta hai | Jab HF par credit ho |
| `auto` | — | — | Pehle Hugging Face (agar `HF_TOKEN` hai), fail ho to Pollinations |

Key kabhi bhi code ya chat me mat likho. Sirf repository **secret** me daalo.

## Aapka kaam (ek baar, phone se)

1. **Pollinations bina key**: kuch nahi karna. Seedha step "Image banana" par jao.
2. **Hugging Face token** (sirf agar HF use karna hai):
   1. huggingface.co par free account banao aur login karo.
   2. Settings → Access Tokens → **Create new token** → type **Fine-grained**.
   3. **Make calls to Inference Providers** par tick karo → Create → token copy karo (`hf_...`).
   4. GitHub par `getxtra-image-maker` repo → **Settings** → **Secrets and variables** → **Actions** →
      **New repository secret** → Name `HF_TOKEN`, Secret me token paste → **Add secret**.
3. **Pollinations key** (optional): enter.pollinations.ai/keys par login → **secret key (`sk_`)** banao →
   upar wale tareeke se secret `POLLINATIONS_KEY` naam se daalo.

## Image banana

1. GitHub app ya browser me `getxtra-image-maker` → **Actions** → left list me **Image maker**.
2. **Run workflow** dabao.
3. Bharo:
   - **What to draw**: prompt, English me best. Jaise `flat orange logo of a food delivery scooter, white background`.
   - **Who makes it**: `pollinations` / `huggingface` / `auto`.
   - **Size**: square post, story/reel cover, YouTube thumbnail, website share image, portrait.
   - **File name** (optional), **Seed** (optional, wahi number = wahi picture), **Model** (optional).
4. Hara **Run workflow** dabao. 1-2 minute me run hara ho jayega.
5. Run kholo → summary me **Open** link = image. Ya branch `generated-images` → `images/<aaj ki date>/`.

## Computer / AI se chalana

```bash
python3 tools/image-gen/gen.py "school building at sunrise, photo" -W 1280 -H 720 -o out/school
python3 tools/image-gen/gen.py "red rose" -p huggingface -m black-forest-labs/FLUX.1-schnell
HF_TOKEN=... POLLINATIONS_KEY=... python3 tools/image-gen/gen.py "..." -p auto
```

Output ke end me ek JSON line aati hai: `{"file": ..., "bytes": ..., "type": ..., "provider": ...}`.
Size 256–2048 px. Prompt max 2000 characters.

## pollinations.ai logo (bina key)

Free Pollinations har image ke neeche-daayein kone me chhota `pollinations.ai` logo lagata hai. Image maker ab
image ko ~8% lambi mangwata hai, neeche ki patti (logo wali) kaat deta hai, aur image ko wapas maange gaye shape me
kar deta hai. Test (28 Nov 2026, 1280×720 maanga): 978×550 mili, 16:9, logo nahi.

- Image maange gaye size se thodi chhoti aati hai (free API khud chhoti bhejta hai).
- Logo chahiye to Run workflow me **Keep the pollinations.ai logo** par tick karo (script me `--keep-logo`).
- Isme Pillow lagta hai; workflow khud install karta hai. Computer par: `pip install pillow`.

## Ek run me kai image

- **Pictures per prompt**: 1, 2, 4, 6, 10 ya 20 (ek run me total 20 tak).
- Kai alag prompt: **What to draw** me ` | ` se alag karo, jaise
  `school library, realistic photo | school bus at the gate, realistic photo`.
- Sab image branch `generated-images` me aati hain, aur ek saath ek download (Artifacts → `images-<number>`).
- Run ki summary me har image ka link hota hai.

## cloudflare (Workers AI, free roz ~96-173 image)

- Secrets: **`CLOUDFLARE_ACCOUNT_ID`** (32 akshar wala Account ID) aur **`CLOUDFLARE_API_TOKEN`**.
- Free: roz 10,000 neurons, subah 5:30 (India) reset. Cloudflare docs (Nov 2026) ke hisaab se:
  - default `flux-2-klein-4b`: ~96 square (1024×1024) image roz, size chun sakte ho.
  - Model box me `black-forest-labs/flux-1-schnell`: ~173 roz, lekin hamesha 1024×1024.
- Limit khatam: `today's free 10,000 neurons are used up`. Agle din chalao ya `flux` chuno.

Token banana (phone se, Cloudflare docs ke hisaab se):
1. dash.cloudflare.com/sign-up par free account banao (email verify karo), phir login karo.
2. Menu → **AI** → **Workers AI** page kholo → **Use REST API** dabao.
3. **Create a Workers AI API Token** → bhari hui jaankari dekho → **Create API Token** → **Copy API Token**
   (token sirf ek baar dikhta hai; khud token banao to `Workers AI - Read` aur `Workers AI - Edit` dono chahiye).
   Usi page par **Account ID** bhi copy karo (32 akshar).
4. Repo → Settings → Secrets and variables → Actions → **New repository secret**: `CLOUDFLARE_ACCOUNT_ID` aur
   `CLOUDFLARE_API_TOKEN` (do alag secret).

## gemini (Google Nano Banana, sabse achhi quality)

- Secret: **`GEMINI_API_KEY`** (Google AI Studio → Get API key). Key chat me ya code me kabhi mat daalo.
- Model khud chunta hai (jo key chala sake): gemini-3.1-flash-image → gemini-3.1-flash-lite-image →
  gemini-2.5-flash-image → gemini-3-pro-image. **Model** box me naam likh ke khud bhi chun sakte ho.
- Size ko nazdeeki shape me badalta hai (1:1, 16:9, 9:16, 4:3, 3:4 ...).
- **Paisa:** Nov 2026 ki jaankari ke hisaab se Google ke API me image models ka free quota nahi hai. Billing on
  nahi hai to error aayega: `this key has no free image quota`. Billing on ho to lagbhag $0.03–0.13 per image
  (model ke hisaab se). AI Studio me budget / spend limit zaroor lagao.

## flux ke tips

- FLUX building par apne aap **galat spelling wala naam** likh deta hai ("IRBIAL INDIIA SCHOOL"). "no signboard"
  likhne se bhi nahi rukta. Building wali photo me naam wali jagah crop kar do, ya aisi photo lo jisme building ka
  saamne ka hissa na ho (classroom, library, ground).
- Log aur chehre achhe bante hain (classroom test: bachche haath uthaye, teacher smart board ke paas).
- Space kabhi band / busy ho to `pollinations` chuno, ya `auto` (pehle flux, phir pollinations).
- Script ke liye: `pip install gradio_client`.

## Galti aaye to

- `HTTP 429`: bahut jaldi-jaldi chala diya. 1 minute ruk kar dobara chalao (script khud 2 baar retry karti hai).
- `Hugging Face: no credits left (HTTP 402)`: HF account me credit nahi hai. `pollinations` chuno.
- `token refused (401/403)`: token me Inference Providers permission nahi hai, naya token banao.
- `HF_TOKEN is not set`: secret ka naam bilkul `HF_TOKEN` hona chahiye.

## Dhyan rakhe

- Images product cover, post aur thumbnail me use karne se pehle dekh lo: AI kabhi-kabhi text galat likhta hai.
  Logo / naam wala text baad me alag se lagana behtar hai.
- Pollinations aur Hugging Face ke niyam aur free limit badalte rehte hain; ye page 28 Nov 2026 ki jaankari par hai.
