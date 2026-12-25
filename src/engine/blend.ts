export const blendModes = [
  'normal', 'multiply', 'screen', 'overlay', 'softLight', 'lighten', 'darken', 'add', 'difference', 'color', 'brightness',
] as const;
export type BlendMode = (typeof blendModes)[number];

export const blendNames: Record<BlendMode, string> = {
  normal: 'Normal', multiply: 'Multiply', screen: 'Screen', overlay: 'Overlay', softLight: 'Soft light', lighten: 'Lighten',
  darken: 'Darken', add: 'Add', difference: 'Difference', color: 'Color only', brightness: 'Brightness only',
};

/** Combines a layer's result (b) with the picture beneath it (a), in the order of blendModes. */
export const BLEND_GLSL = `
uniform float uBlend;
vec3 blended(vec3 under, vec3 over) {
  int m = int(uBlend + 0.5);
  if (m == 0) return over;
  vec3 a = clamp(toS(under), 0.0, 1.0), b = clamp(toS(over), 0.0, 1.0), r = b;
  if (m == 1) r = a * b;
  else if (m == 2) r = 1.0 - (1.0 - a) * (1.0 - b);
  else if (m == 3) r = mix(2.0 * a * b, 1.0 - 2.0 * (1.0 - a) * (1.0 - b), step(0.5, a));
  else if (m == 4) r = (1.0 - 2.0 * b) * a * a + 2.0 * b * a;
  else if (m == 5) r = max(a, b);
  else if (m == 6) r = min(a, b);
  else if (m == 7) r = min(a + b, 1.0);
  else if (m == 8) r = abs(a - b);
  else if (m == 9) r = b + luma(a) - luma(b);
  else r = a + luma(b) - luma(a);
  return toL(r);
}`;
