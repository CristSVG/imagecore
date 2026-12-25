import { camcorder } from './camcorder';
import { digicam } from './digicam';
import { disposable } from './disposable';
import { gossamer, mist, moonlit, opal, reverie } from './ethereal';
import { halo } from './halo';
import { homeMovie, instant, sunfaded } from './prints';
import { aero, flipPhone, liminal, softGrunge } from './screens';
import type { Core } from './types';

export type { Core } from './types';
export const cores: Core[] = [
  halo, gossamer, moonlit, opal, mist, reverie,
  sunfaded, homeMovie, instant, camcorder, disposable, digicam, flipPhone, aero, liminal, softGrunge,
];
export const findCore = (id: string | null) => cores.find((c) => c.id === id) ?? null;
