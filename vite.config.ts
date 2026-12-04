import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { devBlobPlugin } from './src/store/devBlobPlugin';

export default defineConfig({
  plugins: [devBlobPlugin()],
  worker: { format: 'es' },
  build: {
    rollupOptions: {
      input: {
        game: resolve(__dirname, 'index.html'),
        viewer: resolve(__dirname, 'viewer.html'),
      },
    },
  },
  server: {
    watch: { ignored: ['**/planets/**'] },
  },
});
