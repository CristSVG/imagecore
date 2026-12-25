import { drive, type Core } from './types';

export const halo: Core = {
  id: 'halo', name: 'Halo', family: 'Ethereal',
  about: 'Overexposed white-gold light that spills from every highlight.',
  layers: [
    { effect: 'light', params: { exposure: 0.1, contrast: -0.1, highlights: -0.2, shadows: 0.3, blacks: 0.16 } },
    { effect: 'color', params: { temperature: 0.1, tint: 0.05, saturation: -0.18, vibrance: 0.05 } },
    { effect: 'softFocus', params: { amount: 0.25, softness: 0.25, radius: 0.014 } },
    { effect: 'bloom', params: { amount: 0.3, threshold: 0.66, radius: 0.06, tint: '#fff0d2' } },
    { effect: 'split', params: { shadowColor: '#8d86b8', shadowAmount: 0.2, highlightColor: '#ffe2a8', highlightAmount: 0.3 } },
    { effect: 'vignette', params: { amount: 0.32, size: 0.45, softness: 0.8, color: '#fff8ea' } },
    { effect: 'grain', params: { amount: 0.08, size: 0.0014, color: 0 } },
  ],
  vibes: [
    { id: 'halo', label: 'Halo', drives: [drive('bloom', 'amount', 0, 0.8), drive('bloom', 'radius', 0.03, 0.12), drive('bloom', 'threshold', 0.8, 0.45)] },
    { id: 'dream', label: 'Dreaminess', drives: [drive('softFocus', 'amount', 0, 0.9), drive('softFocus', 'softness', 0, 0.55)] },
    { id: 'air', label: 'Airiness', drives: [drive('light', 'exposure', -0.3, 0.8), drive('light', 'blacks', 0, 0.5), drive('light', 'shadows', 0, 0.6)] },
    { id: 'gold', label: 'Gold', drives: [drive('split', 'highlightAmount', 0, 0.9), drive('color', 'temperature', -0.12, 0.3)] },
    { id: 'edges', label: 'White edges', drives: [drive('vignette', 'amount', 0, 0.95), drive('vignette', 'size', 0.6, 0.15)] },
  ],
};
