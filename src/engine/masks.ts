import { amount, color, range } from '../effects/define';
import type { ParamDef, Params, Uniforms } from './types';

export type MaskType = 'linear' | 'radial' | 'light' | 'color' | 'brush';
export type Mask = { type: MaskType; invert: boolean; params: Params };

/** Where a layer applies. Settings are described like an effect's, so their controls come for free. */
export const maskTypes: Record<MaskType, { name: string; params: ParamDef[] }> = {
  linear: {
    name: 'Gradient',
    params: [amount('x', 'Across', 0.5), amount('y', 'Down', 0.5), range('angle', 'Angle', 0, -180, 180), amount('feather', 'Softness', 0.5, 0.005, 1.5)],
  },
  radial: {
    name: 'Circle',
    params: [
      amount('x', 'Across', 0.5), amount('y', 'Down', 0.5), amount('size', 'Size', 0.4, 0.02, 1.5),
      range('stretch', 'Stretch', 1, 0.3, 3, 100), amount('feather', 'Softness', 0.6, 0.005, 1),
    ],
  },
  light: {
    name: 'By brightness',
    params: [amount('low', 'From', 0.5), amount('high', 'To', 1), amount('feather', 'Softness', 0.2, 0.005, 0.6)],
  },
  color: {
    name: 'By color',
    params: [color('color', 'Color', '#3b7fd4'), amount('range', 'Range', 0.12, 0.01, 0.5), amount('feather', 'Softness', 0.1, 0.005, 0.4)],
  },
  brush: { name: 'Brush', params: [{ key: 'strokes', label: 'Brush', type: 'strokes', def: '' }] },
};

const types = Object.keys(maskTypes) as MaskType[];

export const createMask = (type: MaskType): Mask =>
  ({ type, invert: false, params: Object.fromEntries(maskTypes[type].params.map((p) => [p.key, p.def])) });

export function maskUniforms(mask: Mask | null | undefined): Uniforms {
  if (!mask) return { uMask: 0 };
  const p = mask.params, n = (key: string) => Number(p[key] ?? 0);
  const values = {
    linear: () => [n('x'), n('y'), (n('angle') * Math.PI) / 180, 0],
    radial: () => [n('x'), n('y'), n('size'), n('stretch')],
    light: () => [n('low'), n('high'), 0, 0],
    color: () => [...[1, 3, 5].map((i) => parseInt(String(p.color).slice(i, i + 2), 16) / 255), n('range')],
    brush: () => [0, 0, 0, 0],
  }[mask.type]();
  return { uMask: types.indexOf(mask.type) + 1, uMaskA: values, uMaskFeather: n('feather'), uMaskInvert: mask.invert ? 1 : 0 };
}

/** `photo` is the untouched photo, so what a mask picks out does not move as layers change. */
export const MASK_GLSL = `
uniform float uMask, uMaskFeather, uMaskInvert; uniform vec4 uMaskA; uniform sampler2D uMaskTex;
vec2 maskChroma(vec3 c) { return vec2(dot(c, vec3(-0.1687, -0.3313, 0.5)), dot(c, vec3(0.5, -0.4187, -0.0813))); }
float maskAt(vec2 uv, vec3 photo) {
  if (uMask < 0.5) return 1.0;
  float f = max(uMaskFeather, 0.001), m;
  vec2 d = sq(uv) - sq(uMaskA.xy);
  if (uMask < 1.5) m = smoothstep(-f * 0.5, f * 0.5, dot(d, vec2(sin(uMaskA.z), -cos(uMaskA.z))));
  else if (uMask < 2.5) m = 1.0 - smoothstep(1.0 - f, 1.0, length(d / vec2(uMaskA.w, 1.0)) / uMaskA.z);
  else if (uMask > 4.5) m = texture(uMaskTex, uv).a;
  else {
    vec3 e = toS(photo);
    float l = luma(e);
    if (uMask < 3.5) m = smoothstep(uMaskA.x - f, uMaskA.x, l) * (1.0 - smoothstep(uMaskA.y, uMaskA.y + f, l));
    else m = 1.0 - smoothstep(uMaskA.w, uMaskA.w + f, length(vec3(maskChroma(e) - maskChroma(uMaskA.xyz), (l - luma(uMaskA.xyz)) * 0.3)));
  }
  return mix(m, 1.0 - m, uMaskInvert);
}`;
