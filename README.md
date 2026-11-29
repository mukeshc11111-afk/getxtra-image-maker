# Product Demo Image Generator (GetXtra)

AI demo photos for the home pages of GetXtra products, made by GitHub Actions:
**Actions → Product Demo Image Generator → Run workflow**. Pick a product (36 presets with ready scenes) or write a
prompt. Every picture gets a finishing pass (colour, contrast, sharpen; the "enhance" box turns it off).
Providers: Cloudflare Workers AI, FLUX.1-schnell Space, Pollinations.ai, Gemini, Hugging Face.

- Gallery: branch [generated-images](../../tree/generated-images)
- Steps (Hinglish): [tools/image-gen/README.md](tools/image-gen/README.md). Keys go only into repository secrets.
