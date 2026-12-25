import { drive, type Core } from './types';

export const digicam: Core = {
  id: 'digicam', name: 'Digicam', family: 'Nostalgic',
  about: 'An early compact camera: blown highlights, cool cast, crunchy edges.',
  layers: [
    { effect: 'flash', params: { amount: 0.4, strength: 0.2, radius: 0.9, ambient: 0.45, warmth: -0.35 } },
    { effect: 'light', params: { exposure: 0.05, contrast: 0.26, highlights: 0.05, whites: 0.1, blacks: 0.04 } },
    { effect: 'color', params: { temperature: -0.16, tint: 0.07, saturation: 0.18 } },
    { effect: 'bloom', params: { amount: 0.18, threshold: 0.8, radius: 0.018, tint: '#e8f0ff' } },
    { effect: 'smear', params: { amount: 0.12, threshold: 0.97 } },
    { effect: 'sensorNoise', params: { luma: 0.32, chroma: 0.45, size: 0.0013, shadows: 0.7 } },
    { effect: 'sharpen', params: { amount: 0.6, radius: 0.0018 } },
    { effect: 'compress', params: { size: 1100, damage: 0.35, pixels: 0.1 } },
    { effect: 'stamp', params: { text: '2003/07/14', style: 2, size: 0.055, margin: 0.045, color: '#ffa63d', glow: 0 } },
  ],
  vibes: [
    { id: 'blown', label: 'Blown out', drives: [drive('light', 'whites', -0.1, 0.8), drive('light', 'highlights', -0.3, 0.7), drive('light', 'contrast', 0.1, 0.6), drive('flash', 'amount', 0, 0.9)] },
    { id: 'cool', label: 'Cool cast', drives: [drive('color', 'temperature', 0.08, -0.5), drive('color', 'tint', 0, 0.15)] },
    { id: 'noise', label: 'High ISO', drives: [drive('sensorNoise', 'luma', 0, 1), drive('sensorNoise', 'chroma', 0, 1)] },
    { id: 'crunch', label: 'Crunch', drives: [drive('sharpen', 'amount', 0, 1), drive('sharpen', 'radius', 0.001, 0.0035), drive('compress', 'damage', 0, 0.9)] },
    { id: 'mega', label: 'Fewer megapixels', drives: [drive('compress', 'size', 1600, 240), drive('compress', 'pixels', 0, 0.7)] },
    { id: 'smear', label: 'Sensor smear', drives: [drive('smear', 'amount', 0, 0.7), drive('smear', 'threshold', 1, 0.88)] },
  ],
};
