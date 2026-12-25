import { camcorder } from './camcorder';
import { digicam } from './digicam';
import { disposable } from './disposable';
import { halo } from './halo';
import type { Core } from './types';

export type { Core } from './types';
export const cores: Core[] = [halo, disposable, camcorder, digicam];
export const findCore = (id: string | null) => cores.find((c) => c.id === id) ?? null;
