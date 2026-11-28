# Airlock product film

100 s, 16:9, 30 fps. Remotion + Three.js (React Three Fiber). The script, timing and visual
language are in [`SCREENPLAY.md`](./SCREENPLAY.md); this folder implements it exactly.

- Compositions: `AirlockFilm` (1920x1080, preview) and `AirlockFilm4K` (3840x2160, same film scaled).
- 3000 frames. Every animation is a pure function of `useCurrentFrame()`; randomness comes from a seeded RNG
  (`src/rng.ts`), so renders are deterministic.
- UI shown in the film is cropped from real stand screenshots in `public/ui/` (never redrawn).
- Voice-over text: `vo.en.txt`. Russian subtitles: `subtitles.ru.srt`.

## Preview

```bash
cd film
npm install
npx remotion studio          # pick "AirlockFilm"
npx remotion still AirlockFilm out/frame-450.png --frame=450
```

## Render

```bash
# 1080p preview (about 15 min on 4 CPU cores with software GL, much faster on a Mac with a GPU)
npx remotion render AirlockFilm out/airlock-film-1080p.mp4 --codec h264 --crf 18 --concurrency 4

# 4K master
npx remotion render AirlockFilm4K out/airlock-film-4k.mp4 --codec h264 --crf 16
```

4K is best rendered on the Mac: Chrome uses the GPU for WebGL there, a Linux box without a GPU
renders through software GL and 4K takes several times longer than 1080p.

## Headless notes

- `remotion.config.ts` uses `angle` (software GL) and falls back to a locally installed Chromium
  (`/opt/pw-browsers/...`) when Remotion's own browser download is not available. Override with `REMOTION_BROWSER=/path/to/chrome`.
- Bloom is done with the `postprocessing` library (`src/components/Post.tsx`), driven manually because
  `@react-three/postprocessing`'s composer does not paint under Remotion's frame-stepped R3F loop in headless Chromium.
- Inter Tight is bundled in `public/fonts/` (variable woff2, from `@fontsource-variable/inter-tight`) instead of being
  fetched from Google Fonts at render time.

## Layout

```
src/style.ts            tokens: colours, easing cubic-bezier(0.16,1,0.3,1), text motion, scene table
src/Film.tsx            sequences, light flares between scenes, grain + vignette
src/scenes/01..07-*.tsx one component per screenplay scene
src/components/         Headline (text in/out motion), GlassPane (screenshots in 3D), RingPlane (the Ring shader),
                        ParticleField, Constellation, HexMembrane, Post (bloom) ...
```
