import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: 'office-preview',
      cssFileName: 'office-preview',
    },
    rollupOptions: {
      external: ['fflate', 'pdfjs-dist', /^pdfjs-dist\//],
    },
  },
});
