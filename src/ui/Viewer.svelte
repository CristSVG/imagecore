<script lang="ts">
  import { onMount } from 'svelte';
  import type { Editor } from './editor.svelte';

  let { editor, dragging, onopen }: { editor: Editor; dragging: boolean; onopen: () => void } = $props();

  let canvas: HTMLCanvasElement;
  let boxW = $state(0);
  let boxH = $state(0);
  let zoom = $state(1);
  let pan = $state({ x: 0, y: 0 });

  onMount(() => editor.attach(canvas));

  /** On a narrow screen the tools get their own strip under the photo instead of covering it. */
  const strip = $derived(boxW < 600 ? 52 : 0);
  const fit = $derived(editor.size.w ? Math.min((boxW - 32) / editor.size.w, (boxH - 32 - strip) / editor.size.h, 1.5) : 1);
  const w = $derived(Math.max(0, editor.size.w * fit * zoom));
  const h = $derived(Math.max(0, editor.size.h * fit * zoom));

  $effect(() => {
    void editor.photo;
    zoom = 1;
    pan = { x: 0, y: 0 };
  });

  function limitPan(x: number, y: number) {
    const mx = Math.max(0, (w - boxW) / 2 + 32);
    const my = Math.max(0, (h - boxH) / 2 + 32);
    pan = zoom <= 1 ? { x: 0, y: 0 } : { x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
  }

  /** Zooms while keeping the point under (cx, cy) still. */
  function zoomAt(next: number, cx = boxW / 2, cy = (boxH - strip) / 2) {
    next = Math.min(8, Math.max(1, next));
    const k = next / zoom;
    const dx = cx - boxW / 2, dy = cy - (boxH - strip) / 2;
    zoom = next;
    limitPan(dx - (dx - pan.x) * k, dy - (dy - pan.y) * k);
  }

  const layout = $derived(editor.size);
  /** While a mask is shown, one finger or the mouse places it; two fingers still zoom. */
  const places = $derived(!!editor.shownMask && editor.shownMask.type !== 'light');
  const brushing = $derived(editor.shownMask?.type === 'brush');
  const ring = $derived(editor.brush.size * 2 * Math.min(editor.photoSize.w, editor.photoSize.h) * fit * zoom);
  let placing = false;
  /** The mask before this touch, to put back when the touch turns out to be a pinch. */
  let before = '';
  let cursor = $state<{ x: number; y: number } | null>(null);
  function place(e: PointerEvent, first = false) {
    const r = canvas.getBoundingClientRect();
    const x = (((e.clientX - r.left) / r.width) * layout.w - layout.x) / editor.photoSize.w;
    const y = (((e.clientY - r.top) / r.height) * layout.h - layout.y) / editor.photoSize.h;
    if (brushing) editor.paint(x, y, first);
    else editor.placeMask(x, y);
  }

  let area: HTMLElement;
  const pointers = new Map<number, { x: number; y: number }>();
  const local = (e: PointerEvent | WheelEvent) => {
    const r = area.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function onpointerdown(e: PointerEvent) {
    if (!editor.photo || (e.target as Element).closest('button, [role=slider]')) return;
    area.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    if (placing && pointers.size > 1) {
      Object.assign(editor.shownMask!.params, JSON.parse(before));
      placing = false;
    } else if (places && pointers.size === 1 && e.button === 0) {
      placing = true;
      before = JSON.stringify(editor.shownMask!.params);
      place(e, true);
    }
  }
  function onpointermove(e: PointerEvent) {
    cursor = brushing && e.pointerType === 'mouse' ? local(e) : null;
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const now = local(e);
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const from = Math.hypot(last.x - other.x, last.y - other.y);
      const to = Math.hypot(now.x - other.x, now.y - other.y);
      zoomAt(zoom * (to / Math.max(from, 1)), (now.x + other.x) / 2, (now.y + other.y) / 2);
    } else if (placing) place(e);
    else limitPan(pan.x + now.x - last.x, pan.y + now.y - last.y);
    pointers.set(e.pointerId, now);
  }
  function endPointer(e: PointerEvent) {
    pointers.delete(e.pointerId);
    if (placing && !pointers.size) { placing = false; editor.commit(); }
  }

  /** Svelte's wheel handlers are passive; zooming must stop the page from scrolling. */
  function wheel(node: HTMLElement) {
    const handler = (e: WheelEvent) => {
      if (!editor.photo) return;
      e.preventDefault();
      const p = local(e);
      zoomAt(zoom * Math.exp(-e.deltaY * 0.0022), p.x, p.y);
    };
    node.addEventListener('wheel', handler, { passive: false });
    return () => node.removeEventListener('wheel', handler);
  }

  let splitting = false;
  const moveSplit = (value: number) => (editor.split = Math.min(1, Math.max(0, value)));
  function dragSplit(e: PointerEvent) {
    if (!splitting) return;
    const r = canvas.getBoundingClientRect();
    moveSplit((e.clientX - r.left) / r.width);
  }
  function splitKey(e: KeyboardEvent) {
    const step = { ArrowLeft: -0.02, ArrowDown: -0.02, ArrowRight: 0.02, ArrowUp: 0.02 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    moveSplit(editor.split + step);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<main
  bind:this={area} bind:clientWidth={boxW} bind:clientHeight={boxH} {@attach wheel}
  inert={editor.cropping} class={{ dragging, zoomed: zoom > 1, places }}
  {onpointerdown} {onpointermove} onpointerup={endPointer} onpointercancel={endPointer} onpointerleave={() => (cursor = null)}
>
  <div class="stage" hidden={!editor.photo} style="width:{w}px; height:{h}px; transform:translate(calc(-50% + {pan.x}px), calc(-50% + {pan.y - strip / 2}px))">
    <canvas bind:this={canvas}>{editor.comparing ? 'Original photo' : 'Edited photo'}</canvas>
    {#if editor.shownMask && 'x' in editor.shownMask.params && !editor.comparing}
      <span class="spot" style="left:{((layout.x + Number(editor.shownMask.params.x) * editor.photoSize.w) / layout.w) * 100}%; top:{((layout.y + Number(editor.shownMask.params.y) * editor.photoSize.h) / layout.h) * 100}%"></span>
    {/if}
    {#if editor.splitOn && !editor.comparing}
      <div
        class="divider" role="slider" tabindex="0" aria-label="Split position, original on the left"
        aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(editor.split * 100)}
        style="left:{editor.split * 100}%"
        onpointerdown={(e) => { splitting = true; e.currentTarget.setPointerCapture(e.pointerId); }}
        onpointermove={dragSplit} onpointerup={() => (splitting = false)} onpointercancel={() => (splitting = false)}
        onkeydown={splitKey}
      ></div>
    {/if}
  </div>

  {#if cursor && brushing}
    <span class="ring" style="left:{cursor.x}px; top:{cursor.y}px; width:{ring}px; height:{ring}px"></span>
  {/if}

  {#if !editor.photo}
    <!-- The sample photo in strips, each in a different core. -->
    <picture class="backdrop">
      <source media="(max-aspect-ratio: 1/1)" srcset="./start-tall.webp" />
      <img src="./start-wide.webp" alt="" draggable="false" />
    </picture>
  {/if}

  {#if editor.unsupported}
    <div class="intro">
      <h2>This browser cannot run Imagecore</h2>
      <p>It needs WebGL2. Update your browser, or turn on graphics acceleration in its settings and reload.</p>
    </div>
  {:else if !editor.photo}
    <div class="intro">
      <h2>Start with a photo</h2>
      <p>Open, paste or drop one, pick a core, then change as much of it as you like. Photos stay on your device.</p>
      <div class="actions">
        {#if editor.last}<button class="button primary" onclick={() => editor.resume()} disabled={editor.opening}>Continue last photo</button>{/if}
        <button class={['button', editor.last ? 'outlined' : 'primary']} onclick={onopen} disabled={editor.opening}>{editor.opening ? 'Opening' : 'Open a photo'}</button>
        <button class="button outlined" onclick={() => editor.openSample()} disabled={editor.opening}>Try it on a cat</button>
      </div>
      {#if editor.last}
        <p class="kept">"{editor.last.photo.name}" is kept in this browser. <button class="button" onclick={() => editor.forget()}>Forget it</button></p>
      {/if}
    </div>
  {:else}
    <div class="tools">
      <button
        class="button" aria-pressed={editor.comparing} title="Hold to see the original (hold C)"
        onpointerdown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); editor.comparing = true; }}
        onpointerup={() => (editor.comparing = false)} onpointercancel={() => (editor.comparing = false)}
        onkeydown={(e) => (e.key === ' ' || e.key === 'Enter') && (editor.comparing = true)}
        onkeyup={() => (editor.comparing = false)}
        oncontextmenu={(e) => e.preventDefault()}
      >Compare</button>
      <button class="button" aria-pressed={editor.splitOn} title="Original and edit side by side (S)" onclick={() => (editor.splitOn = !editor.splitOn)}>Split</button>
      {#if zoom > 1}<button class="button" onclick={() => zoomAt(1)}>Fit</button>{/if}
      <button class="button icon" aria-label="Zoom in" disabled={zoom >= 8} onclick={() => zoomAt(zoom * 1.6)}>
        <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 2v12M2 8h12" /></svg>
      </button>
    </div>
  {/if}

  <div class="message" role="status">
    {#if editor.message}<p>{editor.message} <button class="button" onclick={() => (editor.message = '')}>Dismiss</button></p>{/if}
  </div>
</main>

<style>
  main { grid-area: viewer; position: relative; overflow: hidden; background: var(--card); touch-action: none; user-select: none; -webkit-user-select: none; }
  main.dragging { box-shadow: inset 0 0 0 4px var(--lit); }
  main.zoomed { cursor: grab; }
  main.zoomed:active { cursor: grabbing; }
  main.places, main.places:active { cursor: crosshair; }
  .spot { position: absolute; width: 22px; height: 22px; margin: -11px; border: 2px solid var(--lit); border-radius: 50%; box-shadow: 0 0 0 1px var(--ink), inset 0 0 0 1px var(--ink); pointer-events: none; }
  .ring { position: absolute; translate: -50% -50%; border: 1px solid var(--lit); border-radius: 50%; box-shadow: 0 0 0 1px var(--ink); pointer-events: none; }
  .stage { position: absolute; left: 50%; top: 50%; }
  .stage[hidden] { display: none; }
  canvas { display: block; width: 100%; height: 100%; }
  .divider { position: absolute; top: 0; bottom: 0; width: 44px; margin-left: -22px; cursor: ew-resize; touch-action: none; }
  .divider::before { content: ''; position: absolute; inset: 0 21px; background: var(--lit); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35); }
  .divider::after {
    content: ''; position: absolute; left: 12px; top: 50%; width: 20px; height: 32px; margin-top: -16px;
    border-radius: var(--radius); background: var(--lit); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35);
  }

  .intro { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding: 0 max(24px, 9vw); color: var(--lit); }
  .intro h2 { font-size: clamp(38px, 8vw, 104px); font-weight: 600; font-stretch: 75%; line-height: 0.98; letter-spacing: -0.035em; color: var(--lit); max-width: 11ch; }
  .intro p { margin: 20px 0 28px; font-size: 17px; max-width: 42ch; font-weight: 550; }
  .intro .kept { margin: 16px 0 0; font-size: 14px; }
  /* On the picture the usual dark buttons would sink, so here white is the strong one. */
  .intro .button { color: var(--lit); }
  .intro .button:hover:not(:disabled) { background: rgb(255 255 255 / 0.18); }
  .intro .outlined { border-color: var(--lit); }
  .intro .primary, .intro .primary:hover:not(:disabled) { background: var(--lit); color: var(--ink); }
  .intro .button:disabled { opacity: 0.6; }
  .backdrop { position: absolute; inset: 0; background: #2b2b2b; }
  .backdrop img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .backdrop::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to right, rgb(12 12 12 / 0.8), rgb(12 12 12 / 0.72) max(40%, 580px), rgb(12 12 12 / 0) max(78%, 860px)); }
  @media (max-aspect-ratio: 1/1) {
    .intro { justify-content: flex-end; padding-bottom: max(32px, env(safe-area-inset-bottom)); }
    .backdrop::after { background: linear-gradient(to top, rgb(12 12 12 / 0.88), rgb(12 12 12 / 0.76) 45%, rgb(12 12 12 / 0) 75%); }
  }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  .actions .button { min-height: 44px; padding: 0 20px; }

  .tools { position: absolute; right: 12px; bottom: 12px; display: flex; gap: 2px; padding: 2px; border-radius: 6px; background: var(--panel); }
  .message { position: absolute; left: 12px; right: 12px; top: 12px; display: grid; justify-items: center; pointer-events: none; }
  .message p { pointer-events: auto; display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 16px; background: var(--lit); border-radius: var(--radius); max-width: 640px; }
</style>
