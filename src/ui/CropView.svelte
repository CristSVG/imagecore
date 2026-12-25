<script lang="ts">
  import { onMount } from 'svelte';
  import { noCrop, turnedSize, type Crop } from '../document/crop';
  import { drawPhoto, scalePhoto, type Photo } from '../document/photo';
  import { fitWithin } from '../engine/tiles';
  import type { Editor } from './editor.svelte';
  import Slider from './Slider.svelte';

  let { editor, photo }: { editor: Editor; photo: Photo } = $props();

  const shapes = [
    { name: 'Free', ratio: 0 }, { name: 'Original', ratio: -1 }, { name: 'Square', ratio: 1 },
    { name: '4:5', ratio: 4 / 5 }, { name: '2:3', ratio: 2 / 3 }, { name: '9:16', ratio: 9 / 16 },
    { name: '5:4', ratio: 5 / 4 }, { name: '3:2', ratio: 3 / 2 }, { name: '16:9', ratio: 16 / 9 },
  ];
  const handles = [
    { id: 'nw', x: 0, y: 0, name: 'Top left' }, { id: 'ne', x: 1, y: 0, name: 'Top right' },
    { id: 'sw', x: 0, y: 1, name: 'Bottom left' }, { id: 'se', x: 1, y: 1, name: 'Bottom right' },
  ];
  const MIN = 0.05;

  // svelte-ignore state_referenced_locally
  let crop = $state<Crop>($state.snapshot(editor.doc.crop));
  let shape = $state(0);
  let boxW = $state(0);
  let boxH = $state(0);
  let canvas: HTMLCanvasElement;
  let small = $state.raw<HTMLCanvasElement | null>(null);

  onMount(() => {
    const { w, h } = fitWithin(photo.w, photo.h, 1400);
    small = scalePhoto(photo.image, w, h);
  });

  const turned = $derived(turnedSize(crop, photo.w, photo.h));
  const fit = $derived(Math.min((boxW - 48) / turned.w, (boxH - 48) / turned.h));
  const w = $derived(Math.max(1, turned.w * fit));
  const h = $derived(Math.max(1, turned.h * fit));

  $effect(() => {
    if (!small || boxW < 50) return;
    const k = Math.min(window.devicePixelRatio, 2);
    const drawn = drawPhoto(small, { ...noCrop(), turns: crop.turns, flip: crop.flip, angle: crop.angle }, Math.round(w * k), Math.round(h * k));
    canvas.width = drawn.width;
    canvas.height = drawn.height;
    canvas.getContext('2d')!.drawImage(drawn, 0, 0);
  });

  /** Width over height the crop must keep, in 0..1 units of the turned photo; 0 when free. */
  const locked = $derived.by(() => {
    const { ratio } = shapes[shape];
    if (!ratio) return 0;
    return (ratio < 0 ? 1 : (ratio * turned.h) / turned.w);
  });

  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

  /** The largest crop of the chosen shape, kept around the same center. */
  function fillShape() {
    if (!locked) return;
    const cw = Math.min(1, locked), ch = Math.min(1, 1 / locked);
    const cx = crop.x + crop.w / 2, cy = crop.y + crop.h / 2;
    Object.assign(crop, { w: cw, h: ch, x: clamp(cx - cw / 2, 0, 1 - cw), y: clamp(cy - ch / 2, 0, 1 - ch) });
  }

  function move(dx: number, dy: number, from = crop) {
    crop.x = clamp(from.x + dx, 0, 1 - from.w);
    crop.y = clamp(from.y + dy, 0, 1 - from.h);
  }

  /** Moves one corner while the opposite corner stays put. */
  function resize(corner: { x: number; y: number }, dx: number, dy: number, from = crop) {
    const ax = corner.x ? from.x : from.x + from.w, ay = corner.y ? from.y : from.y + from.h;
    const roomX = corner.x ? 1 - ax : ax, roomY = corner.y ? 1 - ay : ay;
    let cw = clamp(from.w + (corner.x ? dx : -dx), MIN, roomX);
    let ch = clamp(from.h + (corner.y ? dy : -dy), MIN, roomY);
    if (locked) {
      cw = Math.min(Math.max(cw, ch * locked), roomX, roomY * locked);
      ch = cw / locked;
    }
    Object.assign(crop, { w: cw, h: ch, x: corner.x ? ax : ax - cw, y: corner.y ? ay : ay - ch });
  }

  let drag: { corner: { x: number; y: number } | null; px: number; py: number; from: Crop } | null = null;
  function start(e: PointerEvent, corner: { x: number; y: number } | null) {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag = { corner, px: e.clientX, py: e.clientY, from: $state.snapshot(crop) };
  }
  function onpointermove(e: PointerEvent) {
    if (!drag) return;
    const dx = (e.clientX - drag.px) / w, dy = (e.clientY - drag.py) / h;
    if (drag.corner) resize(drag.corner, dx, dy, drag.from);
    else move(dx, dy, drag.from);
  }
  const end = () => (drag = null);

  function onkey(e: KeyboardEvent, corner: { x: number; y: number } | null) {
    const step = e.shiftKey ? 0.05 : 0.01;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    if (corner) resize(corner, d[0], d[1]);
    else move(d[0], d[1]);
  }

  /** Turns the photo, and the crop with it so it holds the same part. */
  function turn(by: 1 | -1) {
    const { x, y, w: cw, h: ch } = crop;
    // A mirrored photo is turned before it is mirrored, so its quarter turn runs the other way.
    crop.turns = (crop.turns + (crop.flip ? -by : by) + 4) % 4;
    Object.assign(crop, by === 1 ? { x: 1 - y - ch, y: x, w: ch, h: cw } : { x: y, y: 1 - x - cw, w: ch, h: cw });
    if (shape > 1) fillShape();
  }
  function flip() {
    crop.flip = !crop.flip;
    crop.angle = -crop.angle || 0;
    crop.x = 1 - crop.x - crop.w;
  }
  function reset() {
    crop = noCrop();
    shape = 0;
  }
  const cancel = () => (editor.cropping = false);
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') cancel(); }} />

<div class="area" bind:clientWidth={boxW} bind:clientHeight={boxH}>
  <div class="photo" style="width:{w}px; height:{h}px">
    <canvas bind:this={canvas}>Photo being cropped</canvas>
    <div class="shade">
      <div
        class="cut" role="group" aria-label="Kept part of the photo"
        style="left:{crop.x * 100}%; top:{crop.y * 100}%; width:{crop.w * 100}%; height:{crop.h * 100}%"
      ></div>
    </div>
    <div class="box" style="left:{crop.x * 100}%; top:{crop.y * 100}%; width:{crop.w * 100}%; height:{crop.h * 100}%">
      <button
        class="move" aria-label="Move crop with the arrow keys"
        onpointerdown={(e) => start(e, null)} {onpointermove} onpointerup={end} onpointercancel={end} onkeydown={(e) => onkey(e, null)}
      ></button>
      {#each handles as c (c.id)}
        <button
          class="handle {c.id}" aria-label="{c.name} corner, resize with the arrow keys" style="left:{c.x * 100}%; top:{c.y * 100}%"
          onpointerdown={(e) => start(e, c)} {onpointermove} onpointerup={end} onpointercancel={end} onkeydown={(e) => onkey(e, c)}
        ></button>
      {/each}
    </div>
  </div>
</div>

<aside aria-label="Crop">
  <div class="head">
    <h2>Crop</h2>
    <button class="button" onclick={reset}>Reset</button>
  </div>
  <div class="shapes" role="group" aria-label="Shape">
    {#each shapes as s, i (s.name)}
      <button class="button" aria-pressed={shape === i} onclick={() => { shape = i; fillShape(); }}>{s.name}</button>
    {/each}
  </div>
  <Slider label="Straighten" value={crop.angle} min={-30} max={30} base={0} digits={1} onchange={(v) => (crop.angle = v)} oncommit={() => {}} />
  <div class="turns">
    <button class="button outlined" onclick={() => turn(-1)}>Turn left</button>
    <button class="button outlined" onclick={() => turn(1)}>Turn right</button>
    <button class="button outlined" aria-pressed={crop.flip} onclick={flip}>Mirror</button>
  </div>
  <div class="actions">
    <button class="button outlined" onclick={cancel}>Cancel</button>
    <button class="button primary" onclick={() => editor.applyCrop($state.snapshot(crop))}>Apply crop</button>
  </div>
</aside>

<style>
  .area { grid-row: 2 / -1; grid-column: 1; position: relative; z-index: 1; display: grid; place-items: center; overflow: hidden; background: var(--card); touch-action: none; user-select: none; -webkit-user-select: none; }
  .photo { position: relative; }
  canvas { display: block; width: 100%; height: 100%; }
  .shade { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .cut { position: absolute; box-shadow: 0 0 0 4000px rgb(70 70 70 / 0.72); }
  .box { position: absolute; outline: 1px solid var(--lit); box-shadow: 0 0 0 2px rgb(0 0 0 / 0.3); }
  .move {
    position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; cursor: move; touch-action: none;
    background:
      linear-gradient(to right, transparent calc(33.33% - 1px), rgb(255 255 255 / 0.45) 33.33%, transparent 33.34%, transparent calc(66.66% - 1px), rgb(255 255 255 / 0.45) 66.66%, transparent 66.67%),
      linear-gradient(to bottom, transparent calc(33.33% - 1px), rgb(255 255 255 / 0.45) 33.33%, transparent 33.34%, transparent calc(66.66% - 1px), rgb(255 255 255 / 0.45) 66.66%, transparent 66.67%);
  }
  .handle { position: absolute; width: 44px; height: 44px; margin: -22px; padding: 0; border: 0; background: none; touch-action: none; }
  .handle::after { content: ''; position: absolute; inset: 14px; border-radius: 3px; background: var(--lit); box-shadow: 0 0 0 1px var(--ink); }
  .nw, .se { cursor: nwse-resize; }
  .ne, .sw { cursor: nesw-resize; }

  aside { grid-area: panel; z-index: 1; overflow-y: auto; padding: 16px; background: var(--panel); display: flex; flex-direction: column; gap: 14px; }
  .head { display: flex; align-items: center; justify-content: space-between; margin-right: -8px; }
  h2 { font-size: 20px; font-weight: 650; letter-spacing: -0.015em; }
  .shapes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
  .shapes .button { padding: 0 6px; background: var(--raised); }
  .shapes .button[aria-pressed='true'] { background: var(--ink); color: var(--lit); }
  .turns { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .turns .button { padding: 0 4px; }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 4px; }

  @media (max-width: 860px) {
    .area { grid-row: 2 / 4; }
    aside { padding: 8px 16px 0; gap: 8px; }
    .shapes { display: flex; margin: 0 -16px; padding: 4px 16px; overflow-x: auto; flex: none; scrollbar-width: none; }
    .shapes .button { flex: none; padding: 0 16px; }
    .actions { position: sticky; bottom: 0; margin-top: auto; padding: 8px 0 12px; background: var(--panel); }
  }
</style>
