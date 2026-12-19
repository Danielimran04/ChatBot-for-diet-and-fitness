import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Run from the project root:  `npm run build`  (output: frontend/dist)  or  `npm run dev:ui`  (hot reload).
// There are four pages, so there are four HTML entry files (multi-page app, no router needed).
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  root: here('.'),
  plugins: [react()],
  build: {
    outDir: here('./dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: here('./index.html'),
        login: here('./login.html'),
        signup: here('./signup.html'),
        chat: here('./chat.html')
      }
    }
  },
  // `npm run dev:ui` sends /api/* to the backend started by `npm run dev`.
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:3000' } }
});
