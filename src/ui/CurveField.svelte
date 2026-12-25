<script lang="ts">
  import { formatCurve, parseCurve, sampleCurve, type Point } from '../effects/curve';

  type Props = { label: string; value: string; base: string; onchange: (value: string) => void; oncommit: () => void };
  let { label, value, base, onchange, oncommit }: Props = $props();

  const MAX_POINTS = 16, GAP = 0.02;
  let box: HTMLElement;
  let held = -1;
  let lastTap = { index: -1, time: 0 };
  const points = $derived(parseCurve(value));
  const path = $derived(sampleCurve(points, 65).map((y, i) => `${i ? 'L' : 'M'}${(i / 64) * 100} ${(1 - y) * 100}`).join(''));

  const put = (next: Point[]) => onchange(formatCurve(next));
  const limit = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

  function move(index: number, x: number, y: number) {
    const low = index ? points[index - 1].x + GAP : 0;
    const high = index < points.length - 1 ? points[index + 1].x - GAP : 1;
    put(points.map((p, i) => (i === index ? { x: limit(x, low, high), y: limit(y, 0, 1) } : p)));
  }
  function remove(index: number) {
    if (points.length <= 2) return;
    put(points.filter((_, i) => i !== index));
    oncommit();
  }

  const at = (e: PointerEvent) => {
    const r = box.getBoundingClientRect();
    return { x: limit((e.clientX - r.left) / r.width, 0, 1), y: limit(1 - (e.clientY - r.top) / r.height, 0, 1), w: r.width, h: r.height };
  };

  function onpointerdown(e: PointerEvent) {
    if (e.button) return;
    const { x, y, w, h } = at(e);
    const near = points.map((p, i) => ({ i, d: Math.hypot((p.x - x) * w, (p.y - y) * h) })).sort((a, b) => a.d - b.d)[0];
    if (near.d < (e.pointerType === 'mouse' ? 12 : 24)) {
      if (lastTap.index === near.i && e.timeStamp - lastTap.time < 350) {
        lastTap.index = -1;
        return remove(near.i);
      }
      held = near.i;
    } else {
      const next = points.findIndex((p) => p.x > x);
      const index = next < 0 ? points.length : next;
      const clear = (index === 0 || x - points[index - 1].x >= GAP) && (index === points.length || points[index].x - x >= GAP);
      if (points.length >= MAX_POINTS || !clear) return;
      put([...points.slice(0, index), { x, y }, ...points.slice(index)]);
      held = index;
    }
    lastTap = { index: held, time: e.timeStamp };
    box.setPointerCapture(e.pointerId);
  }
  function onpointermove(e: PointerEvent) {
    if (held < 0) return;
    const { x, y } = at(e);
    move(held, x, y);
  }
  function release() {
    if (held < 0) return;
    held = -1;
    oncommit();
  }

  function onkeydown(e: KeyboardEvent, index: number) {
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key] ?? [0, 0];
    if (e.key === 'Delete' || e.key === 'Backspace') remove(index);
    else if (!dx && !dy) return;
    else {
      move(index, points[index].x + dx * 0.02, points[index].y + dy * 0.02);
      oncommit();
    }
    e.preventDefault();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="curve" bind:this={box} {onpointerdown} {onpointermove} onpointerup={release} onpointercancel={release}>
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path class="grid" d="M25 0V100M50 0V100M75 0V100M0 25H100M0 50H100M0 75H100M0 100L100 0" />
    <path class="line-of-curve" d={path} />
  </svg>
  {#each points as p, i (i)}
    <button
      class="point" style="left:{p.x * 100}%; top:{(1 - p.y) * 100}%"
      aria-label="{label}, point {i + 1} of {points.length}: {Math.round(p.x * 100)} becomes {Math.round(p.y * 100)}"
      onkeydown={(e) => onkeydown(e, i)}
    ></button>
  {/each}
</div>
<div class="line">
  <span class="hint">Tap to add a point, double-tap one to remove it.</span>
  {#if value !== base}<button class="button" aria-label="Reset {label}" onclick={() => { onchange(base); oncommit(); }}>Reset</button>{/if}
</div>

<style>
  .curve { position: relative; justify-self: center; width: min(100%, 260px); aspect-ratio: 1; margin: 6px 0; border: 1px solid #7a7a7a; background: var(--raised); cursor: crosshair; touch-action: none; user-select: none; -webkit-user-select: none; }
  svg { display: block; width: 100%; height: 100%; }
  path { fill: none; vector-effect: non-scaling-stroke; }
  .grid { stroke: var(--line); stroke-width: 1; }
  .line-of-curve { stroke: var(--ink); stroke-width: 2; }
  .point { position: absolute; width: 14px; height: 14px; margin: -7px; padding: 0; border: 1px solid var(--ink); border-radius: 50%; background: var(--lit); pointer-events: none; }
  /* Short enough to see whole in the small panel of a phone. */
  @media (max-width: 860px) { .curve { width: 100%; height: 150px; aspect-ratio: auto; } }
  @media (pointer: coarse) { .point { width: 20px; height: 20px; margin: -10px; } }
</style>
