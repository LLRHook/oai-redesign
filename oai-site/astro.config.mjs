// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  vite: {
    // Let subsequent routes reuse the hashed navigation and countdown scripts.
    build: { assetsInlineLimit: 0 },
    plugins: [tailwindcss()]
  }
});