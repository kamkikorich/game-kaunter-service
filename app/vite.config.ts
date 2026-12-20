import { defineConfig } from 'vite';
import path from 'node:path';
import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// The GLB assets and their textures live in the repository-level `assets/gltf` folder so that
// Blender exports and the web app share one canonical binary asset location.
export default defineConfig({
  base: './',
  plugins: [{
    name: 'bundle-runtime-notices',
    apply: 'build',
    // Include the complete licence texts with the compiled runtime, not just in source.
    async writeBundle(options) {
      const outDir = options.dir;
      if (!outDir) throw new Error('Runtime notices require a build output directory.');
      const dest = path.join(outDir, 'licenses');
      await mkdir(dest, { recursive: true });
      await Promise.all([
        copyFile(path.resolve(here, 'node_modules/three/LICENSE'), path.join(dest, 'three-MIT.txt')),
        copyFile(path.resolve(here, 'node_modules/@fontsource-variable/manrope/LICENSE'), path.join(dest, 'manrope-OFL.txt')),
        copyFile(path.resolve(here, '../THIRD_PARTY_NOTICES.md'), path.join(dest, 'THIRD_PARTY_NOTICES.md')),
      ]);
    },
  }],
  publicDir: path.resolve(here, '../assets/gltf'),
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
  },
});
