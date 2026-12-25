<script lang="ts">
  import { onMount } from 'svelte';
  import type { ExportFormat } from '../document/photo';
  import { fitWithin } from '../engine/tiles';
  import type { Editor } from './editor.svelte';
  import Slider from './Slider.svelte';

  let { editor, onclose }: { editor: Editor; onclose: () => void } = $props();

  let dialog: HTMLDialogElement;
  let format = $state<ExportFormat>('image/jpeg');
  let quality = $state(0.92);
  let side = $state(0);
  let progress = $state<number | null>(null);
  let error = $state('');

  const photo = $derived(editor.photo!);
  const sides = $derived([0, 4096, 2048, 1080].filter((s) => s < Math.max(photo.w, photo.h)));
  const size = $derived(side ? fitWithin(photo.w, photo.h, side) : { w: photo.w, h: photo.h });

  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const webp = probe.toDataURL('image/webp').startsWith('data:image/webp');

  onMount(() => dialog.showModal());

  async function save() {
    error = '';
    progress = 0;
    try {
      await editor.exportPhoto(size.w, size.h, format, quality, (p) => (progress = p));
      dialog.close();
    } catch (e) {
      error = (e as Error).message;
    } finally {
      progress = null;
    }
  }
</script>

<dialog bind:this={dialog} {onclose} oncancel={(e) => progress !== null && e.preventDefault()} aria-labelledby="export-title">
  <h2 id="export-title">Export photo</h2>
  <div class="line">
    <label for="export-size">Size</label>
    <select id="export-size" class="field" bind:value={side}>
      {#each sides as s (s)}<option value={s}>{s ? `${s} px long side` : 'Original size'}</option>{/each}
    </select>
  </div>
  <div class="line">
    <label for="export-format">Format</label>
    <select id="export-format" class="field" bind:value={format}>
      <option value="image/jpeg">JPEG</option>
      <option value="image/png">PNG</option>
      {#if webp}<option value="image/webp">WebP</option>{/if}
    </select>
  </div>
  {#if format !== 'image/png'}
    <Slider label="Quality" value={quality} min={0.4} max={1} base={0.92} show={100} onchange={(v) => (quality = v)} oncommit={() => {}} />
  {/if}
  <p>{size.w} by {size.h} pixels. Location and camera details are left out of the file.</p>
  <div role="alert">{#if error}<p class="error">{error}</p>{/if}</div>
  <div class="actions">
    <button class="button outlined" onclick={() => dialog.close()} disabled={progress !== null}>Cancel</button>
    <button class="button primary" onclick={save} disabled={progress !== null}>
      {progress === null ? 'Export' : `Exporting ${Math.round(progress * 100)}%`}
    </button>
  </div>
</dialog>

<style>
  dialog { width: min(400px, calc(100vw - 32px)); padding: 20px; border: 0; border-radius: 6px; background: var(--panel); color: var(--ink); }
  dialog::backdrop { background: rgb(40 40 40 / 0.6); }
  h2 { font-size: 20px; font-weight: 650; letter-spacing: -0.015em; margin-bottom: 12px; }
  .line { display: flex; align-items: center; justify-content: space-between; min-height: 44px; }
  .field { width: 200px; }
  p { margin-top: 12px; color: var(--ink-soft); }
  .error { padding: 10px 12px; border-radius: var(--radius); background: var(--lit); color: var(--ink); font-weight: 550; }
  .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
</style>
