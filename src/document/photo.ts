import type { DrawPhoto } from '../engine/engine';
import { cropMatrix, noCrop, type Crop } from './crop';

export type Photo = { image: ImageBitmap; name: string; w: number; h: number };

/** A problem worded for the person using the editor. */
export class PhotoError extends Error {}

export async function openPhoto(file: Blob, name: string): Promise<Photo> {
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { image, name: name.replace(/\.[^.]+$/, '') || 'photo', w: image.width, h: image.height };
  } catch {
    if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(name)) {
      throw new PhotoError('This browser cannot open HEIC photos. Open it in Safari, or convert it to JPEG first.');
    }
    throw new PhotoError(`"${name}" could not be opened. Try a JPEG, PNG, WebP or AVIF photo.`);
  }
}

type Picture = CanvasImageSource & { width: number; height: number };

/** Shrinks by halves until one more would go below w by h, which keeps fine detail clean. */
function halve(image: Picture, w: number, h: number): Picture {
  let from = image;
  while (from.width / 2 > w && from.height / 2 > h) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(from.width / 2);
    canvas.height = Math.ceil(from.height / 2);
    const g = canvas.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(from, 0, 0, canvas.width, canvas.height);
    from = canvas;
  }
  return from;
}

/** Returns a function that draws any part of the cropped photo at w by h, on white. */
export function photoDrawer(image: Picture, crop: Crop, w: number, h: number): DrawPhoto {
  const turned = crop.turns % 2 ? { w: h, h: w } : { w, h };
  const wide = crop.turns % 2 ? crop.h : crop.w, tall = crop.turns % 2 ? crop.w : crop.h;
  const from = halve(image, turned.w / wide, turned.h / tall);
  const matrix = cropMatrix(crop, from.width, from.height, w, h);
  return (g, rect) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, rect.w, rect.h);
    const [a, b, c, d, e, f] = matrix;
    g.setTransform(a, b, c, d, e - rect.x, f - rect.y);
    g.imageSmoothingQuality = 'high';
    g.drawImage(from, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
}

export function drawPhoto(image: Picture, crop: Crop, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  photoDrawer(image, crop, w, h)(canvas.getContext('2d')!, { x: 0, y: 0, w, h });
  return canvas;
}

export const scalePhoto = (image: Picture, w: number, h: number) => drawPhoto(image, noCrop(), w, h);

export type ExportFormat = 'image/jpeg' | 'image/png' | 'image/webp';
export const extensions: Record<ExportFormat, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function encode(canvas: HTMLCanvasElement, format: ExportFormat, quality: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, format, quality));
  if (!blob || blob.type !== format) throw new PhotoError('This browser could not save that file. Choose a smaller size or JPEG.');
  return blob;
}

export function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
