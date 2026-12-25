import { drive, type Core } from './types';

export const cottage: Core = {
  id: 'cottage', name: 'Cottage', family: 'Cozy',
  about: 'Morning sun through a garden window, on linen, bread and wildflowers.',
  layers: [
    { effect: 'light', params: { exposure: 0.08, contrast: -0.06, highlights: -0.3, shadows: 0.22, blacks: 0.24 } },
    { effect: 'color', params: { temperature: 0.2, tint: -0.1, saturation: -0.26, vibrance: 0.12 } },
    { effect: 'hsl', params: { redSat: -0.25, orangeSat: -0.2, yellowHue: 0.2, greenHue: -0.25, greenSat: -0.45, blueSat: -0.6, blueLum: 0.15, purpleSat: -0.5 } },
    { effect: 'split', params: { shadowColor: '#5f7440', shadowAmount: 0.62, highlightColor: '#ffeec2', highlightAmount: 0.62 } },
    { effect: 'softFocus', params: { amount: 0.2, softness: 0.2, radius: 0.01 } },
    { effect: 'rays', params: { amount: 0.55, x: -0.1, y: -0.25, length: 1.3, count: 6, softness: 0.65, color: '#ffe6b4', seed: 5 } },
    { effect: 'bokeh', params: { amount: 0.5, shape: 0, count: 26, size: 0.009, blur: 0.6, middle: 0.35, color: '#fff2cc', variety: 0, seed: 9 } },
    { effect: 'vignette', params: { amount: 0.2, size: 0.5, softness: 0.85, color: '#4a3a20' } },
    { effect: 'grain', params: { amount: 0.14, size: 0.0016, roughness: 0.4, color: 0.05 } },
  ],
  vibes: [
    { id: 'sun', label: 'Window sun', drives: [drive('rays', 'amount', 0, 1), drive('rays', 'length', 0.7, 2.2)] },
    { id: 'garden', label: 'Sage greens', drives: [drive('hsl', 'greenHue', 0, -0.6), drive('hsl', 'greenSat', 0, -0.7), drive('split', 'shadowAmount', 0, 1)] },
    { id: 'cream', label: 'Cream', drives: [drive('split', 'highlightAmount', 0, 1), drive('light', 'blacks', 0.02, 0.5)] },
    { id: 'soft', label: 'Softness', drives: [drive('softFocus', 'amount', 0, 0.65), drive('softFocus', 'softness', 0, 0.55)] },
    { id: 'pollen', label: 'Pollen', drives: [drive('bokeh', 'amount', 0, 1), drive('bokeh', 'size', 0.006, 0.02)] },
  ],
};

export const goldenHour: Core = {
  id: 'golden-hour', name: 'Golden Hour', family: 'Cozy',
  about: 'The last twenty minutes of sun, straight into the lens.',
  layers: [
    { effect: 'light', params: { exposure: 0.02, contrast: 0.06, highlights: -0.3, shadows: 0.25, blacks: 0.08 } },
    { effect: 'color', params: { temperature: 0.28, tint: 0.05, saturation: 0.05, vibrance: 0.15 } },
    { effect: 'split', params: { shadowColor: '#7a3d52', shadowAmount: 0.42, highlightColor: '#ffc07a', highlightAmount: 0.45 } },
    { effect: 'bloom', params: { amount: 0.32, threshold: 0.6, radius: 0.07, tint: '#ffd08a' } },
    { effect: 'rays', params: { amount: 0.36, x: 0.86, y: 0.08, length: 0.8, count: 9, softness: 0.7, color: '#ffb861', seed: 12 } },
    { effect: 'flare', params: { amount: 0.62, x: 0.86, y: 0.08, size: 0.75, ghosts: 0.35, tint: '#ffcf87' } },
    { effect: 'haze', params: { amount: 0.18, from: 2, reach: 0.6, drift: 0.4, color: '#ffc58a' } },
    { effect: 'grain', params: { amount: 0.13, size: 0.0016, color: 0.1 } },
  ],
  vibes: [
    { id: 'gold', label: 'Gold', drives: [drive('color', 'temperature', 0, 0.8), drive('split', 'highlightAmount', 0.1, 1)] },
    { id: 'sun', label: 'Sun', drives: [drive('flare', 'amount', 0, 1), drive('flare', 'size', 0.4, 1.2), drive('rays', 'amount', 0, 0.8)] },
    { id: 'glow', label: 'Glow', drives: [drive('bloom', 'amount', 0, 0.85), drive('bloom', 'radius', 0.03, 0.13)] },
    { id: 'rose', label: 'Rose shadows', drives: [drive('split', 'shadowAmount', 0, 0.85), drive('color', 'tint', 0, 0.2)] },
    { id: 'late', label: 'Later', drives: [drive('light', 'exposure', 0.3, -0.7), drive('light', 'contrast', -0.05, 0.35)] },
  ],
};

export const academia: Core = {
  id: 'academia', name: 'Academia', family: 'Cozy',
  about: 'Old books, dark wood and one brass lamp, long after the library closed.',
  layers: [
    { effect: 'light', params: { exposure: -0.6, contrast: 0.2, highlights: -0.25, shadows: 0.05, blacks: 0.09 } },
    { effect: 'color', params: { temperature: 0.24, tint: -0.03, saturation: -0.34 } },
    { effect: 'hsl', params: { redSat: -0.2, orangeSat: -0.35, yellowSat: -0.25, greenSat: -0.5, blueSat: -0.75, purpleSat: -0.5 } },
    { effect: 'split', params: { shadowColor: '#2c2a1a', shadowAmount: 0.55, highlightColor: '#e8b878', highlightAmount: 0.45 } },
    { effect: 'flash', params: { amount: 0.4, strength: 0.25, radius: 0.75, ambient: 0.4, x: 0.5, y: 0.42, warmth: 0.6 } },
    { effect: 'halation', params: { amount: 0.25, threshold: 0.7, radius: 0.018, tint: '#ff9a4a' } },
    { effect: 'vignette', params: { amount: 0.55, size: 0.35, softness: 0.85, color: '#0f0905' } },
    { effect: 'grain', params: { amount: 0.28, size: 0.0018, roughness: 0.55, color: 0.05 } },
  ],
  vibes: [
    { id: 'lamp', label: 'Lamplight', drives: [drive('flash', 'amount', 0, 0.8), drive('flash', 'warmth', 0.2, 1), drive('halation', 'amount', 0, 0.8)] },
    { id: 'leather', label: 'Brown leather', drives: [drive('split', 'shadowAmount', 0.1, 1), drive('color', 'temperature', 0, 0.55)] },
    { id: 'dust', label: 'Faded ink', drives: [drive('color', 'saturation', 0, -0.8), drive('light', 'blacks', -0.05, 0.35)] },
    { id: 'late', label: 'Late hours', drives: [drive('light', 'exposure', -0.05, -1.4), drive('vignette', 'amount', 0.15, 0.95)] },
    { id: 'grain', label: 'Grain', drives: [drive('grain', 'amount', 0, 0.8)] },
  ],
};

export const coquette: Core = {
  id: 'coquette', name: 'Coquette', family: 'Cozy',
  about: 'Ribbons, blush and pearls, in a photo kept inside a scalloped card.',
  layers: [
    { effect: 'light', params: { exposure: 0.14, contrast: -0.12, highlights: -0.25, shadows: 0.3, blacks: 0.18 } },
    { effect: 'color', params: { temperature: 0.03, tint: 0.16, saturation: -0.2, vibrance: 0.12 } },
    { effect: 'hsl', params: { redHue: -0.35, orangeHue: -0.6, orangeSat: -0.3, orangeLum: 0.15, yellowSat: -0.5, greenSat: -0.55, blueSat: -0.3 } },
    { effect: 'split', params: { shadowColor: '#c0708f', shadowAmount: 0.55, highlightColor: '#ffd0de', highlightAmount: 0.65 } },
    { effect: 'softFocus', params: { amount: 0.28, softness: 0.2, radius: 0.012 } },
    { effect: 'bokeh', params: { amount: 0.75, shape: 1, count: 14, size: 0.045, blur: 0.22, middle: 0.9, color: '#ffb8cf', variety: 0, seed: 21 } },
    { effect: 'sparkle', params: { amount: 0.3, threshold: 0.7, length: 0.04, rays: 4, tint: '#fff2f6' } },
    { effect: 'grain', params: { amount: 0.1, size: 0.0015, color: 0 } },
    { effect: 'frame', params: { style: 4, width: 0.055, bottom: 0, corners: 0, texture: 0.35, color: '#fbe9ee' } },
  ],
  vibes: [
    { id: 'blush', label: 'Blush', drives: [drive('split', 'shadowAmount', 0, 0.95), drive('split', 'highlightAmount', 0, 1), drive('color', 'tint', 0, 0.35)] },
    { id: 'hearts', label: 'Hearts', drives: [drive('bokeh', 'amount', 0.2, 1), drive('bokeh', 'count', 1, 32)] },
    { id: 'soft', label: 'Softness', drives: [drive('softFocus', 'amount', 0, 0.8), drive('softFocus', 'softness', 0, 0.55)] },
    { id: 'milk', label: 'Milkiness', drives: [drive('light', 'blacks', 0, 0.45), drive('light', 'contrast', 0.1, -0.4)] },
    { id: 'pearl', label: 'Pearls', drives: [drive('sparkle', 'amount', 0, 1), drive('sparkle', 'threshold', 0.9, 0.45)] },
  ],
};
