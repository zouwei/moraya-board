import { defineConfig } from 'tsup'

/**
 * Pure ESM build for @moraya/board (mirrors @moraya/core build policy):
 * - module = ESM only (no CommonJS)
 * - target = ES2022
 * - framework-free: no Svelte/React imports; hosts wrap their own UI
 * - Pure: no Node API so the same bundle runs in browser hosts
 */
export default defineConfig({
  entry: [
    'src/index.ts',
    'src/types.ts',
    'src/scene.ts',
    'src/formula.ts',
    'src/payload.ts',
    'src/geometry.ts',
    'src/render.ts',
    'src/history.ts',
    'src/store.ts',
    'src/markdown.ts',
    'src/viewer.ts',
  ],
  format: ['esm'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  target: 'es2022',
  external: [
    'katex',
    // Subpath external — esbuild matches externals exactly, so 'katex' alone
    // would NOT keep this side-effect import external; bundling it would pull
    // in a SECOND katex instance and register the \ce/\pu macros on the wrong
    // one. Must stay external so it resolves to the consumer's katex.
    // (Same rule as @moraya/core's tsup config.)
    'katex/contrib/mhchem',
    '@moraya/core',
  ],
})
