<script lang="ts">
  import type { ParamDef, ParamValue } from '../engine/types';
  import BrushField from './BrushField.svelte';
  import CurveField from './CurveField.svelte';
  import type { Editor } from './editor.svelte';
  import Slider from './Slider.svelte';
  import WheelField from './WheelField.svelte';

  type Props = { editor: Editor; param: ParamDef; value: ParamValue; base: ParamValue; owner: string; onchange: (value: ParamValue) => void };
  let { editor, param: p, value, base, owner, onchange }: Props = $props();

  const id = $props.id();
  let picker = $state<HTMLInputElement>();
  const commit = () => editor.commit();
  const finish = (v: ParamValue) => { onchange(v); commit(); };

  async function load(file: File | undefined, read: (file: File) => Promise<string | null>) {
    const id = file && await read(file);
    if (id) finish(id);
  }
</script>

{#if p.type === 'range'}
  <Slider label={p.label} value={Number(value)} min={p.min} max={p.max} show={p.show} digits={p.digits} base={Number(base)} {onchange} oncommit={commit} />
{:else if p.type === 'curve'}
  <CurveField label="{p.label} curve" value={String(value)} base={String(base)} {onchange} oncommit={commit} />
{:else if p.type === 'strokes'}
  <BrushField {editor} value={String(value)} onclear={() => finish('')} />
{:else if p.type === 'picture'}
  <div class="line">
    <span>{p.label}</span>
    <span class="file">{editor.pictureNames[String(value)] ?? 'None yet'}</span>
  </div>
  <button class="button outlined" onclick={() => picker?.click()}>Choose a photo</button>
  <input
    bind:this={picker} class="visually-hidden" type="file" accept="image/*,.heic,.heif" tabindex="-1" aria-label="Choose the second photo"
    onchange={(e) => { load(e.currentTarget.files?.[0], (f) => editor.readPicture(f)); e.currentTarget.value = ''; }}
  />
{:else if p.type === 'wheel'}
  <WheelField label={p.label} value={String(value)} base={String(base)} {onchange} oncommit={commit} />
{:else}
  <div class="line">
    <label for={id}>{p.label}</label>
    {#if p.type === 'color'}
      <input {id} class="swatch" type="color" {value} oninput={(e) => onchange(e.currentTarget.value)} onchange={commit} />
    {:else if p.type === 'choice'}
      <select {id} class="field" {value} onchange={(e) => finish(e.currentTarget.selectedIndex)}>
        {#each p.options as option, i (option)}<option value={i}>{option}</option>{/each}
      </select>
    {:else if p.type === 'text'}
      <input {id} class="field" type="text" maxlength={p.maxLength} {value} oninput={(e) => onchange(e.currentTarget.value)} onchange={commit} />
    {:else if p.type === 'lut'}
      <select {id} class="field" {value} onchange={(e) => finish(e.currentTarget.value)}>
        <option value="">None</option>
        {#each editor.luts as lut (lut.id)}<option value={lut.id}>{lut.name}</option>{/each}
        {#if value && !editor.luts.some((l) => l.id === value)}<option {value}>Missing file</option>{/if}
      </select>
    {:else}
      <button {id} class="button outlined" aria-label="Shuffle {owner} pattern" onclick={() => finish(Math.floor(Math.random() * 10000))}>Shuffle</button>
    {/if}
  </div>
  {#if p.type === 'lut'}
    <button class="button outlined" onclick={() => picker?.click()}>Load a .cube file</button>
    <input
      bind:this={picker} class="visually-hidden" type="file" accept=".cube" tabindex="-1" aria-label="Load a .cube file"
      onchange={(e) => { load(e.currentTarget.files?.[0], (f) => editor.readLut(f)); e.currentTarget.value = ''; }}
    />
  {/if}
{/if}

<style>
  .file { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-soft); }
  .swatch { width: 58px; height: 28px; padding: 2px; border: 1px solid #7a7a7a; border-radius: var(--radius); background: var(--lit); cursor: pointer; }
  @media (pointer: coarse) { .swatch { height: 38px; } }
</style>
