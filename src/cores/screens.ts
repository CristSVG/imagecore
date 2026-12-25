import { drive, type Core } from './types';

export const flipPhone: Core = {
  id: 'flip-phone', name: 'Flip Phone', family: 'Nostalgic',
  about: 'Sent by picture message: a pinhead sensor, few colors, brutal compression.',
  layers: [
    { effect: 'light', params: { exposure: 0.05, contrast: 0.08, highlights: 0.15, blacks: 0.1 } },
    { effect: 'color', params: { temperature: -0.08, tint: -0.1, saturation: -0.16 } },
    { effect: 'bloom', params: { amount: 0.22, threshold: 0.72, radius: 0.025 } },
    { effect: 'vignette', params: { amount: 0.3, size: 0.4, softness: 0.8 } },
    { effect: 'sensorNoise', params: { luma: 0.26, chroma: 0.5, size: 0.004, shadows: 0.6 } },
    { effect: 'sharpen', params: { amount: 0.35, radius: 0.0045 } },
    { effect: 'depth', params: { levels: 28, dither: 0.6, size: 0.0042 } },
    { effect: 'compress', params: { size: 300, damage: 0.5, pixels: 0.3 } },
    { effect: 'stamp', on: false, params: { text: '14/07/05 16:20', style: 2, corner: 1, size: 0.05, color: '#ffffff', glow: 0 } },
  ],
  vibes: [
    { id: 'pixels', label: 'Fewer pixels', drives: [drive('compress', 'size', 800, 128), drive('compress', 'pixels', 0, 1)] },
    { id: 'message', label: 'Resent', drives: [drive('compress', 'damage', 0.05, 1)] },
    { id: 'colors', label: 'Fewer colors', drives: [drive('depth', 'levels', 64, 5)] },
    { id: 'noise', label: 'Noise', drives: [drive('sensorNoise', 'luma', 0, 1), drive('sensorNoise', 'chroma', 0, 1)] },
    { id: 'lens', label: 'Smudged lens', drives: [drive('bloom', 'amount', 0, 0.8), drive('bloom', 'radius', 0.01, 0.07)] },
  ],
};

export const aero: Core = {
  id: 'aero', name: 'Aero', family: 'Nostalgic',
  about: 'Glossy 2000s optimism: aqua skies, lime grass, sunlight and soap bubbles.',
  layers: [
    { effect: 'light', params: { exposure: 0.1, contrast: 0.15, highlights: -0.1, shadows: 0.25 } },
    { effect: 'clarity', params: { amount: 0.35, radius: 0.03 } },
    { effect: 'color', params: { temperature: -0.12, tint: -0.12, saturation: 0.25, vibrance: 0.35 } },
    { effect: 'split', params: { shadowColor: '#0a7fb0', shadowAmount: 0.35, highlightColor: '#e4ffb8', highlightAmount: 0.3 } },
    { effect: 'bloom', params: { amount: 0.2, threshold: 0.7, radius: 0.04, tint: '#e6fbff' } },
    { effect: 'flare', params: { amount: 0.55, x: 0.84, y: 0.1, size: 0.55, ghosts: 0.5, tint: '#fff8e0' } },
    { effect: 'bubbles', params: { amount: 0.75, count: 14, size: 0.09, middle: 0.75, seed: 12 } },
    { effect: 'gloss', params: { amount: 0.22, height: 0.36, curve: 0.5 } },
  ],
  vibes: [
    { id: 'aqua', label: 'Aqua and lime', drives: [drive('split', 'shadowAmount', 0, 0.9), drive('split', 'highlightAmount', 0, 0.8), drive('color', 'saturation', 0, 0.6)] },
    { id: 'bubbles', label: 'Bubbles', drives: [drive('bubbles', 'count', 1, 36), drive('bubbles', 'size', 0.06, 0.14)] },
    { id: 'sun', label: 'Sun', drives: [drive('flare', 'amount', 0, 1), drive('flare', 'size', 0.3, 0.9)] },
    { id: 'gloss', label: 'Gloss', drives: [drive('gloss', 'amount', 0, 0.7)] },
    { id: 'crisp', label: 'Crispness', drives: [drive('clarity', 'amount', -0.2, 0.9)] },
  ],
};

export const liminal: Core = {
  id: 'liminal', name: 'Liminal', family: 'Nostalgic',
  about: 'Humming fluorescent light in a place you are sure you have been before.',
  layers: [
    { effect: 'light', params: { exposure: 0.05, contrast: -0.14, highlights: -0.3, shadows: 0.25, blacks: 0.1 } },
    { effect: 'clarity', params: { amount: -0.25, radius: 0.04 } },
    { effect: 'color', params: { temperature: 0.22, tint: -0.34, saturation: -0.36 } },
    { effect: 'split', params: { shadowColor: '#4a5a28', shadowAmount: 0.45, highlightColor: '#fff1a0', highlightAmount: 0.5 } },
    { effect: 'flash', params: { amount: 0.25, strength: 0.15, radius: 0.8, ambient: 0.5 } },
    { effect: 'haze', params: { amount: 0.2, from: 2, reach: 0.6, drift: 0.2, color: '#c9c48c' } },
    { effect: 'sensorNoise', params: { luma: 0.24, chroma: 0.3, size: 0.0022, shadows: 0.5 } },
    { effect: 'compress', params: { size: 720, damage: 0.3, pixels: 0 } },
  ],
  vibes: [
    { id: 'tubes', label: 'Fluorescent', drives: [drive('color', 'tint', 0, -0.8), drive('split', 'highlightAmount', 0, 1), drive('split', 'shadowAmount', 0, 0.9)] },
    { id: 'flat', label: 'Flat light', drives: [drive('light', 'contrast', 0.2, -0.5), drive('haze', 'amount', 0, 0.5)] },
    { id: 'empty', label: 'Drained', drives: [drive('color', 'saturation', 0, -0.85)] },
    { id: 'dark', label: 'Dark corners', drives: [drive('flash', 'amount', 0, 1), drive('flash', 'radius', 1.2, 0.4)] },
    { id: 'memory', label: 'Bad memory', drives: [drive('compress', 'size', 1400, 260), drive('compress', 'damage', 0.05, 0.75), drive('sensorNoise', 'luma', 0.05, 0.6)] },
  ],
};

export const softGrunge: Core = {
  id: 'soft-grunge', name: 'Soft Grunge', family: 'Nostalgic',
  about: 'Reblogged at 2 a.m.: matte blacks, teal shadows, a magenta wash.',
  layers: [
    { effect: 'light', params: { exposure: -0.12, contrast: 0.22, highlights: -0.25, blacks: 0.42 } },
    { effect: 'color', params: { temperature: -0.1, tint: 0.06, saturation: -0.3 } },
    { effect: 'split', params: { shadowColor: '#14606c', shadowAmount: 0.6, highlightColor: '#e8a8cc', highlightAmount: 0.42 } },
    { effect: 'leak', params: { amount: 0.2, size: 0.5, inner: '#e58bd0', outer: '#8a3aa0', seed: 30 } },
    { effect: 'vignette', params: { amount: 0.35, size: 0.35, softness: 0.8, color: '#0b1418' } },
    { effect: 'dust', params: { dust: 0.12, hairs: 0, scratches: 0.15, dark: 0.1, seed: 5 } },
    { effect: 'grain', params: { amount: 0.38, size: 0.0018, roughness: 0.5, color: 0 } },
  ],
  vibes: [
    { id: 'matte', label: 'Matte', drives: [drive('light', 'blacks', 0, 0.8)] },
    { id: 'teal', label: 'Teal shadows', drives: [drive('split', 'shadowAmount', 0, 1)] },
    { id: 'magenta', label: 'Magenta wash', drives: [drive('split', 'highlightAmount', 0, 1), drive('leak', 'amount', 0, 0.7)] },
    { id: 'gloom', label: 'Gloom', drives: [drive('light', 'exposure', 0.25, -0.9), drive('color', 'saturation', 0, -0.8), drive('vignette', 'amount', 0, 0.85)] },
    { id: 'grain', label: 'Grain', drives: [drive('grain', 'amount', 0, 0.95), drive('dust', 'scratches', 0, 0.6)] },
  ],
};
