import { defineConfig } from 'vite';

export default defineConfig({
  clearScreen: false,
  server: { port: 1420, strictPort: true, fs: { allow: ['../..'] } },
  // The oldest system browser engine Tauri can meet on macOS 11.
  build: { target: ['safari14', 'chrome105'], chunkSizeWarningLimit: 800 },
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
});
