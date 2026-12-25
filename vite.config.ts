import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative, so the build works from any folder, including a project page on GitHub Pages.
  base: './',
  plugins: [svelte()],
  test: { include: ['tests/unit/**/*.test.ts'] },
});
