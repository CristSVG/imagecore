import { drive, type Core } from './types';

export const sunfaded: Core = {
  id: 'sunfaded', name: 'Sunfaded 70s', family: 'Nostalgic',
  about: 'A print that spent forty summers in a window, its dyes slowly giving up.',
  layers: [
    { effect: 'light', params: { contrast: 0.05, highlights: -0.15, shadows: 0.1 } },
    { effect: 'color', params: { temperature: 0.12, saturation: -0.08 } },
    { effect: 'dyeFade', params: { cyan: 0.5, magenta: 0.18, yellow: 0.12, stain: 0.45 } },
    { effect: 'softFocus', params: { amount: 0.08, softness: 0.22, radius: 0.004 } },
    { effect: 'vignette', params: { amount: 0.22, size: 0.45, softness: 0.8, color: '#5a2a10' } },
    { effect: 'dust', params: { dust: 0.18, hairs: 0.1, scratches: 0, dark: 0.3, seed: 7 } },
    { effect: 'grain', params: { amount: 0.24, size: 0.0019, roughness: 0.5, color: 0.1 } },
    { effect: 'stamp', on: false, params: { text: "'76  8 21", color: '#ff8a2b' } },
    { effect: 'frame', params: { width: 0.045, bottom: 0, corners: 0.3, texture: 0.5, color: '#f3ead6' } },
  ],
  vibes: [
    { id: 'years', label: 'Years in the sun', drives: [drive('dyeFade', 'cyan', 0.05, 0.95), drive('dyeFade', 'magenta', 0, 0.45), drive('dyeFade', 'yellow', 0, 0.3)] },
    { id: 'amber', label: 'Amber', drives: [drive('color', 'temperature', -0.15, 0.5), drive('dyeFade', 'stain', 0, 1)] },
    { id: 'soft', label: 'Soft print', drives: [drive('softFocus', 'softness', 0, 0.8), drive('softFocus', 'radius', 0.002, 0.009)] },
    { id: 'grain', label: 'Grain', drives: [drive('grain', 'amount', 0, 0.85)] },
    { id: 'worn', label: 'Dust', drives: [drive('dust', 'dust', 0, 0.8), drive('dust', 'hairs', 0, 0.6)] },
  ],
};

export const homeMovie: Core = {
  id: 'home-movie', name: 'Home Movie', family: 'Nostalgic',
  about: 'One frame of small cine film: heavy grain, dust in the gate, red-edged light.',
  layers: [
    { effect: 'light', params: { exposure: 0.05, contrast: 0.22, highlights: -0.1, blacks: 0.09 } },
    { effect: 'color', params: { temperature: 0.1, saturation: 0.02 } },
    { effect: 'split', params: { shadowColor: '#274a3e', shadowAmount: 0.3, highlightColor: '#ffcf80', highlightAmount: 0.26 } },
    { effect: 'softFocus', params: { amount: 0.1, softness: 0.4, radius: 0.0035 } },
    { effect: 'halation', params: { amount: 0.55, threshold: 0.7, radius: 0.02, tint: '#ff4a1c' } },
    { effect: 'vignette', params: { amount: 0.6, size: 0.35, softness: 0.75 } },
    { effect: 'leak', params: { amount: 0.3, size: 0.35, seed: 14 } },
    { effect: 'dust', params: { dust: 0.26, hairs: 0.25, scratches: 0.35, dark: 0.35, seed: 6 } },
    { effect: 'grain', params: { amount: 0.45, size: 0.003, roughness: 0.7, color: 0.35 } },
    { effect: 'frame', params: { width: 0.03, bottom: 0, corners: 0.35, roughness: 0.45, texture: 0.1, color: '#0b0908' } },
  ],
  vibes: [
    { id: 'reel', label: 'Worn reel', drives: [drive('dust', 'dust', 0, 1), drive('dust', 'hairs', 0, 0.9), drive('dust', 'scratches', 0, 1)] },
    { id: 'grain', label: 'Grain', drives: [drive('grain', 'amount', 0.05, 1), drive('grain', 'size', 0.0016, 0.005)] },
    { id: 'red', label: 'Red glow', drives: [drive('halation', 'amount', 0, 1), drive('halation', 'radius', 0.008, 0.045)] },
    { id: 'bulb', label: 'Projector bulb', drives: [drive('color', 'temperature', -0.05, 0.6), drive('vignette', 'amount', 0.1, 0.95)] },
    { id: 'leak', label: 'Light leak', drives: [drive('leak', 'amount', 0, 0.95), drive('leak', 'size', 0.15, 0.75)] },
  ],
};

export const instant: Core = {
  id: 'instant', name: 'Instant', family: 'Nostalgic',
  about: 'Shaken out of the camera: creamy blacks, cyan shadows, chemistry not quite even.',
  layers: [
    { effect: 'light', params: { exposure: 0.08, contrast: 0.06, highlights: -0.25, shadows: 0.1, blacks: 0.22 } },
    { effect: 'color', params: { temperature: 0.05, tint: -0.04, saturation: -0.14 } },
    { effect: 'split', params: { shadowColor: '#1f6d7c', shadowAmount: 0.55, highlightColor: '#ffe6b8', highlightAmount: 0.45 } },
    { effect: 'softFocus', params: { amount: 0.12, softness: 0.3, radius: 0.0045 } },
    { effect: 'develop', params: { amount: 0.4, size: 0.6, edges: 0.35, color: '#cfdcc6', seed: 9 } },
    { effect: 'vignette', params: { amount: 0.28, size: 0.5, softness: 0.7, color: '#12262b' } },
    { effect: 'grain', params: { amount: 0.13, size: 0.002, roughness: 0.4, color: 0.1 } },
    { effect: 'frame', params: { width: 0.065, bottom: 0.17, corners: 0.03, texture: 0.35, color: '#f7f5ef' } },
  ],
  vibes: [
    { id: 'cream', label: 'Creamy blacks', drives: [drive('light', 'blacks', 0, 0.55), drive('light', 'contrast', 0.3, -0.2)] },
    { id: 'cyan', label: 'Cyan shadows', drives: [drive('split', 'shadowAmount', 0, 1)] },
    { id: 'chem', label: 'Uneven chemistry', drives: [drive('develop', 'amount', 0, 1), drive('develop', 'edges', 0, 1)] },
    { id: 'warm', label: 'Warm light', drives: [drive('split', 'highlightAmount', 0, 1), drive('color', 'temperature', -0.15, 0.35)] },
    { id: 'soft', label: 'Soft lens', drives: [drive('softFocus', 'softness', 0, 0.8), drive('softFocus', 'radius', 0.002, 0.01)] },
  ],
};

/** Black and white from one mix of red, green and blue light. */
export const mono = (red: number, green: number, blue: number) =>
  Object.fromEntries(['red', 'green', 'blue'].flatMap((to) => [[`${to}Red`, red], [`${to}Green`, green], [`${to}Blue`, blue]]));

export const tintype: Core = {
  id: 'tintype', name: 'Tintype', family: 'Nostalgic',
  about: 'A long exposure on a hand-poured metal plate, blind to red and uneven at the edges.',
  layers: [
    { effect: 'mixer', params: mono(0.12, 0.43, 0.45) },
    { effect: 'light', params: { exposure: 0.1, contrast: 0.3, highlights: -0.15, shadows: 0.05, blacks: 0.1 } },
    { effect: 'clarity', params: { amount: 0.35, radius: 0.02 } },
    { effect: 'edgeBlur', params: { amount: 0.9, size: 0.25, radius: 0.01 } },
    { effect: 'develop', params: { amount: 0.5, size: 0.45, edges: 0.4, color: '#a8a39a', seed: 17 } },
    { effect: 'gradientMap', params: { amount: 0.75, dark: '#120d0a', mid: '#84705a', bright: '#e9dfca', middle: 0.52 } },
    { effect: 'vignette', params: { amount: 0.6, size: 0.35, softness: 0.7, color: '#0c0806' } },
    { effect: 'dust', params: { dust: 0.4, hairs: 0.05, scratches: 0.3, dark: 0.6, seed: 23 } },
    { effect: 'grain', params: { amount: 0.16, size: 0.0014, roughness: 0.6, color: 0 } },
    { effect: 'frame', params: { width: 0.035, bottom: 0, corners: 0.12, roughness: 0.9, texture: 0.6, color: '#15100d' } },
  ],
  vibes: [
    { id: 'plate', label: 'Hand-poured', drives: [drive('develop', 'amount', 0, 1), drive('develop', 'edges', 0, 1), drive('frame', 'roughness', 0, 1)] },
    { id: 'brown', label: 'Brown tone', drives: [drive('gradientMap', 'amount', 0, 1)] },
    { id: 'silver', label: 'Contrast', drives: [drive('light', 'contrast', -0.1, 0.75), drive('clarity', 'amount', 0, 0.8)] },
    { id: 'lens', label: 'Old lens', drives: [drive('edgeBlur', 'radius', 0.002, 0.022), drive('vignette', 'amount', 0.1, 0.95)] },
    { id: 'age', label: 'Age', drives: [drive('dust', 'dust', 0, 1), drive('dust', 'scratches', 0, 0.9)] },
  ],
};
