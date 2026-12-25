import { drive, type Core } from './types';

export const gossamer: Core = {
  id: 'gossamer', name: 'Gossamer', family: 'Ethereal',
  about: 'Fairy pastels, soft focus, and a glint on every bright point.',
  layers: [
    { effect: 'light', params: { exposure: 0.12, contrast: -0.16, highlights: -0.25, shadows: 0.35, blacks: 0.24 } },
    { effect: 'color', params: { temperature: -0.02, tint: 0.12, saturation: -0.12, vibrance: 0.25 } },
    { effect: 'split', params: { shadowColor: '#5fae9b', shadowAmount: 0.42, highlightColor: '#ffc4dc', highlightAmount: 0.5 } },
    { effect: 'softFocus', params: { amount: 0.3, softness: 0.22, radius: 0.012 } },
    { effect: 'bloom', params: { amount: 0.2, threshold: 0.68, radius: 0.035, tint: '#ffe3f0' } },
    { effect: 'sparkle', params: { amount: 0.6, threshold: 0.62, length: 0.055, rays: 4, tint: '#fff4fb' } },
    { effect: 'grain', params: { amount: 0.07, size: 0.0014, color: 0 } },
  ],
  vibes: [
    { id: 'glint', label: 'Sparkle', drives: [drive('sparkle', 'amount', 0, 1), drive('sparkle', 'length', 0.02, 0.13), drive('sparkle', 'threshold', 0.85, 0.4)] },
    { id: 'pastel', label: 'Pastel', drives: [drive('light', 'blacks', 0.02, 0.5), drive('light', 'contrast', 0.05, -0.4)] },
    { id: 'fairy', label: 'Pink and green', drives: [drive('split', 'shadowAmount', 0, 0.95), drive('split', 'highlightAmount', 0, 1)] },
    { id: 'soft', label: 'Softness', drives: [drive('softFocus', 'amount', 0, 0.8), drive('softFocus', 'softness', 0, 0.6)] },
    { id: 'glow', label: 'Glow', drives: [drive('bloom', 'amount', 0, 0.75), drive('bloom', 'radius', 0.02, 0.08)] },
  ],
};

export const moonlit: Core = {
  id: 'moonlit', name: 'Moonlit', family: 'Ethereal',
  about: 'Day turned to silver-blue night, with light pooling where it is brightest.',
  layers: [
    { effect: 'light', params: { exposure: -0.75, contrast: 0.12, highlights: 0.1, shadows: 0.12, blacks: 0.05 } },
    { effect: 'color', params: { temperature: -0.5, tint: -0.06, saturation: -0.52 } },
    { effect: 'split', params: { shadowColor: '#1b2f66', shadowAmount: 0.5, highlightColor: '#cfe2ff', highlightAmount: 0.3 } },
    { effect: 'bloom', params: { amount: 0.55, threshold: 0.52, radius: 0.045, tint: '#d3e4ff' } },
    { effect: 'sparkle', params: { amount: 0.35, threshold: 0.5, length: 0.05, rays: 6, angle: 30, tint: '#e6f0ff' } },
    { effect: 'haze', params: { amount: 0.16, from: 1, reach: 0.5, drift: 0.6, color: '#5d76a8' } },
    { effect: 'vignette', params: { amount: 0.55, size: 0.3, softness: 0.85, color: '#050a1c' } },
    { effect: 'grain', params: { amount: 0.16, size: 0.0015, color: 0.1 } },
  ],
  vibes: [
    { id: 'night', label: 'Night', drives: [drive('light', 'exposure', 0, -1.7), drive('vignette', 'amount', 0.15, 0.9)] },
    { id: 'silver', label: 'Silver', drives: [drive('color', 'saturation', 0, -1)] },
    { id: 'blue', label: 'Blue', drives: [drive('color', 'temperature', -0.05, -1), drive('split', 'shadowAmount', 0, 1)] },
    { id: 'moon', label: 'Moonglow', drives: [drive('bloom', 'amount', 0, 1), drive('bloom', 'radius', 0.02, 0.1), drive('sparkle', 'amount', 0, 0.9)] },
    { id: 'mist', label: 'Low mist', drives: [drive('haze', 'amount', 0, 0.65), drive('haze', 'reach', 0.3, 0.8)] },
  ],
};

export const opal: Core = {
  id: 'opal', name: 'Opal', family: 'Ethereal',
  about: 'Mother-of-pearl color sliding across the light, seen through a prism.',
  layers: [
    { effect: 'light', params: { exposure: 0.05, contrast: -0.1, highlights: -0.2, shadows: 0.3, blacks: 0.14 } },
    { effect: 'color', params: { saturation: -0.25, tint: 0.04 } },
    { effect: 'iridescence', params: { amount: 0.42, bands: 1.5, flow: 0.55, hue: 0.55, pastel: 0.7, seed: 5 } },
    { effect: 'echo', params: { amount: 0.32, x: 0.05, y: -0.02, scale: 1.08, split: 0.7, blur: 0.004 } },
    { effect: 'aberration', params: { amount: 0.004 } },
    { effect: 'bloom', params: { amount: 0.26, threshold: 0.66, radius: 0.05, tint: '#fbeaff' } },
    { effect: 'leak', params: { amount: 0.22, size: 0.5, inner: '#ffd9f2', outer: '#8fc8ff', seed: 21 } },
    { effect: 'sparkle', params: { amount: 0.25, threshold: 0.7, length: 0.04, rays: 6 } },
  ],
  vibes: [
    { id: 'pearl', label: 'Pearl', drives: [drive('iridescence', 'amount', 0, 0.95), drive('iridescence', 'bands', 0.8, 3.5)] },
    { id: 'shift', label: 'Color shift', drives: [drive('iridescence', 'hue', 0.1, 1)] },
    { id: 'prism', label: 'Prism', drives: [drive('echo', 'amount', 0, 0.85), drive('echo', 'split', 0.2, 1), drive('aberration', 'amount', 0, 0.012)] },
    { id: 'glow', label: 'Glow', drives: [drive('bloom', 'amount', 0, 0.8), drive('sparkle', 'amount', 0, 0.8)] },
    { id: 'leak', label: 'Light leak', drives: [drive('leak', 'amount', 0, 0.8), drive('leak', 'size', 0.25, 0.9)] },
  ],
};

export const mist: Core = {
  id: 'mist', name: 'Mist', family: 'Ethereal',
  about: 'Fog settling in from above until the far things go quiet.',
  layers: [
    { effect: 'light', params: { exposure: 0, contrast: -0.12, highlights: -0.3, shadows: 0.2, blacks: 0.06 } },
    { effect: 'clarity', params: { amount: -0.4, radius: 0.03 } },
    { effect: 'color', params: { temperature: -0.1, tint: -0.02, saturation: -0.38 } },
    { effect: 'haze', params: { amount: 0.6, from: 0, reach: 0.55, drift: 0.7, color: '#e2e8ec', seed: 2 } },
    { effect: 'haze', key: 'veil', params: { amount: 0.34, from: 1, reach: 0.4, drift: 0.8, color: '#d2dad9', seed: 11 } },
    { effect: 'softFocus', params: { amount: 0.12, softness: 0.25, radius: 0.012 } },
    { effect: 'grain', params: { amount: 0.12, size: 0.0015, color: 0 } },
  ],
  vibes: [
    { id: 'fog', label: 'Fog', drives: [drive('haze', 'amount', 0, 1), drive('haze', 'reach', 0.35, 1)] },
    { id: 'ground', label: 'Ground mist', drives: [drive('veil', 'amount', 0, 0.9), drive('veil', 'reach', 0.2, 0.75)] },
    { id: 'drift', label: 'Drift', drives: [drive('haze', 'drift', 0, 1), drive('veil', 'drift', 0.1, 1)] },
    { id: 'hush', label: 'Hush', drives: [drive('color', 'saturation', 0, -0.9), drive('clarity', 'amount', 0, -1)] },
    { id: 'cold', label: 'Cold', drives: [drive('color', 'temperature', 0.2, -0.5)] },
  ],
};

export const reverie: Core = {
  id: 'reverie', name: 'Reverie', family: 'Ethereal',
  about: 'A half-remembered dream: sharp in the middle, doubled and dissolving outside.',
  layers: [
    { effect: 'light', params: { exposure: 0.05, contrast: -0.1, highlights: -0.15, shadows: 0.25, blacks: 0.18 } },
    { effect: 'color', params: { temperature: -0.06, tint: 0.14, saturation: -0.15 } },
    { effect: 'echo', params: { amount: 0.45, x: -0.05, y: 0.015, scale: 1.14, split: 0.15, blur: 0.007 } },
    { effect: 'edgeBlur', params: { amount: 0.9, size: 0.22, radius: 0.016 } },
    { effect: 'split', params: { shadowColor: '#6a55a8', shadowAmount: 0.5, highlightColor: '#ffdccb', highlightAmount: 0.35 } },
    { effect: 'bloom', params: { amount: 0.3, threshold: 0.6, radius: 0.06, tint: '#f3e2ff' } },
    { effect: 'vignette', params: { amount: 0.3, size: 0.45, softness: 0.8, color: '#d9cdf0' } },
    { effect: 'grain', params: { amount: 0.14, size: 0.0017, color: 0.1 } },
  ],
  vibes: [
    { id: 'double', label: 'Double image', drives: [drive('echo', 'amount', 0, 1), drive('echo', 'x', -0.015, -0.12), drive('echo', 'scale', 1.04, 1.35)] },
    { id: 'dissolve', label: 'Dissolve', drives: [drive('edgeBlur', 'radius', 0.003, 0.03), drive('edgeBlur', 'size', 0.5, 0.05)] },
    { id: 'lavender', label: 'Lavender', drives: [drive('split', 'shadowAmount', 0, 1), drive('color', 'tint', 0, 0.35)] },
    { id: 'glow', label: 'Glow', drives: [drive('bloom', 'amount', 0, 0.85), drive('bloom', 'radius', 0.03, 0.12)] },
    { id: 'fade', label: 'Fade', drives: [drive('light', 'blacks', 0, 0.5), drive('vignette', 'amount', 0, 0.75)] },
  ],
};

export const siren: Core = {
  id: 'siren', name: 'Siren', family: 'Ethereal',
  about: 'Seen from under the surface: wavering light, teal depths, a shimmer of scales.',
  layers: [
    { effect: 'light', params: { exposure: -0.05, contrast: -0.05, highlights: -0.2, shadows: 0.2, blacks: 0.08 } },
    { effect: 'color', params: { temperature: -0.3, tint: -0.1, saturation: -0.15 } },
    { effect: 'split', params: { shadowColor: '#0c5c74', shadowAmount: 0.6, highlightColor: '#c4f4ea', highlightAmount: 0.35 } },
    { effect: 'iridescence', params: { amount: 0.24, bands: 1.8, flow: 0.7, hue: 0.35, pastel: 0.6, seed: 8 } },
    { effect: 'softFocus', params: { amount: 0.18, softness: 0.2, radius: 0.012 } },
    { effect: 'caustics', params: { amount: 0.42, size: 0.3, sharpness: 0.22, fade: 0.5, color: '#c8fff2', seed: 4 } },
    { effect: 'haze', params: { amount: 0.35, from: 1, reach: 0.6, drift: 0.4, color: '#1c6f86', seed: 3 } },
    { effect: 'bubbles', params: { amount: 0.45, count: 18, size: 0.028, middle: 0.8, seed: 31 } },
    { effect: 'vignette', params: { amount: 0.42, size: 0.4, softness: 0.85, color: '#04303f' } },
  ],
  vibes: [
    { id: 'ripples', label: 'Ripples', drives: [drive('caustics', 'amount', 0, 1), drive('caustics', 'sharpness', 0, 0.7)] },
    { id: 'depth', label: 'Depth', drives: [drive('haze', 'amount', 0, 0.8), drive('light', 'exposure', 0.25, -0.7), drive('vignette', 'amount', 0.1, 0.85)] },
    { id: 'teal', label: 'Teal', drives: [drive('split', 'shadowAmount', 0.1, 1), drive('color', 'temperature', 0, -0.65)] },
    { id: 'scales', label: 'Scales', drives: [drive('iridescence', 'amount', 0, 0.75), drive('iridescence', 'bands', 1, 4)] },
    { id: 'bubbles', label: 'Bubbles', drives: [drive('bubbles', 'count', 1, 40), drive('bubbles', 'size', 0.02, 0.06)] },
  ],
};
