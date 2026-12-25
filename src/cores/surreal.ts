import { drive, type Core } from './types';

export const dreamcore: Core = {
  id: 'dreamcore', name: 'Dreamcore', family: 'Surreal',
  about: 'Too soft, too bright and too sweet, like a cartoon you may have imagined.',
  layers: [
    { effect: 'light', params: { exposure: -0.12, contrast: 0.1, highlights: -0.3, shadows: 0.35, blacks: 0.1 } },
    { effect: 'color', params: { temperature: -0.05, tint: 0.14, saturation: 0.45, vibrance: 0.6 } },
    { effect: 'gradientMap', params: { amount: 0.42, dark: '#3b35b8', mid: '#f07ccc', bright: '#fff3a0', middle: 0.55 } },
    { effect: 'softFocus', params: { amount: 0.32, softness: 0.3, radius: 0.016 } },
    { effect: 'haze', params: { amount: 0.34, from: 0, reach: 0.45, drift: 0.9, color: '#8ccaff', seed: 6 } },
    { effect: 'bloom', params: { amount: 0.18, threshold: 0.7, radius: 0.08, tint: '#ffe0f8' } },
    { effect: 'bokeh', params: { amount: 0.9, shape: 2, count: 16, size: 0.04, blur: 0.12, middle: 0.85, color: '#fff6c4', variety: 0.35, seed: 13 } },
    { effect: 'compress', params: { size: 1000, damage: 0.2, pixels: 0 } },
  ],
  vibes: [
    { id: 'sweet', label: 'Sweetness', drives: [drive('gradientMap', 'amount', 0.1, 0.75), drive('color', 'saturation', 0.05, 0.85)] },
    { id: 'stars', label: 'Stars', drives: [drive('bokeh', 'amount', 0.8, 1), drive('bokeh', 'count', 4, 36)] },
    { id: 'sleep', label: 'Half asleep', drives: [drive('softFocus', 'amount', 0, 1), drive('softFocus', 'softness', 0, 0.8)] },
    { id: 'clouds', label: 'Clouds', drives: [drive('haze', 'amount', 0, 0.85), drive('haze', 'reach', 0.25, 0.9)] },
    { id: 'memory', label: 'Bad memory', drives: [drive('compress', 'size', 1600, 300), drive('compress', 'damage', 0, 0.7)] },
  ],
};

export const vaporwave: Core = {
  id: 'vaporwave', name: 'Vaporwave', family: 'Surreal',
  about: 'A shopping mall sunset, looped on a screen nobody turned off.',
  layers: [
    { effect: 'light', params: { exposure: 0.05, contrast: 0.12, highlights: -0.1, shadows: 0.2, blacks: 0.08 } },
    { effect: 'gradientMap', params: { amount: 0.72, dark: '#2a1266', mid: '#f0529c', bright: '#8df5f0', middle: 0.52 } },
    { effect: 'echo', params: { amount: 0.3, x: 0.02, y: 0, scale: 1, split: 1, blur: 0.002 } },
    { effect: 'bloom', params: { amount: 0.3, threshold: 0.62, radius: 0.05, tint: '#ffc4f4' } },
    { effect: 'signal', params: { lines: 540, softness: 0.2, bleed: 0.35, shift: 0.25, ringing: 0.2 } },
    { effect: 'aberration', params: { amount: 0.004 } },
    { effect: 'scanlines', params: { amount: 0.3, lines: 220, comb: 0.0005 } },
    { effect: 'stamp', on: false, params: { text: 'PLAY  1995', style: 1, corner: 3, size: 0.08, margin: 0.06, color: '#ffffff', glow: 0.2 } },
  ],
  vibes: [
    { id: 'sunset', label: 'Sunset', drives: [drive('gradientMap', 'amount', 0.1, 1)] },
    { id: 'balance', label: 'Cyan to pink', drives: [drive('gradientMap', 'middle', 0.28, 0.85)] },
    { id: 'split', label: 'Color split', drives: [drive('echo', 'amount', 0, 0.8), drive('echo', 'x', 0.005, 0.06), drive('aberration', 'amount', 0, 0.011)] },
    { id: 'screen', label: 'Screen', drives: [drive('scanlines', 'amount', 0, 0.8), drive('signal', 'bleed', 0, 0.9)] },
    { id: 'glow', label: 'Glow', drives: [drive('bloom', 'amount', 0, 0.8), drive('bloom', 'radius', 0.02, 0.1)] },
  ],
};

export const arcade: Core = {
  id: 'arcade', name: 'Arcade', family: 'Surreal',
  about: 'Your photo as a level on a pocket game: big pixels, four shades of green.',
  layers: [
    { effect: 'light', params: { exposure: 0.05, contrast: 0.28, shadows: 0.15 } },
    { effect: 'clarity', params: { amount: 0.6, radius: 0.02 } },
    { effect: 'color', params: { saturation: -1 } },
    { effect: 'pixelArt', params: { across: 176, levels: 4, dither: 0.8 } },
    { effect: 'gradientMap', params: { amount: 1, dark: '#14321e', mid: '#5c8a3a', bright: '#dcec9a', middle: 0.5 } },
  ],
  vibes: [
    { id: 'pixels', label: 'Bigger pixels', drives: [drive('pixelArt', 'across', 320, 48)] },
    { id: 'shades', label: 'More shades', drives: [drive('pixelArt', 'levels', 2, 12)] },
    { id: 'dither', label: 'Dither', drives: [drive('pixelArt', 'dither', 0.1, 1)] },
    { id: 'contrast', label: 'Contrast', drives: [drive('light', 'contrast', -0.1, 0.8), drive('clarity', 'amount', 0.2, 1)] },
    { id: 'light', label: 'Backlight', drives: [drive('light', 'exposure', -0.8, 0.9)] },
  ],
};

export const infrared: Core = {
  id: 'infrared', name: 'Infrared', family: 'Surreal',
  about: 'Film that sees light you cannot: crimson leaves, blushing highlights, a pale sky.',
  layers: [
    { effect: 'mixer', params: { redRed: 0.35, redGreen: 1.8, redBlue: -1.15, greenRed: 0.38, greenGreen: 0.36, greenBlue: 0.26, blueRed: 0.05, blueGreen: 0.35, blueBlue: 0.6 } },
    { effect: 'hsl', params: { redSat: 0.3, orangeHue: -0.55, orangeSat: 0.25 } },
    { effect: 'light', params: { exposure: 0.02, contrast: 0.2, highlights: -0.2, shadows: 0.1 } },
    { effect: 'color', params: { temperature: 0, tint: 0.06, saturation: 0.4 } },
    { effect: 'halation', params: { amount: 0.35, threshold: 0.65, radius: 0.025, tint: '#ff6a8a' } },
    { effect: 'bloom', params: { amount: 0.22, threshold: 0.66, radius: 0.04 } },
    { effect: 'vignette', params: { amount: 0.3, size: 0.45, softness: 0.8, color: '#0a1a22' } },
    { effect: 'grain', params: { amount: 0.3, size: 0.0018, roughness: 0.6, color: 0.2 } },
  ],
  vibes: [
    { id: 'heat', label: 'Crimson leaves', drives: [drive('mixer', 'redGreen', 1.6, 2), drive('mixer', 'redBlue', -0.95, -1.35)] },
    { id: 'color', label: 'Color', drives: [drive('color', 'saturation', -0.7, 0.9)] },
    { id: 'pink', label: 'Pink to red', drives: [drive('mixer', 'blueGreen', 0.9, 0), drive('color', 'tint', 0.25, -0.05)] },
    { id: 'glow', label: 'Film glow', drives: [drive('halation', 'amount', 0, 0.95), drive('bloom', 'amount', 0, 0.75)] },
    { id: 'grain', label: 'Grain', drives: [drive('grain', 'amount', 0, 0.9)] },
  ],
};
