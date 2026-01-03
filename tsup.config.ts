import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['lib/index.ts'],
  splitting: false,
  sourcemap: false,
  clean: true,
  dts: false,
  format: ['cjs'],
  external: [],
  target: 'node16',
  noExternal: ['axios', 'fs', 'path', 'https'],
})
