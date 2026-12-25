import type { EffectDef } from '../engine/types';
import { amount, color, range } from './define';

/** Drawn by the final composite (see glsl.ts), because it adds to the size of the picture. */
export const frame: EffectDef = {
  id: 'frame', name: 'Frame', group: 'Finish', frame: true,
  params: [
    range('width', 'Width', 0.05, 0.005, 0.25, 400),
    range('bottom', 'Extra at the bottom', 0, 0, 0.4, 250),
    amount('corners', 'Round corners', 0.05),
    amount('roughness', 'Rough edge', 0),
    amount('texture', 'Paper texture', 0.4),
    color('color', 'Color', '#f6f3ea'),
  ],
  shader: '',
};
