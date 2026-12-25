import { drive, type Core } from './types';

export const disposable: Core = {
  id: 'disposable', name: 'Disposable', family: 'Nostalgic',
  about: 'A plastic lens and a bare flash, developed at the corner shop.',
  layers: [
    { effect: 'flash', params: { amount: 0.75, strength: 0.2, radius: 0.75, ambient: 0.28, warmth: -0.1 } },
    { effect: 'light', params: { exposure: 0, contrast: 0.32, highlights: -0.2, whites: 0, blacks: 0.1 } },
    { effect: 'color', params: { temperature: 0.04, tint: -0.05, saturation: 0.05 } },
    { effect: 'split', params: { shadowColor: '#1c5a48', shadowAmount: 0.32, highlightColor: '#ffd48a', highlightAmount: 0.28 } },
    { effect: 'halation', params: { amount: 0.3, threshold: 0.82, radius: 0.012 } },
    { effect: 'edgeBlur', params: { amount: 0.7, size: 0.35, radius: 0.005 } },
    { effect: 'aberration', params: { amount: 0.003 } },
    { effect: 'vignette', params: { amount: 0.45, size: 0.45, softness: 0.75 } },
    { effect: 'leak', params: { amount: 0.35, size: 0.3, seed: 8 } },
    { effect: 'grain', params: { amount: 0.42, size: 0.0019, roughness: 0.6, color: 0.3, response: -0.3 } },
    { effect: 'stamp', params: { text: "'98  7 14", size: 0.05, margin: 0.06, glow: 0.5 } },
  ],
  vibes: [
    { id: 'flash', label: 'Flash', drives: [drive('flash', 'amount', 0, 1), drive('flash', 'strength', 0, 0.9), drive('flash', 'radius', 1.1, 0.5)] },
    { id: 'cheap', label: 'Cheap lens', drives: [drive('edgeBlur', 'amount', 0, 1), drive('edgeBlur', 'radius', 0.002, 0.014), drive('aberration', 'amount', 0, 0.009), drive('vignette', 'amount', 0, 0.9)] },
    { id: 'grain', label: 'Grain', drives: [drive('grain', 'amount', 0, 1), drive('grain', 'size', 0.0012, 0.0032)] },
    { id: 'expired', label: 'Expired film', drives: [drive('split', 'shadowAmount', 0, 0.9), drive('light', 'blacks', -0.1, 0.45), drive('light', 'contrast', 0.45, 0.08)] },
    { id: 'leak', label: 'Light leak', drives: [drive('leak', 'amount', 0, 1), drive('leak', 'size', 0.15, 0.7)] },
  ],
};
