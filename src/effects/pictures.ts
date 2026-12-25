/** Second photos for double exposures. They stay on this device: links and files leave them out. */
export type Picture = { id: string; name: string; canvas: HTMLCanvasElement };

const known = new Map<string, Picture>();
export const findPicture = (id: string) => known.get(id);
export const rememberPicture = (picture: Picture) => void known.set(picture.id, picture);
