<script lang="ts">
  import { tick } from 'svelte';
  import { effects } from '../effects';
  import { blendModes, blendNames } from '../engine/blend';
  import { createMask, maskTypes, type MaskType } from '../engine/masks';
  import type { Layer, ParamDef, ParamValue } from '../engine/types';
  import type { Editor } from './editor.svelte';
  import LockButton from './LockButton.svelte';
  import ParamField from './ParamField.svelte';
  import Slider from './Slider.svelte';

  type Props = {
    editor: Editor; layer: Layer; index: number;
    /** Where a dragged row would land: a line above or below this one. */
    drop: 'above' | 'below' | null;
    ondrag: (e: PointerEvent, index: number) => void;
  };
  let { editor, layer, index, drop, ondrag }: Props = $props();

  const id = $props.id();
  // Only the starting value matters: a layer that was just added begins open.
  // svelte-ignore state_referenced_locally
  let open = $state(editor.added === layer.key);
  let section = $state('');
  let handle: HTMLButtonElement;
  let row: HTMLElement;

  const def = $derived(effects[layer.effect]);
  const start = $derived(editor.start.layers.find((l) => l.key === layer.key && l.effect === layer.effect));
  const base = (p: ParamDef) => start?.params[p.key] ?? p.def;
  const sections = $derived([...new Set(def.params.flatMap((p) => p.section ?? []))]);
  const active = $derived(section || sections[0]);
  const params = $derived(def.params.filter((p) => !p.section || p.section === active));
  const touched = (name: string) => def.params.some((p) => p.section === name && layer.params[p.key] !== p.def);
  const mask = $derived(layer.mask);
  const maskShown = $derived(editor.maskKey === layer.key);
  const commit = () => editor.commit();

  $effect(() => {
    if (editor.added !== layer.key) return;
    editor.added = '';
    row.scrollIntoView({ block: 'nearest' });
  });

  function chooseMask(type: string) {
    editor.doc.layers[index].mask = type ? createMask(type as MaskType) : null;
    editor.maskKey = type ? layer.key : null;
    commit();
  }
  const hints: Record<MaskType, string> = {
    linear: 'Drag on the photo to place it.',
    radial: 'Drag on the photo to place it.',
    light: 'Red shows where the effect applies.',
    color: 'Tap the photo to pick a color.',
    brush: 'Paint on the photo. Two fingers still zoom.',
  };

  async function onkeydown(e: KeyboardEvent) {
    const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    editor.moveLayer(index, index + by);
    await tick();
    handle.focus();
  }
</script>

<li class={drop} bind:this={row}>
  <div class="row">
    <input
      type="checkbox" aria-label="{def.name} on" checked={layer.on}
      onchange={(e) => { editor.doc.layers[index].on = e.currentTarget.checked; commit(); }}
    />
    <button class={['name', { off: !layer.on }]} aria-expanded={open} aria-controls="{id}-body" onclick={() => { open = !open; if (!open && maskShown) editor.maskKey = null; }}>
      {def.name}
      <svg class={{ open }} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg>
    </button>
    {#if !def.overlay && !def.frame}
      <LockButton label={def.name} on={editor.lockedLayers.has(layer.key)} toggle={() => { if (!editor.lockedLayers.delete(layer.key)) editor.lockedLayers.add(layer.key); }} />
    {/if}
    <button bind:this={handle} class="handle" aria-label="Move {def.name}, {index + 1} of {editor.doc.layers.length}" title="Drag to reorder, or use the arrow keys" onpointerdown={(e) => ondrag(e, index)} {onkeydown}>
      <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 4.5h10M2 9.5h10" /></svg>
    </button>
  </div>

  <div class="body" id="{id}-body" hidden={!open}>
    {#if open}
      {#if sections.length}
        <div class="tabs" role="group" aria-label="{def.name} parts">
          {#each sections as name (name)}
            <button class="button" aria-pressed={active === name} onclick={() => (section = name)}>{name}{#if touched(name)}<span class="dot"><span class="visually-hidden">, changed</span></span>{/if}</button>
          {/each}
        </div>
      {/if}
      {#each params as p (p.key)}
        <ParamField {editor} param={p} value={layer.params[p.key]} base={base(p)} owner={def.name} onchange={(v: ParamValue) => editor.setParam(index, p.key, v)} />
      {/each}

      {#if !def.frame}
        <div class="apply">
          <Slider label="Opacity" value={layer.opacity} min={0} max={1} base={start?.opacity ?? 1} show={100} onchange={(v) => (editor.doc.layers[index].opacity = v)} oncommit={commit} />
          <div class="line">
            <label for="{id}-blend">Blend</label>
            <select id="{id}-blend" class="field" value={layer.blend} onchange={(e) => { editor.doc.layers[index].blend = blendModes[e.currentTarget.selectedIndex]; commit(); }}>
              {#each blendModes as mode (mode)}<option value={mode}>{blendNames[mode]}</option>{/each}
            </select>
          </div>
          <div class="line">
            <label for="{id}-mask">Applies to</label>
            <select id="{id}-mask" class="field" value={mask?.type ?? ''} onchange={(e) => chooseMask(e.currentTarget.value)}>
              <option value="">Whole photo</option>
              {#each Object.entries(maskTypes) as [type, { name }] (type)}<option value={type}>{name}</option>{/each}
            </select>
          </div>
          {#if mask}
            <label class="check"><input type="checkbox" checked={maskShown} onchange={(e) => (editor.maskKey = e.currentTarget.checked ? layer.key : null)} />Show area</label>
            {#if maskShown}<p class="hint">{hints[mask.type]}</p>{/if}
            {#each maskTypes[mask.type].params as p (`${mask.type}.${p.key}`)}
              <ParamField {editor} param={p} value={mask.params[p.key]} base={start?.mask?.type === mask.type ? start.mask.params[p.key] : p.def} owner="{def.name} area" onchange={(v: ParamValue) => (editor.doc.layers[index].mask!.params[p.key] = v)} />
            {/each}
            <label class="check"><input type="checkbox" checked={mask.invert} onchange={(e) => { editor.doc.layers[index].mask!.invert = e.currentTarget.checked; commit(); }} />Everywhere else instead</label>
          {/if}
        </div>
      {/if}
      <div class="actions">
        {#if !def.frame}<button class="button outlined" aria-label="Duplicate {def.name}" onclick={() => editor.duplicateLayer(index)}>Duplicate</button>{/if}
        <button class="button outlined" aria-label="Remove {def.name}" onclick={() => { if (maskShown) editor.maskKey = null; editor.removeLayer(index); }}>Remove</button>
      </div>
    {/if}
  </div>
</li>

<style>
  li { position: relative; border-top: 1px solid var(--line); }
  li.above::before, li.below::after { content: ''; position: absolute; left: 0; right: 0; height: 3px; background: var(--ink); }
  li.above::before { top: -2px; }
  li.below::after { bottom: -2px; }
  .row { display: flex; align-items: center; gap: 6px; }
  .name { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: space-between; min-height: 40px; padding: 0 4px; border: 0; background: none; text-align: left; font-weight: 550; }
  .name.off { color: var(--ink-soft); text-decoration: line-through; }
  .handle { display: grid; place-items: center; width: 28px; height: 32px; border: 0; border-radius: var(--radius); background: none; color: #5c5c5c; cursor: grab; touch-action: none; }
  .handle:hover { background: var(--lit); }
  svg { transition: transform 140ms ease-out; }
  svg.open { transform: rotate(180deg); }
  .body { display: grid; gap: 8px; padding: 4px 0 16px 28px; }
  .body[hidden] { display: none; }
  .dot { display: inline-block; width: 5px; height: 5px; margin-left: 5px; border-radius: 50%; background: currentColor; vertical-align: 2px; }
  .apply { display: grid; gap: 8px; margin-top: 4px; padding-top: 8px; border-top: 1px solid var(--line); }
  .actions { display: flex; gap: 8px; margin-top: 4px; }
  .actions .button { flex: 1; }
  @media (pointer: coarse) {
    .name { min-height: 46px; }
    .handle { width: 40px; height: 44px; }
  }
</style>
