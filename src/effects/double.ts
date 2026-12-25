import type { EffectDef } from '../engine/types';
import { amount, range, signed } from './define';
import { findPicture } from './pictures';

export const double: EffectDef = {
  id: 'double', name: 'Double exposure', group: 'Light', blend: 'screen',
  params: [
    { key: 'picture', label: 'Second photo', type: 'picture', def: '' },
    signed('light', 'Brightness'),
    amount('color', 'Color', 1),
    range('x', 'Shift across', 0, -0.5, 0.5, 100),
    range('y', 'Shift down', 0, -0.5, 0.5, 100),
    range('scale', 'Scale', 1, 0.5, 3, 100),
    range('angle', 'Angle', 0, -180, 180),
  ],
  ready: (p) => !!findPicture(String(p.picture)),
  aux: (_input, p, t) => [t.upload(findPicture(String(p.picture))!.canvas)],
  shader: `
uniform float u_light, u_color, u_x, u_y, u_scale, u_angle;
vec3 effect(vec2 uv, vec3 c) {
  vec2 size = vec2(textureSize(uAux0, 0));
  vec2 p = (uv - 0.5 - vec2(u_x, u_y)) * uRes;
  float a = radians(u_angle);
  p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  // Fills the photo, like a second frame on the same piece of film. Past its edge it mirrors.
  vec2 q = p / (size * max(uRes.x / size.x, uRes.y / size.y) * u_scale) + 0.5;
  vec3 o = texture(uAux0, 1.0 - abs(1.0 - mod(q, 2.0))).rgb;
  o = mix(vec3(luma(o)), o, u_color);
  return o * exp2(u_light * 2.5);
}`,
};
