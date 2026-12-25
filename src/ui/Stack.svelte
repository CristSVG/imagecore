<script lang="ts">
  import { effects } from '../effects';
  import type { Editor } from './editor.svelte';
  import LayerRow from './LayerRow.svelte';

  let { editor }: { editor: Editor } = $props();
  const id = $props.id();
  let list: HTMLElement;
  let drag = $state<{ from: number; to: number } | null>(null);
  const framed = $derived(editor.doc.layers.some((l) => effects[l.effect].frame));

  const offered = Object.values(effects).filter((e) => !e.hidden);
  const groups = [...new Set(offered.map((e) => e.group))].map((name) => ({ name, items: offered.filter((e) => e.group === name) }));

  /** The rows stay put while one is dragged; a line shows where it will land. */
  function startDrag(e: PointerEvent, from: number) {
    if (e.button) return;
    const handle = e.currentTarget as HTMLElement;
    const panel = list.closest('aside')!;
    handle.setPointerCapture(e.pointerId);
    drag = { from, to: from };
    let y = e.clientY, timer = 0;
    const aim = () => {
      const rows = [...list.children].map((li) => li.getBoundingClientRect());
      const before = rows.filter((r, i) => i !== from && y > r.top + r.height / 2).length;
      drag = { from, to: before };
    };
    const scroll = () => {
      const r = panel.getBoundingClientRect();
      const by = y < r.top + 40 ? -8 : y > r.bottom - 40 ? 8 : 0;
      if (by) { panel.scrollTop += by; aim(); }
      timer = requestAnimationFrame(scroll);
    };
    timer = requestAnimationFrame(scroll);
    const move = (e: PointerEvent) => { y = e.clientY; aim(); };
    const end = (e: PointerEvent) => {
      cancelAnimationFrame(timer);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      if (drag && e.type === 'pointerup') editor.moveLayer(drag.from, drag.to);
      drag = null;
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }
  const drop = (i: number) => (!drag || drag.to === drag.from || drag.to !== i ? null : drag.to < drag.from ? 'above' : 'below');
</script>

<ul bind:this={list}>
  {#each editor.doc.layers as layer, index (`${editor.doc.look}.${layer.key}`)}
    <LayerRow {editor} {layer} {index} drop={drop(index)} ondrag={startDrag} />
  {/each}
</ul>
<div class="line">
  <label for="{id}-add">Add an effect</label>
  <select id="{id}-add" class="field" value="" onchange={(e) => { const effect = e.currentTarget.value; e.currentTarget.value = ''; if (effect) editor.addEffect(effect); }}>
    <option value="">Choose</option>
    {#each groups as group (group.name)}
      <optgroup label={group.name}>
        {#each group.items as e (e.id)}<option value={e.id} disabled={e.frame && framed}>{e.name}</option>{/each}
      </optgroup>
    {/each}
  </select>
</div>

<style>
  .line { border-top: 1px solid var(--line); padding-top: 8px; font-weight: 550; }
</style>
