import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [
    svelte({
      // Forms intentionally seed local state from the item they edit.
      onwarn: (w, handler) => w.code !== 'state_referenced_locally' && handler(w)
    })
  ]
});
