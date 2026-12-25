import type { EffectDef, Params } from '../engine/types';
import { amount, choice, color, range } from './define';

export const frameStyles = ['Paper', 'Film strip', 'Fine line', 'Photo corners', 'Scalloped'];
/** What suits each style, for picking one in a single step. */
export const framePresets: Params[] = [
  { width: 0.05, bottom: 0, corners: 0.03, roughness: 0, texture: 0.4, color: '#f6f3ea' },
  { width: 0.16, bottom: 0, corners: 0.12, roughness: 0, texture: 0.15, color: '#17120f' },
  { width: 0.09, bottom: 0.03, corners: 0, roughness: 0, texture: 0.25, color: '#f4f0e6' },
  { width: 0.1, bottom: 0, corners: 0, roughness: 0, texture: 1, color: '#3a3431' },
  { width: 0.06, bottom: 0, corners: 0, roughness: 0, texture: 0.4, color: '#f3ead6' },
];

/** Drawn by the final composite (see glsl.ts), because it adds to the size of the picture. */
export const frame: EffectDef = {
  id: 'frame', name: 'Frame', group: 'Finish', frame: true,
  params: [
    choice('style', 'Style', frameStyles),
    range('width', 'Width', 0.05, 0.005, 0.25, 400),
    range('bottom', 'Extra at the bottom', 0, 0, 0.4, 250),
    amount('corners', 'Round corners', 0.05),
    amount('roughness', 'Rough edge', 0),
    amount('texture', 'Paper texture', 0.4),
    color('color', 'Color', '#f6f3ea'),
  ],
  shader: '',
};
