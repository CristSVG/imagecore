import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Writes a service worker that keeps the whole app for use without a connection. */
function offline(): Plugin {
  const extras = ['./', 'favicon.svg', 'sample.jpg', 'start-wide.webp', 'start-tall.webp', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
  return {
    name: 'offline', apply: 'build', enforce: 'post',
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter((f) => f !== 'index.html' && !/\.(woff|map)$/.test(f)).sort();
      const page = bundle['index.html'];
      const version = createHash('sha256').update(JSON.stringify(built)).update(page?.type === 'asset' ? page.source : '')
        .update(Buffer.concat(extras.slice(1).map((f) => readFileSync(`public/${f}`)))).digest('hex').slice(0, 12);
      const worker = readFileSync('src/offline/worker.js', 'utf8').replace('__VERSION__', version).replace('[/* files */]', JSON.stringify([...extras, ...built]));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker });
    },
  };
}

export default defineConfig({
  // Relative, so the build works from any folder, including a project page on GitHub Pages.
  base: './',
  plugins: [svelte(), offline()],
  test: { include: ['tests/unit/**/*.test.ts'] },
});
