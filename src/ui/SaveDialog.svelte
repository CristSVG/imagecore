<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { NAME_LENGTH } from '../document/look';
  import type { Editor } from './editor.svelte';

  let { editor, onclose }: { editor: Editor; onclose: () => void } = $props();

  let dialog: HTMLDialogElement;
  let picker: HTMLInputElement;
  // The dialog names the look once, as it opens.
  let name = $state(untrack(() => (editor.isSaved ? editor.nameOf(editor.doc.look) : editor.doc.core ? `My ${editor.nameOf(editor.doc.core)}` : 'My look')));
  let error = $state('');
  let done = $state('');
  let link = $state('');
  let deleting = $state(false);
  const empty = $derived(!editor.doc.layers.length);

  onMount(() => dialog.showModal());

  async function attempt(work: () => Promise<void>) {
    error = done = link = '';
    try {
      await work();
    } catch (e) {
      error = (e as Error).message;
    }
  }
  const save = (replace: boolean) => attempt(async () => {
    await editor.saveLook(name, replace);
    dialog.close();
  });
  const copy = () => attempt(async () => {
    const address = editor.shareLink(name);
    try {
      // Safari only allows this as part of the click, so the link is promised now and filled in when ready.
      const text = address.then((a) => new Blob([a], { type: 'text/plain' }));
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
      done = 'Link copied. Whoever opens it gets this look, ready for their own photo.';
    } catch {
      link = await address;
    }
  });
  const remove = () => attempt(async () => {
    if (!deleting) { deleting = true; return; }
    await editor.deleteLook();
    dialog.close();
  });
  async function openLook(file: File | undefined) {
    if (!file) return;
    await editor.openLook(file);
    dialog.close();
  }
</script>

<dialog bind:this={dialog} {onclose} aria-labelledby="save-title">
  <h2 id="save-title">Save or share this look</h2>
  <div class="line">
    <label for="look-name">Name</label>
    <input id="look-name" class="field" type="text" maxlength={NAME_LENGTH} bind:value={name} />
  </div>
  <div class="buttons">
    {#if editor.isSaved}
      <button class="button primary" onclick={() => save(true)} disabled={empty}>Save changes</button>
      <button class="button outlined" onclick={() => save(false)} disabled={empty}>Save as new</button>
    {:else}
      <button class="button primary" onclick={() => save(false)} disabled={empty}>Save look</button>
    {/if}
  </div>
  <p>Saved looks stay in this browser, under Yours.</p>

  <section aria-label="Share">
    <div class="buttons">
      <button class="button outlined" onclick={copy} disabled={empty}>Copy link</button>
      <button class="button outlined" onclick={() => attempt(async () => editor.downloadLook(name))} disabled={empty}>Save as file</button>
      <button class="button outlined" onclick={() => attempt(async () => editor.downloadLut(name))} disabled={!editor.hasColors}>Save colors as LUT</button>
      <button class="button outlined" onclick={() => picker.click()}>Open a file</button>
    </div>
    <p>Links and files hold the settings, never your photo.{editor.usesLut ? ' Links leave out LUT files; use a file to include them.' : ''}{editor.usesPicture ? ' The second photo of a double exposure is left out too.' : ''} A LUT holds the color changes alone, for use in other editors.</p>
    <input
      bind:this={picker} class="visually-hidden" type="file" accept=".json,.imagecore" tabindex="-1" aria-label="Open a look file"
      onchange={(e) => openLook(e.currentTarget.files?.[0])}
    />
    {#if link}<label class="link">Copy this link <input class="field" type="text" readonly value={link} onfocus={(e) => e.currentTarget.select()} /></label>{/if}
    <div role="status">{#if done}<p class="error">{done}</p>{/if}</div>
    <div role="alert">{#if error}<p class="error">{error}</p>{/if}</div>
  </section>

  <div class="actions">
    {#if editor.isSaved}<button class="button delete" onclick={remove}>{deleting ? 'Delete for good?' : 'Delete'}</button>{/if}
    <button class="button outlined" onclick={() => dialog.close()}>Close</button>
  </div>
</dialog>

<style>
  .line .field { width: 240px; }
  .buttons { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  section { margin-top: 16px; padding-top: 4px; border-top: 1px solid var(--line); }
  .link { display: grid; gap: 4px; margin-top: 12px; }
  .delete { margin-right: auto; }
</style>
