import type { EffectDef } from '../engine/types';
import { amount, color, range, signed } from './define';

export const light: EffectDef = {
  id: 'light', name: 'Light', group: 'Light', colorOnly: true,
  params: [
    range('exposure', 'Exposure', 0, -3, 3, 1, 2),
    signed('contrast', 'Contrast'),
    signed('highlights', 'Highlights'),
    signed('shadows', 'Shadows'),
    signed('whites', 'Whites'),
    signed('blacks', 'Blacks'),
  ],
  shader: `
uniform float u_exposure, u_contrast, u_highlights, u_shadows, u_whites, u_blacks;
vec3 effect(vec2 uv, vec3 c) {
  vec3 e = toS(c * exp2(u_exposure));
  float l = luma(e);
  e *= 1.0 + u_shadows * 0.9 * pow(max(1.0 - l, 0.0), 3.0) * smoothstep(-0.05, 0.35, l + 0.05);
  e += e * u_highlights * 0.4 * smoothstep(0.35, 1.0, l);
  if (u_contrast < 0.0) e = mix(e, vec3(0.5), -u_contrast * 0.7);
  else {
    vec3 k = clamp(e, 0.0, 1.0);
    e = mix(e, k * k * (3.0 - 2.0 * k) + max(e - 1.0, 0.0), u_contrast);
  }
  e *= 1.0 + u_whites * 0.35;
  float b = u_blacks * 0.3;
  e = b > 0.0 ? e * (1.0 - b) + b : (e + b) / (1.0 + b);
  return toL(e);
}`,
};

export const colorBalance: EffectDef = {
  id: 'color', name: 'Color', group: 'Color', colorOnly: true,
  params: [
    signed('temperature', 'Temperature'),
    signed('tint', 'Tint'),
    signed('saturation', 'Saturation'),
    signed('vibrance', 'Vibrance'),
  ],
  shader: `
uniform float u_temperature, u_tint, u_saturation, u_vibrance;
vec3 effect(vec2 uv, vec3 c) {
  vec3 g = exp2(vec3(0.7, 0.0, -0.9) * u_temperature + vec3(0.25, -0.35, 0.25) * u_tint);
  vec3 e = toS(c * g / luma(g));
  float l = luma(e);
  float s = max(e.r, max(e.g, e.b)) - min(e.r, min(e.g, e.b));
  float k = 1.0 + u_saturation + u_vibrance * (1.0 - clamp(s * 1.6, 0.0, 1.0));
  return toL(mix(vec3(l), e, max(k, 0.0)));
}`,
};

export const split: EffectDef = {
  id: 'split', name: 'Split tone', group: 'Color', colorOnly: true,
  params: [
    color('shadowColor', 'Shadow color', '#1f4a5c'),
    amount('shadowAmount', 'Shadow amount', 0.3),
    color('highlightColor', 'Highlight color', '#ffd9a0'),
    amount('highlightAmount', 'Highlight amount', 0.3),
    signed('balance', 'Balance'),
  ],
  shader: `
uniform vec3 u_shadowColor, u_highlightColor;
uniform float u_shadowAmount, u_highlightAmount, u_balance;
vec3 effect(vec2 uv, vec3 c) {
  vec3 e = toS(c);
  float l = clamp(luma(e), 0.0, 1.0);
  float hi = smoothstep(0.0, 1.0, clamp(l + u_balance * 0.4, 0.0, 1.0));
  e += (u_shadowColor - luma(u_shadowColor)) * u_shadowAmount * (1.0 - hi) * 0.8;
  e += (u_highlightColor - luma(u_highlightColor)) * u_highlightAmount * hi * 0.8;
  return toL(e);
}`,
};
