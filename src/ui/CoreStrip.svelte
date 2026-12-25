<script lang="ts">
  import { cores } from '../cores';
  import type { Editor } from './editor.svelte';

  let { editor }: { editor: Editor } = $props();
  const items = [{ id: '', name: 'Original' }, ...cores];

  const paint = (image: ImageData | undefined) => (canvas: HTMLCanvasElement) => {
    if (!image) return;
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d')!.putImageData(image, 0, 0);
  };
</script>

<nav aria-label="Cores">
  <ul>
    {#each items as { id, name } (id)}
      <li>
        <button class="mount" aria-pressed={(editor.doc.core ?? '') === id} onclick={() => editor.chooseCore(id || null)}>
          <span class="window"><canvas {@attach paint(editor.thumbs[id])} aria-hidden="true"></canvas></span>
          <span class="name {id}">{name}</span>
        </button>
      </li>
    {/each}
  </ul>
</nav>

<style>
  nav { grid-area: cores; background: var(--card); overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; scrollbar-color: var(--panel) transparent; }
  ul { display: flex; gap: 10px; padding: 10px 16px 14px; width: max-content; }
  /* Each core is a slide in a card mount. */
  .mount {
    display: grid; gap: 4px; width: 124px; padding: 9px 9px 5px; border: 0; border-radius: var(--radius); background: #b4b4b4;
    transition: transform 140ms ease-out, background 140ms ease-out;
  }
  .mount:hover { background: var(--raised); }
  .mount[aria-pressed='true'] { background: var(--lit); transform: translateY(-5px); box-shadow: 0 5px 0 rgb(0 0 0 / 0.28); }
  .window { display: block; height: 70px; border-radius: 2px; overflow: hidden; background: #5c5c5c; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3); }
  canvas { display: block; width: 100%; height: 100%; object-fit: cover; }
  .name { height: 24px; line-height: 24px; font-size: 14px; font-weight: 550; white-space: nowrap; }
  .halo { font-family: Italiana, serif; font-size: 21px; font-weight: 400; }
  .disposable { font-family: 'Lilita One', sans-serif; font-size: 16px; font-weight: 400; }
  .camcorder { font-family: VT323, monospace; font-size: 21px; font-weight: 400; }
  .digicam { font-family: Michroma, sans-serif; font-size: 12px; font-weight: 400; }

  @media (max-width: 860px) {
    ul { padding: 9px 12px 8px; gap: 8px; }
    .mount { width: 98px; padding: 6px 6px 2px; }
    .window { height: 46px; }
    .disposable { font-size: 14px; }
    .digicam { font-size: 11px; }
  }
</style>
