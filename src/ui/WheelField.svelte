<script lang="ts">
  import { formatWheel, parseWheel } from '../document/values';

  type Props = { label: string; value: string; base: string; onchange: (value: string) => void; oncommit: () => void };
  let { label, value, base, onchange, oncommit }: Props = $props();

  let wheel: HTMLElement;
  let held = false;
  const point = $derived(parseWheel(value));
  const strength = $derived(Math.round(Math.hypot(...point) * 100));

  function follow(e: PointerEvent) {
    if (!held) return;
    const r = wheel.getBoundingClientRect();
    onchange(formatWheel(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1));
  }
  function release() {
    if (!held) return;
    held = false;
    oncommit();
  }
  function onkeydown(e: KeyboardEvent) {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    onchange(formatWheel(point[0] + step[0] * 0.04, point[1] + step[1] * 0.04));
    oncommit();
  }
</script>

<div class="head">
  <span>{label}</span>
  {#if value !== base}<button class="button" aria-label="Reset {label}" onclick={() => { onchange(base); oncommit(); }}>Reset</button>{/if}
</div>
<!-- A wheel has two directions, which no single native control has; arrow keys move the point. -->
<button
  class="wheel" bind:this={wheel} aria-label="{label}, strength {strength}. Arrow keys move the point." {onkeydown}
  onpointerdown={(e) => { if (e.button) return; held = true; wheel.setPointerCapture(e.pointerId); follow(e); }}
  onpointermove={follow} onpointerup={release} onpointercancel={release}
>
  <span class="point" style="left:{50 + point[0] * 50}%; top:{50 + point[1] * 50}%"></span>
</button>

<style>
  .head { display: flex; align-items: center; justify-content: space-between; min-height: 36px; }
  /* The one place the interface has color: it names the direction each side of the wheel pushes. */
  .wheel {
    position: relative; justify-self: center; width: 168px; aspect-ratio: 1; margin-bottom: 6px; padding: 0; border: 1px solid #7a7a7a; border-radius: 50%; cursor: crosshair; touch-action: none;
    background: radial-gradient(closest-side, #c0c0c0 8%, transparent), conic-gradient(#d66, #cc6, #6c6, #6cc, #77d, #c6c, #d66);
  }
  .point { position: absolute; width: 16px; height: 16px; margin: -8px; border: 1px solid var(--ink); border-radius: 50%; background: var(--lit); pointer-events: none; }
  @media (pointer: coarse) { .point { width: 22px; height: 22px; margin: -11px; } }
</style>
