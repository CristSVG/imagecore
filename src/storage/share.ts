import { LookError, lutsOf, packLook, readLook, type Look } from '../document/look';
import { isObject } from '../document/values';
import { createLut, findLut, type Lut } from '../effects/lut';

/** The part after # is never sent to a server, so a link stays between the people who have it. */
const PREFIX = '#look=';
const MAX_LINK = 20_000;
/** Far more than any real look needs; stops a small link from unpacking into something huge. */
const MAX_TEXT = 500_000;

async function readAll(stream: ReadableStream<Uint8Array>, limit = Infinity): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); throw new LookError('That link is too large.'); }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

const toBase64 = (bytes: Uint8Array) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
};
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export async function lookToHash(look: Look): Promise<string> {
  const packed = new Blob([JSON.stringify(packLook(look))]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const hash = PREFIX + toBase64(await readAll(packed)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  if (hash.length > MAX_LINK) throw new LookError('This look has too much brushwork for a link. Save it as a file instead.');
  return hash;
}

/** Returns null when the address holds no look. */
export async function lookFromHash(hash: string): Promise<Look | null> {
  if (!hash.startsWith(PREFIX)) return null;
  if (hash.length > MAX_LINK) throw new LookError('That link is too large.');
  let data: unknown;
  try {
    const bytes = fromBase64(hash.slice(PREFIX.length).replaceAll('-', '+').replaceAll('_', '/'));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    data = JSON.parse(new TextDecoder().decode(await readAll(stream, MAX_TEXT)));
  } catch (e) {
    throw e instanceof LookError ? e : new LookError('That link is incomplete. Copy all of it and try again.');
  }
  return readLook(data);
}

/** A file also carries the color tables a look uses, which are too big for a link. */
export function lookToFile(look: Look): Blob {
  const luts = lutsOf(look).flatMap((id) => findLut(id) ?? []).map(({ name, size, data }) => ({
    name, size, data: toBase64(new Uint8Array(Uint16Array.from(data, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)).buffer)),
  }));
  return new Blob([JSON.stringify({ ...packLook(look), luts })], { type: 'application/json' });
}

export function lookFromFile(text: string): { look: Look; luts: Lut[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new LookError('That file is not an Imagecore look.');
  }
  const look = readLook(data);
  const stored = isObject(data) && Array.isArray(data.luts) ? data.luts.slice(0, 8) : [];
  const luts = stored.flatMap((l: unknown): Lut[] => {
    if (!isObject(l) || typeof l.data !== 'string' || typeof l.name !== 'string') return [];
    const size = Number(l.size);
    try {
      const bytes = fromBase64(l.data);
      if (!Number.isInteger(size) || size < 2 || size > 33 || bytes.length !== size ** 3 * 6) return [];
      return [createLut(l.name.slice(0, 60), size, Float32Array.from(new Uint16Array(bytes.buffer), (v) => v / 65535))];
    } catch {
      return [];
    }
  });
  return { look, luts };
}
