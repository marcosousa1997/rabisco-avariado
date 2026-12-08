import { defineConfig } from 'vite';

// base './' para funcionar em qualquer subpasta (GitHub Pages: /nome-do-repo/)
export default defineConfig({
  base: './',
  build: { target: 'es2020', sourcemap: false }
});
