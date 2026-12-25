import { fitWithin } from '../engine/tiles';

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

/** Draws the photo at a size, on white. Halves repeatedly first, which keeps fine detail clean. */
export function scalePhoto(image: CanvasImageSource & { width: number; height: number }, w: number, h: number): HTMLCanvasElement {
  let from: CanvasImageSource = image;
  let { width, height } = image;
  while (width / 2 > w && height / 2 > h) {
    width = Math.ceil(width / 2);
    height = Math.ceil(height / 2);
    from = draw(from, width, height);
  }
  return draw(from, w, h);
}

export const fitPhoto = (photo: Photo, longSide: number) => {
  const { w, h } = fitWithin(photo.w, photo.h, longSide);
  return scalePhoto(photo.image, w, h);
};

function draw(from: CanvasImageSource, w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(from, 0, 0, w, h);
  return canvas;
}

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
