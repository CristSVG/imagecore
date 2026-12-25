import { drive, type Core } from './types';

export const camcorder: Core = {
  id: 'camcorder', name: 'Camcorder', family: 'Nostalgic',
  about: 'A frame paused on a home video tape that has been played too often.',
  layers: [
    { effect: 'light', params: { exposure: 0, contrast: 0.06, highlights: -0.1, blacks: 0.18 } },
    { effect: 'color', params: { temperature: -0.05, tint: 0.08, saturation: 0.15 } },
    { effect: 'bloom', params: { amount: 0.2, threshold: 0.72, radius: 0.025, tint: '#ffffff' } },
    { effect: 'stamp', params: { text: 'PLAY  JUL 14 1994', style: 1, corner: 1, size: 0.085, margin: 0.06, color: '#f4f4f4', glow: 0.1 } },
    { effect: 'signal', params: { lines: 480, softness: 0.35, bleed: 0.55, shift: 0.35, ringing: 0.45 } },
    { effect: 'ghost', params: { amount: 0.18, distance: 0.012 } },
    { effect: 'tracking', params: { wobble: 0.35, band: 0.4, position: 0.8, bottom: 0.5, dropouts: 0.3, seed: 4 } },
    { effect: 'sensorNoise', params: { luma: 0.28, chroma: 0.3, size: 0.0022, shadows: 0.4 } },
    { effect: 'scanlines', params: { amount: 0.28, lines: 240, comb: 0.001 } },
  ],
  vibes: [
    { id: 'wear', label: 'Tape wear', drives: [drive('tracking', 'band', 0, 1), drive('tracking', 'dropouts', 0, 1), drive('tracking', 'bottom', 0, 1), drive('tracking', 'wobble', 0, 1)] },
    { id: 'bleed', label: 'Color bleed', drives: [drive('signal', 'bleed', 0, 1), drive('signal', 'shift', 0, 1)] },
    { id: 'copy', label: 'Copied tape', drives: [drive('signal', 'softness', 0.05, 1), drive('ghost', 'amount', 0, 0.7), drive('signal', 'ringing', 0.2, 1)] },
    { id: 'static', label: 'Static', drives: [drive('sensorNoise', 'luma', 0, 0.8), drive('sensorNoise', 'chroma', 0, 0.8)] },
    { id: 'lines', label: 'Scanlines', drives: [drive('scanlines', 'amount', 0, 0.9), drive('scanlines', 'comb', 0, 0.006)] },
  ],
};
