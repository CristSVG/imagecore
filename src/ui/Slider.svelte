<script lang="ts">
  import LockButton from './LockButton.svelte';

  type Props = {
    label: string; value: number; min: number; max: number; base: number;
    show?: number; digits?: number;
    /** Adds a lock that keeps Surprise me from moving this slider. */
    lock?: { on: boolean; toggle: () => void };
    onchange: (value: number) => void; oncommit: () => void;
  };
  let { label, value, min, max, base, show = 1, digits = 0, lock, onchange, oncommit }: Props = $props();

  const id = $props.id();
  const step = $derived(10 ** -digits);
  const shown = $derived(Number((value * show).toFixed(digits)));
  const at = (v: number) => ((v - min) / (max - min)) * 100;
  const changed = $derived(Math.abs(value - base) > (max - min) * 0.0005);

  function type(e: Event & { currentTarget: HTMLInputElement }) {
    const typed = e.currentTarget.valueAsNumber;
    if (Number.isFinite(typed)) onchange(Math.min(max, Math.max(min, typed / show)));
    e.currentTarget.value = String(shown);
    oncommit();
  }
  function reset() {
    onchange(base);
    oncommit();
  }
</script>

<div class="slider">
  <span class="head">
    <label for={id}>{label}</label>
    {#if lock}<LockButton {label} on={lock.on} toggle={lock.toggle} />{/if}
  </span>
  {#if changed}
    <button class="reset" aria-label="Reset {label}" title="Reset" onclick={reset}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 2v3.5H6M2.8 5.2A5 5 0 1 1 2 8" /></svg>
    </button>
  {/if}
  <input class="number" type="number" aria-label="{label} value" min={+(min * show).toFixed(digits)} max={+(max * show).toFixed(digits)} {step} value={shown} onchange={type} />
  <input
    {id} class="range" type="range" min={0} max={1000} step={1} value={at(value) * 10}
    aria-valuetext={String(shown)}
    style="--from:{Math.min(at(base), at(value))}%; --to:{Math.max(at(base), at(value))}%"
    oninput={(e) => onchange(min + (e.currentTarget.valueAsNumber / 1000) * (max - min))}
    onchange={oncommit} ondblclick={reset}
  />
</div>

<style>
  .slider { display: grid; grid-template-columns: 1fr auto 58px; align-items: center; column-gap: 4px; }
  .head { grid-column: 1; display: flex; align-items: center; gap: 2px; }
  .reset { grid-column: 2; display: grid; place-items: center; width: 26px; height: 26px; border: 0; border-radius: var(--radius); background: none; color: var(--ink-soft); }
  .reset:hover { background: var(--lit); }
  .number {
    grid-column: 3; width: 58px; height: 26px; padding: 0 4px; border: 1px solid transparent; border-radius: var(--radius); background: none;
    text-align: right; font-variant-numeric: tabular-nums; appearance: textfield; -moz-appearance: textfield;
  }
  .number::-webkit-inner-spin-button { display: none; }
  .number:hover, .number:focus { border-color: #7a7a7a; background: var(--lit); }

  .range { grid-column: 1 / -1; width: 100%; height: 26px; margin: 0; background: none; appearance: none; -webkit-appearance: none; cursor: pointer; touch-action: pan-y; }
  .range::-webkit-slider-runnable-track {
    height: 4px; border-radius: 2px;
    background: linear-gradient(to right, #7d7d7d var(--from), var(--ink) var(--from) var(--to), #7d7d7d var(--to));
  }
  .range::-moz-range-track {
    height: 4px; border-radius: 2px;
    background: linear-gradient(to right, #7d7d7d var(--from), var(--ink) var(--from) var(--to), #7d7d7d var(--to));
  }
  .range::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 20px; margin-top: -8px; border: 1px solid var(--ink); border-radius: 3px; background: var(--lit); }
  .range::-moz-range-thumb { width: 12px; height: 20px; border: 1px solid var(--ink); border-radius: 3px; background: var(--lit); }
  .range:focus-visible { outline-offset: 0; box-shadow: none; }

  @media (pointer: coarse) {
    .range { height: 38px; }
    .range::-webkit-slider-thumb { width: 18px; height: 28px; margin-top: -12px; }
    .range::-moz-range-thumb { width: 18px; height: 28px; }
    .number { font-size: 16px; height: 34px; }
    .reset { width: 38px; height: 34px; }
  }
</style>
