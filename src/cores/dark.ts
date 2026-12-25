import { mono } from './prints';
import { drive, type Core } from './types';

export const noir: Core = {
  id: 'noir', name: 'Noir', family: 'Dark',
  about: 'Black and white with a bad secret: hard light, ink shadows, smoke in the beam.',
  layers: [
    { effect: 'mixer', params: mono(0.5, 0.4, 0.1) },
    { effect: 'rays', params: { amount: 0.3, x: 1.1, y: -0.2, length: 1.1, count: 8, softness: 0.35, color: '#f4f4f4', seed: 7 } },
    { effect: 'light', params: { exposure: -1.05, contrast: 0.75, highlights: 0.1, shadows: -0.25, blacks: -0.12 } },
    { effect: 'clarity', params: { amount: 0.3, radius: 0.04 } },
    { effect: 'bloom', params: { amount: 0.2, threshold: 0.78, radius: 0.03 } },
    { effect: 'vignette', params: { amount: 0.85, size: 0.25, softness: 0.8 } },
    { effect: 'grain', params: { amount: 0.28, size: 0.002, roughness: 0.6, color: 0 } },
  ],
  vibes: [
    { id: 'ink', label: 'Ink', drives: [drive('light', 'contrast', 0.3, 1), drive('light', 'blacks', 0.15, -0.4)] },
    { id: 'smoke', label: 'Smoky light', drives: [drive('rays', 'amount', 0, 0.75), drive('rays', 'softness', 0.1, 0.8)] },
    { id: 'night', label: 'Night', drives: [drive('light', 'exposure', -0.2, -1.8), drive('vignette', 'amount', 0.3, 1)] },
    { id: 'silver', label: 'Silver glow', drives: [drive('bloom', 'amount', 0, 0.8), drive('bloom', 'radius', 0.012, 0.07)] },
    { id: 'grain', label: 'Grain', drives: [drive('grain', 'amount', 0, 0.95), drive('grain', 'size', 0.0013, 0.0034)] },
  ],
};

export const gothic: Core = {
  id: 'gothic', name: 'Gothic', family: 'Dark',
  about: 'Cold stone and candle smoke, with every color gone except blood red.',
  layers: [
    { effect: 'light', params: { exposure: -0.8, contrast: 0.32, highlights: -0.2, shadows: 0.02, blacks: 0.03 } },
    { effect: 'hsl', params: { redHue: -0.1, redSat: 0.2, redLum: -0.25, orangeSat: -0.95, yellowSat: -0.95, greenSat: -0.95, aquaSat: -0.9, blueSat: -0.8, purpleSat: -0.6 } },
    { effect: 'color', params: { temperature: -0.28, tint: 0.02, saturation: -0.12 } },
    { effect: 'split', params: { shadowColor: '#141a2c', shadowAmount: 0.45, highlightColor: '#cdd2dc', highlightAmount: 0.3 } },
    { effect: 'clarity', params: { amount: 0.45, radius: 0.035 } },
    { effect: 'haze', params: { amount: 0.26, from: 1, reach: 0.45, drift: 0.9, color: '#59606c', seed: 14 } },
    { effect: 'vignette', params: { amount: 0.8, size: 0.28, softness: 0.85, color: '#050407' } },
    { effect: 'grain', params: { amount: 0.24, size: 0.0017, roughness: 0.55, color: 0 } },
  ],
  vibes: [
    { id: 'blood', label: 'Blood red', drives: [drive('hsl', 'redSat', -0.8, 0.9), drive('hsl', 'redLum', 0, -0.4)] },
    { id: 'dead', label: 'Lifeless', drives: [drive('hsl', 'orangeSat', -0.4, -1), drive('color', 'saturation', 0.15, -0.5)] },
    { id: 'crypt', label: 'Crypt', drives: [drive('light', 'exposure', -0.2, -1.6), drive('vignette', 'amount', 0.3, 1)] },
    { id: 'fog', label: 'Graveyard fog', drives: [drive('haze', 'amount', 0, 0.75), drive('haze', 'reach', 0.25, 0.75)] },
    { id: 'stone', label: 'Stone', drives: [drive('clarity', 'amount', 0, 1), drive('color', 'temperature', 0.05, -0.5)] },
  ],
};

export const neonNight: Core = {
  id: 'neon-night', name: 'Neon Night', family: 'Dark',
  about: 'Rain-slick streets after midnight, lit by nothing but signs.',
  layers: [
    { effect: 'light', params: { exposure: -1.1, contrast: 0.45, highlights: 0.15, shadows: 0.1, blacks: 0.05 } },
    { effect: 'color', params: { temperature: -0.25, tint: 0.12, saturation: 0.3 } },
    { effect: 'gradientMap', params: { amount: 0.6, dark: '#04062e', mid: '#c01c86', bright: '#6fe9ff', middle: 0.36 } },
    { effect: 'halation', params: { amount: 0.45, threshold: 0.6, radius: 0.03, tint: '#ff2f9e' } },
    { effect: 'bloom', params: { amount: 0.32, threshold: 0.6, radius: 0.05, tint: '#7fe4ff' } },
    { effect: 'sparkle', params: { amount: 0.55, threshold: 0.5, length: 0.17, rays: 2, angle: 0, tint: '#69d8ff' } },
    { effect: 'aberration', params: { amount: 0.0035 } },
    { effect: 'vignette', params: { amount: 0.5, size: 0.35, softness: 0.8, color: '#03031a' } },
    { effect: 'grain', params: { amount: 0.22, size: 0.0016, roughness: 0.5, color: 0.3 } },
  ],
  vibes: [
    { id: 'neon', label: 'Neon', drives: [drive('gradientMap', 'amount', 0, 0.9), drive('color', 'saturation', 0, 0.7)] },
    { id: 'pink', label: 'Pink glow', drives: [drive('halation', 'amount', 0, 1), drive('halation', 'radius', 0.01, 0.05)] },
    { id: 'blue', label: 'Blue glow', drives: [drive('bloom', 'amount', 0, 0.95), drive('bloom', 'radius', 0.02, 0.1)] },
    { id: 'streak', label: 'Lens streaks', drives: [drive('sparkle', 'amount', 0, 1), drive('sparkle', 'threshold', 0.8, 0.35)] },
    { id: 'night', label: 'Midnight', drives: [drive('light', 'exposure', -0.5, -2.3), drive('vignette', 'amount', 0.1, 0.95)] },
  ],
};

export const afterparty: Core = {
  id: 'afterparty', name: 'Afterparty', family: 'Dark',
  about: 'Flash in the face at 3 a.m., with the shutter open a moment too long.',
  layers: [
    { effect: 'echo', params: { amount: 0.35, x: 0.035, y: 0.012, scale: 1.05, split: 0.25, blur: 0.005 } },
    { effect: 'flash', params: { amount: 0.8, strength: 0.5, radius: 0.7, ambient: 0.22, x: 0.5, y: 0.42, warmth: 0.05 } },
    { effect: 'light', params: { exposure: 0, contrast: 0.45, highlights: 0.1, whites: 0.2, blacks: 0.05 } },
    { effect: 'color', params: { temperature: 0.06, tint: 0.04, saturation: 0.18 } },
    { effect: 'split', params: { shadowColor: '#3b1230', shadowAmount: 0.42, highlightColor: '#fff0c8', highlightAmount: 0.25 } },
    { effect: 'leak', params: { amount: 0.4, size: 0.4, inner: '#ff5a3c', outer: '#b0126a', seed: 19 } },
    { effect: 'vignette', params: { amount: 0.5, size: 0.42, softness: 0.7 } },
    { effect: 'grain', params: { amount: 0.4, size: 0.0021, roughness: 0.65, color: 0.35 } },
    { effect: 'stamp', on: false, params: { text: "'08 11 02", size: 0.05, margin: 0.06, glow: 0.5 } },
  ],
  vibes: [
    { id: 'flash', label: 'Flash', drives: [drive('flash', 'amount', 0.2, 1), drive('flash', 'strength', 0.1, 1)] },
    { id: 'blur', label: 'Unsteady', drives: [drive('echo', 'amount', 0, 0.85), drive('echo', 'x', 0.01, 0.1)] },
    { id: 'sweat', label: 'Harsh', drives: [drive('light', 'contrast', 0.1, 0.9), drive('light', 'whites', -0.05, 0.6)] },
    { id: 'red', label: 'Club lights', drives: [drive('leak', 'amount', 0, 1), drive('leak', 'size', 0.2, 0.85), drive('split', 'shadowAmount', 0, 0.9)] },
    { id: 'grain', label: 'Grain', drives: [drive('grain', 'amount', 0, 1), drive('grain', 'size', 0.0013, 0.0034)] },
  ],
};
