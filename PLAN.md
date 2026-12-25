# Imagecore: plan

A photo editor built around "cores" (aesthetics). Drop in a photo, pick a core, then change as much or as little as you like. Everything runs in the browser and photos never leave the device.

**Rules**

- No AI: no generation, no ML segmentation or upscaling. Only color math, optics and signal simulation.
- No backend, accounts, analytics or runtime CDN calls. Static files on GitHub Pages.
- Edits are non-destructive. The original is never modified.
- Every core is an editable recipe. Anything a core does, the user can see, change or switch off.

## 1. What makes it different

Most filter apps give you a flat color tint and one strength slider. Imagecore differs in three ways:

1. **It simulates causes, not just looks.** VHS separates brightness from color, then smears the color, because that is what tape did. Disposable camera has a flash that falls off toward the edges. Film glow bleeds red around highlights.
2. **It has three depths of control.**
   - *Core*: pick one, set its intensity.
   - *Vibe*: 4 to 6 sliders written for that core, such as "Tape wear" or "Halo". Each drives several settings at once.
   - *Stack*: the full list of effects, with every parameter, blend mode, order and mask.
3. **It adapts to the photo.** A preset tuned on a bright photo usually ruins a dark one. An optional "Adapt" step measures the histogram and evens out exposure and white balance before the core is applied. This is plain statistics.

## 2. Launch cores

### Ethereal

| Core | Look | Main ingredients |
|---|---|---|
| Halo | Angelic, overexposed, white-gold | Wide highlight bloom, lifted blacks, warm highlights, low contrast |
| Gossamer | Fairy, soft pastel, green-pink | Soft-focus blend, pastel compression, pink/green split tone, sparkle |
| Moonlit | Silver-blue, quiet, nocturnal | Day-for-night grade, cool shadows, glow on bright points, vignette |
| Opal | Pearlescent, prismatic | Brightness-mapped iridescence, prism fringing, light leaks |
| Mist | Foggy, distant, hushed | Gradient haze, desaturated shadows, low local contrast |
| Reverie | Hazy dream, half-remembered | Edge blur, ghosted double exposure, lavender grade, slow glow |

### Nostalgic

| Core | Look | Main ingredients |
|---|---|---|
| Sunfaded 70s | Amber print left in a window | Dye fade per channel, warm cast, soft grain, rounded print border |
| Home Movie | Small-gauge cine film | Heavy grain, gate edge, dust and scratches, red halation |
| Instant | Square instant print | Creamy blacks, cyan shadows, uneven development, frame |
| Camcorder | 80s/90s VHS | Chroma smear, scanlines, tracking noise, head-switch band, date text |
| Disposable | 90s party flash | Flash falloff, green shadows, hard contrast, grain, orange date stamp |
| Digicam | Y2K compact camera | Clipped highlights, cool cast, oversharpening, sensor noise, JPEG blocks |
| Flip Phone | 2000s phone photo | Low resolution, crushed range, chroma noise, heavy compression |
| Aero | Glossy 2000s optimism | Aqua/lime grade, clarity, lens flare, bubbles, gloss sweep |
| Liminal | Empty, uncanny, half-familiar | Fluorescent yellow-green cast, flat light, low-res softness, haze |
| Soft Grunge | 2010s blog | Matte blacks, teal/magenta fade, grain, slight desaturation |

### Added after Release 4

| Core | Family | Look |
|---|---|---|
| Siren | Ethereal | Underwater light, teal depths, shimmer, small bubbles |
| Tintype | Nostalgic | Red-blind black and white on a hand-poured plate |
| Cottage | Cozy | Window sun, sage greens, cream, pollen |
| Golden Hour | Cozy | Low sun into the lens, amber haze |
| Academia | Cozy | Dark wood, lamplight, muted colors |
| Coquette | Cozy | Blush, hearts, pearls, scalloped card |
| Noir | Dark | Hard black and white, light beams, heavy corners |
| Gothic | Dark | Cold stone, fog, every color gone but red |
| Neon Night | Dark | Magenta and cyan, glow, lens streaks |
| Afterparty | Dark | Harsh flash, camera shake, club light leaks |
| Dreamcore | Surreal | Candy colors, clouds, stars, soft focus |
| Vaporwave | Surreal | Pink to cyan gradient, scanlines, color split |
| Arcade | Surreal | Big dithered pixels in four greens |
| Infrared | Surreal | False color: leaves turn crimson |

These brought six new effects: gradient map, channel mixer, light rays, water light, floating lights and pixel art.

Cores use descriptive names rather than camera and film trademarks. A new core is one data file, so more can be added without touching the engine.

## 3. Effects

| Group | Effects |
|---|---|
| Light | Exposure, contrast, highlights/shadows, whites/blacks, haze and dehaze, clarity |
| Color | White balance, vibrance/saturation, RGB and luma curves, HSL by hue band, split tone and color wheels, channel mixer, gradient map, dye fade, LUT import (`.cube`) |
| Glow | Bloom, soft focus, halation, star sparkle, iridescence |
| Lens | Vignette, chromatic aberration, distortion, edge blur, tilt blur, flash falloff, flare |
| Film | Grain (size, roughness, response by brightness), dust, scratches, light leaks, uneven development |
| Analog video | Chroma smear, scanlines, tracking noise, interlacing, ghosting, CRT mask |
| Digital | Downsample, bit depth, dithering, JPEG-style blocks, sensor noise, oversharpen |
| Finish | Frames and borders, date stamp, double exposure with a second photo, paper texture |

Every effect also has opacity, blend mode, a seed where it is random, and a mask. Masks can be linear, radial, brightness range or color range at first, with a brush later. Textures such as dust, leaks and bubbles are generated by shaders, so there are no asset licenses or large downloads.

Crop, rotate, straighten and flip run before the stack.

## 4. Technical design

**Stack:** Vite, TypeScript, Svelte 5, and WebGL2 with our own shaders. The engine is plain TypeScript with no UI imports. WebGL2 is chosen over WebGPU for its wider device support, and over Canvas 2D because this many effects need the GPU to stay live while dragging.

```
src/
  engine/     GL context, render targets, pass runner, tiled export
  effects/    one folder per effect: parameter schema + shader(s)
  cores/      one recipe per core: effect stack + vibe sliders
  document/   edit state, undo/redo, validation, version migration
  storage/    autosave, saved cores, share links
  ui/         canvas, core browser, vibe panel, stack panel, export
```

**Key decisions**

- **Schema-driven.** Each effect declares its parameters (type, range, default, unit). The controls, randomizer, validation and saved format all derive from that, so adding an effect needs no UI work.
- **The edit is JSON.** `{ version, crop, core, vibes, stack[] }`. Undo, autosave, share links and custom cores all use the same object.
- **Linear light, 16-bit float.** Glow and blur are done in linear light so highlights bloom properly and gradients do not band. Falls back to 8-bit where float targets are unavailable.
- **Resolution-independent.** Blur radii, grain size and so on are fractions of the image size, not pixels. Otherwise the export would not match the preview.
- **Preview and export are separate.** Preview renders at screen size and caches unchanged stages. Export renders at full resolution, in overlapping tiles when the photo exceeds GPU limits. Whole-image effects such as wide bloom are computed once at low resolution and shared across tiles so seams do not appear.

**Files:** JPEG, PNG, WebP and AVIF in, plus HEIC where the browser supports it, with a clear message where it does not. JPEG, PNG and WebP out. Exports carry no metadata, so location data is dropped.

**Color space:** sRGB for the first version. Wide-gamut photos are converted.

## 5. Interface

- **Desktop:** photo in the center, cores along the bottom as live thumbnails of the user's own photo, controls on the right.
- **Phone:** photo on top, controls in a bottom sheet, with sliders that leave the photo visible while dragging.
- **Neutral grey workspace.** A tinted interface distorts how people judge color, so personality goes into type, core names and motion, not colored panels.
- **Always at hand:** hold to compare, split view, undo/redo, zoom, reset per control, export.
- **Surprise me:** randomizes within each parameter's tasteful range, with locks for anything the user wants kept.
- Full keyboard control, visible focus, reduced-motion support. Flicker effects are still images only.

## 6. Build order

Each release is live and usable.

### Release 1: a real editor, live on Pages (done)

- Project setup, tests, automatic deployment
- Open by picker, drag or paste; preview; compare; undo; export
- Engine with schema-driven controls
- Live core thumbnails (brought forward from Release 2)
- Four cores that each stress a different part of the engine: **Halo** (glow), **Disposable** (lens, film, text), **Camcorder** (analog signal), **Digicam** (digital artifacts)
- Intensity, vibe sliders, and a stack panel with on/off and all parameters
- Works on desktop and phone

*Done when:* a 12 MP photo opens, edits smoothly and exports matching its preview on the live URL.

### Release 2: the full set (done)

- Remaining 12 cores and their effects
- Adapt, Surprise me
- Crop, rotate, straighten and mirror
- Intensity fades the look only: text and frames stay solid

### Release 3: deep customization (done)

- Reorder, duplicate and add effects; blend modes; masks
- Curves, color wheels, HSL, LUT import
- Save custom cores, export/import as files, share by link (settings only, never the photo)
- Blend two cores; text and frames come from the first and stay solid

### Release 4: finish (done)

- Autosave and reopen, offline install, batch export
- Brush mask, double exposure, more frames
- LUT export for the color-only part of a core

## 7. Testing

- **Unit:** recipe validation, migrations, undo, share-link round trip.
- **Image:** render test charts and fixed photos in headless Chromium and compare with approved results, with tolerance for GPU differences. (Not yet in Release 1, which covers export parity and the main editing steps.)
- **Export parity:** a tiled export must match a single-pass export, and a downscaled export must match the preview.
- **By eye:** each core is reviewed on the same set: dark, bright, portrait across a range of skin tones, landscape, indoor and low quality. Software rendering in CI cannot measure speed, so performance needs checking on real devices.

## 8. Risks

| Risk | Response |
|---|---|
| Cores look like cheap filters | Four done properly before sixteen; review on the full photo set |
| Phones run out of memory on large photos | Tiled export, capped preview size, release textures early, offer a smaller export |
| Full control becomes overwhelming | Stack stays closed until opened; core and vibes are enough alone |
| Old share links break after an update | Versioned recipes with migrations from the first release |

## 9. Deployment

GitHub Actions builds and publishes on each push to `main`, served from `https://cristsvg.github.io/imagecore/`. One manual step, once: in the repository, set **Settings > Pages > Source** to **GitHub Actions**.
