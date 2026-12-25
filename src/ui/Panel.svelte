<script lang="ts">
  import { cores, families, findCore } from '../cores';
  import type { Editor } from './editor.svelte';
  import Slider from './Slider.svelte';
  import Stack from './Stack.svelte';

  let { editor, onsave }: { editor: Editor; onsave: () => void } = $props();
  const id = $props.id();
  const core = $derived(findCore(editor.doc.core));
  const empty = $derived(!editor.doc.layers.length);
  const name = $derived(core || editor.isSaved || empty ? editor.nameOf(editor.doc.look) : 'From scratch');
  const mix = $derived(editor.doc.mix);
  const others = $derived([
    { name: 'Yours', items: editor.saved.map((s) => ({ id: s.id, name: s.look.name })) },
    ...families.map((name) => ({ name, items: cores.filter((c) => c.family === name) })),
  ].map(({ name, items }) => ({ name, items: items.filter((c) => c.id !== editor.doc.look) })).filter((g) => g.items.length));
  const frame = $derived(editor.doc.layers.find((l) => l.effect === 'frame' && l.on));
  const commit = () => editor.commit();
  const textIndex = $derived(editor.doc.layers.findIndex((l) => l.effect === 'stamp'));
  const textLayer = $derived(editor.doc.layers[textIndex]);
  const toggle = (set: Set<string>, id: string) => { if (!set.delete(id)) set.add(id); };
</script>

<aside aria-label="Adjustments">
  <div class="head">
    <h2>{name}</h2>
    {#if !empty}<button class="button" onclick={() => editor.resetCore()}>Reset all</button>{/if}
  </div>
  {#if editor.isSaved}
    <p>{core ? `Your look, based on ${core.name}.` : 'Your look, built from single effects.'}</p>
  {:else if core}
    <p>{core.about}</p>
  {:else if empty}
    <p>Pick a core to start editing, let chance pick one, or build your own look from single effects.</p>
  {/if}
  <div class="actions">
    <button class="button outlined" onclick={() => editor.surprise()}>Surprise me</button>
    <button class="button outlined" onclick={onsave}>Save or share</button>
  </div>

  {#if !empty}
    <Slider label="Intensity" value={editor.doc.intensity} min={0} max={1} base={editor.start.intensity} show={100} onchange={(v) => (editor.doc.intensity = v)} oncommit={commit} />
  {/if}
  {#if core}
    <label class="check">
      <input type="checkbox" checked={editor.doc.adapt} onchange={(e) => { editor.doc.adapt = e.currentTarget.checked; commit(); }} />
      Adapt to dark, bright or tinted photos
    </label>
  {/if}
  {#if textLayer}
    <div class="text">
      <label class="check">
        <input type="checkbox" checked={textLayer.on} onchange={(e) => { textLayer.on = e.currentTarget.checked; commit(); }} />
        Text
      </label>
      <input
        class="field" type="text" aria-label="Text on the photo" maxlength="32" disabled={!textLayer.on} value={textLayer.params.text}
        oninput={(e) => editor.setParam(textIndex, 'text', e.currentTarget.value)} onchange={commit}
      />
    </div>
  {/if}

  {#if !empty}
    <div class="line">
      <label for="{id}-frame">Frame</label>
      <select id="{id}-frame" class="field" value={frame ? Number(frame.params.style) : -1} onchange={(e) => editor.chooseFrame(e.currentTarget.selectedIndex - 1)}>
        <option value={-1}>None</option>
        {#each editor.frameNames as style, i (style)}<option value={i}>{style}</option>{/each}
      </select>
    </div>
  {/if}

  {#if core}
    <section aria-label="{core.name} controls">
      {#each core.vibes as vibe (vibe.id)}
        <Slider label={vibe.label} value={editor.doc.vibes[vibe.id]} min={0} max={1} base={editor.start.vibes[vibe.id] ?? 0.5} show={100} onchange={(v) => editor.moveVibe(vibe.id, v)} oncommit={commit}
          lock={{ on: editor.lockedVibes.has(vibe.id), toggle: () => toggle(editor.lockedVibes, vibe.id) }} />
      {/each}
    </section>
  {/if}

  {#if !empty}
    <section aria-label="Second core">
      <div class="line">
        <label for="{id}-mix">Blend with</label>
        <select id="{id}-mix" class="field" value={mix?.look ?? ''} onchange={(e) => editor.chooseMix(e.currentTarget.value)}>
          <option value="">Nothing</option>
          {#each others as group (group.name)}
            <optgroup label={group.name}>
              {#each group.items as other (other.id)}<option value={other.id}>{other.name}</option>{/each}
            </optgroup>
          {/each}
          {#if mix && !others.some((g) => g.items.some((o) => o.id === mix.look))}<option value={mix.look}>{mix.name}</option>{/if}
        </select>
      </div>
      {#if mix}
        <Slider label="Amount of {mix.name}" value={mix.amount} min={0} max={1} base={0.5} show={100} onchange={(v) => (editor.doc.mix!.amount = v)} oncommit={commit} />
      {/if}
    </section>
  {/if}

  {#if empty}
    <Stack {editor} />
  {:else}
    <details open={!core}>
      <summary>All effects</summary>
      <p>Applied from top to bottom.{core ? ' Moving a slider above overwrites the settings it controls here.' : ''}</p>
      <Stack {editor} />
    </details>
  {/if}
</aside>

<style>
  aside { grid-area: panel; overflow-y: auto; overscroll-behavior: contain; padding: 16px 16px 32px; background: var(--panel); display: flex; flex-direction: column; gap: 12px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-right: -8px; }
  h2 { min-width: 0; font-size: 20px; font-weight: 650; letter-spacing: -0.015em; overflow-wrap: anywhere; }
  .actions { display: flex; gap: 8px; }
  .actions .button { flex: 1; }
  .text { display: flex; align-items: center; gap: 12px; }
  .text .field { flex: 1; min-width: 0; }
  .field:disabled { background: none; color: #5c5c5c; }
  p { color: var(--ink-soft); max-width: 60ch; text-wrap: pretty; }
  section { display: grid; gap: 8px; padding-top: 12px; border-top: 1px solid var(--line); }
  details { border-top: 1px solid var(--line); padding-top: 4px; }
  summary { padding: 8px 0; font-weight: 650; cursor: pointer; }
  details p { margin-bottom: 8px; }

  @media (max-width: 860px) { aside { padding-top: 10px; gap: 8px; } }
</style>
