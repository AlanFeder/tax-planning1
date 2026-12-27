import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

mkdirSync(path.resolve('dist-electron'), { recursive: true });

await Promise.all([
  build({
    entryPoints: ['electron/main.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: 'dist-electron/main.cjs',
    external: ['electron', 'electron-updater'],
    sourcemap: false,
    target: 'node20',
  }),
  build({
    entryPoints: ['electron/preload.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: 'dist-electron/preload.cjs',
    external: ['electron'],
    sourcemap: false,
    target: 'node20',
  }),
]);

console.log('Bundled Electron main and preload scripts to dist-electron/');
