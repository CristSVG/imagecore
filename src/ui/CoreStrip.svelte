<script lang="ts">
  import { cores, families } from '../cores';
  import type { Editor } from './editor.svelte';

  let { editor }: { editor: Editor } = $props();
  const groups = $derived([
    { name: '', items: [{ id: '', name: 'Original' }] },
    ...(editor.saved.length ? [{ name: 'Yours', items: editor.saved.map((s) => ({ id: s.id, name: s.look.name })) }] : []),
    ...families.map((name) => ({ name, items: cores.filter((c) => c.family === name) })),
  ]);

  /** A mouse wheel only turns one way, so let it move the strip sideways. */
  function sideways(node: HTMLElement) {
    const handler = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      node.scrollLeft += e.deltaY;
    };
    node.addEventListener('wheel', handler, { passive: false });
    return () => node.removeEventListener('wheel', handler);
  }

  let nav: HTMLElement;
  $effect(() => {
    void editor.doc.look;
    nav.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  const paint = (image: ImageData | undefined) => (canvas: HTMLCanvasElement) => {
    if (!image) return;
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d')!.putImageData(image, 0, 0);
  };
</script>

<nav bind:this={nav} aria-label="Cores" {@attach sideways}>
  {#each groups as group (group.name)}
    <section aria-label={group.name || undefined}>
      <h2>{group.name}</h2>
      <ul>
        {#each group.items as { id, name } (id)}
          <li>
            <button class="mount" aria-pressed={(editor.doc.look ?? '') === id} onclick={() => editor.chooseCore(id || null)}>
              <span class="window"><canvas {@attach paint(editor.thumbs[id])} aria-hidden="true"></canvas></span>
              <span class="name {id}">{name}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</nav>

<style>
  nav { grid-area: cores; display: flex; gap: 22px; padding: 0 16px; scroll-padding: 16px; background: var(--card); overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; scrollbar-color: var(--panel) transparent; }
  h2 { position: sticky; left: 0; width: max-content; min-height: 20px; font-size: 13px; line-height: 20px; font-weight: 600; color: var(--lit); }
  ul { display: flex; gap: 10px; padding: 7px 0 14px; width: max-content; }
  /* Each core is a slide in a card mount. */
  .mount {
    display: grid; gap: 4px; width: 124px; padding: 9px 9px 5px; border: 0; border-radius: var(--radius); background: #b4b4b4;
    transition: transform 140ms ease-out, background 140ms ease-out;
  }
  .mount:hover { background: var(--raised); }
  .mount[aria-pressed='true'] { background: var(--lit); transform: translateY(-5px); box-shadow: 0 5px 0 rgb(0 0 0 / 0.28); }
  .window { display: block; height: 70px; border-radius: 2px; overflow: hidden; background: #5c5c5c; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3); }
  canvas { display: block; width: 100%; height: 100%; object-fit: cover; }
  .name { height: 24px; line-height: 24px; font-size: 14px; font-weight: 550; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .gossamer { font: 400 21px/24px Parisienne, cursive; }
  .moonlit { font: 400 17px/24px 'Poiret One', sans-serif; }
  .opal { font: 400 21px/24px Megrim, sans-serif; }
  .mist { font: 400 15px/24px 'Julius Sans One', sans-serif; }
  .reverie { font: 400 21px/24px 'Cormorant Upright', serif; }
  .sunfaded { font: 400 14px/24px Shrikhand, serif; }
  .home-movie { font: 400 14px/24px 'Special Elite', monospace; }
  .instant { font: 400 19px/24px 'Gochi Hand', cursive; }
  .flip-phone { font: 400 14px/24px Silkscreen, monospace; }
  .aero { font: 400 16px/24px Comfortaa, sans-serif; }
  .liminal { font: 400 15px/26px Overpass, sans-serif; }
  .soft-grunge { font: 400 11px/24px 'Rock Salt', cursive; }
  .tintype { font: 400 15px/24px 'Rye', serif; }
  .siren { font: 400 25px/24px 'Tangerine', cursive; }
  .cottage { font: 400 23px/24px 'Amatic SC', cursive; }
  .golden-hour { font: 400 18px/24px 'Yellowtail', cursive; }
  .neon-night { font: 400 17px/24px 'Tilt Neon', sans-serif; }
  .academia { font: 400 18px/24px 'IM Fell English SC', serif; }
  .coquette { font: 400 22px/24px 'Pinyon Script', cursive; }
  .noir { font: 400 18px/24px 'Limelight', serif; }
  .gothic { font: 400 21px/24px 'Pirata One', serif; }
  .afterparty { font: 400 14px/24px 'Permanent Marker', cursive; }
  .dreamcore { font: 400 19px/24px 'Chicle', serif; }
  .vaporwave { font: 400 12px/24px 'Syncopate', sans-serif; }
  .arcade { font: 400 12px/24px 'Press Start 2P', monospace; }
  .infrared { font: 400 14px/24px 'Major Mono Display', monospace; }
  .halo { font-family: Italiana, serif; font-size: 21px; font-weight: 400; }
  .disposable { font-family: 'Lilita One', sans-serif; font-size: 16px; font-weight: 400; }
  .camcorder { font-family: VT323, monospace; font-size: 21px; font-weight: 400; }
  .digicam { font-family: Michroma, sans-serif; font-size: 12px; font-weight: 400; }

  @media (max-width: 860px) {
    nav { gap: 16px; padding: 0 12px; }
    ul { padding: 6px 0 8px; gap: 8px; }
    .mount { width: 98px; padding: 6px 6px 2px; }
    .window { height: 46px; }
    .disposable { font-size: 14px; }
    .digicam { font-size: 11px; }
    .sunfaded, .home-movie { font-size: 12px; }
    .flip-phone { font-size: 11px; }
    .soft-grunge { font-size: 9px; }
    .afterparty, .infrared { font-size: 12px; }
    .vaporwave { font-size: 10px; }
    .arcade { font-size: 10px; }
    .academia, .golden-hour { font-size: 16px; }
    .neon-night { font-size: 15px; }
  }
</style>
