import { formatCurve, parseCurve } from '../effects/curve';
import { formatStrokes, parseStrokes } from '../engine/brush';
import type { ParamDef, Params, ParamValue } from '../engine/types';

/** Turns anything into a usable value for a setting: kept if valid, moved into range, or the default. */
export function cleanValue(def: ParamDef, value: unknown): ParamValue {
  const number = typeof value === 'number' && Number.isFinite(value);
  const text = typeof value === 'string';
  switch (def.type) {
    case 'range': return number ? Math.min(def.max, Math.max(def.min, value)) : def.def;
    case 'seed': return number ? Math.abs(Math.floor(value)) % 10000 : def.def;
    case 'choice': return number && def.options[value] !== undefined ? value : def.def;
    case 'color': return text && /^#[0-9a-f]{6}$/i.test(value) ? value : def.def;
    case 'text': return text ? value.slice(0, def.maxLength) : def.def;
    case 'curve': return text && value.length < 400 ? formatCurve(parseCurve(value)) : def.def;
    case 'wheel': return text ? formatWheel(...parseWheel(value)) : def.def;
    case 'strokes': return text ? formatStrokes(parseStrokes(value)) : def.def;
    case 'picture': return text && /^pic-[0-9a-f-]+$/.test(value) ? value : def.def;
    case 'lut': return text && /^lut-\d+-[0-9a-f]+$/.test(value) ? value : def.def;
  }
}

export function parseWheel(value: string): [number, number] {
  const [x, y] = value.split(',').map(Number);
  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : [0, 0];
}

/** Keeps the point within the wheel. */
export function formatWheel(x: number, y: number): string {
  const k = Math.max(1, Math.hypot(x, y));
  return `${+(x / k).toFixed(3)},${+(y / k).toFixed(3)}`;
}

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export const cleanParams = (defs: ParamDef[], values: unknown): Params =>
  Object.fromEntries(defs.map((p) => [p.key, cleanValue(p, isObject(values) ? values[p.key] : undefined)]));
