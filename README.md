# Imagecore

A photo editor built around "cores": ethereal, nostalgic, cozy, dark and surreal looks made from real optics, film, tape and sensor effects that you can take apart and adjust. No AI, no accounts, no server. Photos never leave your browser.

Live at https://cristsvg.github.io/imagecore/. See [PLAN.md](PLAN.md) for what is coming.

## Develop

Needs Node 22 or newer.

```bash
npm install
npm run dev
```

| Command | Does |
|---|---|
| `npm run check` | Type checks |
| `npm test` | Unit tests |
| `npm run test:browser` | Engine and app tests in Chromium (run `npx playwright install chromium` once) |
| `npm run build` | Builds the site into `dist/` |

## Add a core

Create one file in `src/cores/` listing the effects, their settings, and the sliders that drive them, then add it to `src/cores/index.ts`. Its name can have its own font in `src/main.ts` and `src/ui/CoreStrip.svelte`. `npm test` checks that every setting exists and is in range.

## Add an effect

Describe its settings and shader in `src/effects/` and add it to `src/effects/index.ts`. The controls are generated from the settings. Three rules keep results consistent, and exports identical to the preview:

- Measure sizes as fractions of the picture, never in pixels.
- Mark text as `overlay`, so it stays solid when the intensity is lowered.
- If the shader reads other pixels, declare how far in `reach`. For wide blurs, build a helper texture in `aux` instead.

## Saved looks and links

Saved looks, LUTs, second photos and the last photo with its edits live in the browser's IndexedDB. A share link holds the whole look, compressed, after the `#`, so it never reaches a server. Everything read from a link or file goes through `readLook` in `src/document/look.ts`. When a setting is renamed or removed, raise the version there and convert old looks, so links people already shared keep working.

## Offline

The build writes a service worker (`src/offline/worker.js`, filled in by `vite.config.ts`) that keeps the whole app, so it works without a connection after the first visit and can be installed from the browser's menu. It only runs in a build, not in `npm run dev`. New files in `public/` that the app needs offline go in the list in `vite.config.ts`.

## Deploy

Every push to `main` is tested and published by GitHub Actions. This needs one setting, once: **Settings > Pages > Source: GitHub Actions**.

## Credits

Sample photo: Chelsea the cat by Stefan van der Walt, CC0, from scikit-image. The start screen's background is the same photo in strips, each in a different core. Fonts come from Fontsource under the SIL Open Font License, except Rock Salt and Special Elite, which are under the Apache License 2.0.
