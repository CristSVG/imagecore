import { camcorder } from './camcorder';
import { afterparty, gothic, neonNight, noir } from './dark';
import { academia, coquette, cottage, goldenHour } from './cozy';
import { digicam } from './digicam';
import { disposable } from './disposable';
import { gossamer, mist, moonlit, opal, reverie, siren } from './ethereal';
import { halo } from './halo';
import { homeMovie, instant, sunfaded, tintype } from './prints';
import { aero, flipPhone, liminal, softGrunge } from './screens';
import { arcade, dreamcore, infrared, vaporwave } from './surreal';
import type { Core } from './types';

export type { Core } from './types';
export { families } from './types';
export const cores: Core[] = [
  halo, gossamer, moonlit, opal, mist, reverie, siren,
  tintype, sunfaded, homeMovie, instant, camcorder, disposable, digicam, flipPhone, aero, liminal, softGrunge,
  cottage, goldenHour, academia, coquette,
  noir, gothic, neonNight, afterparty,
  dreamcore, vaporwave, arcade, infrared,
];
export const findCore = (id: string | null) => cores.find((c) => c.id === id) ?? null;
