// Bundles the embeddable widget into a single file served by the web app at /widget.js.
import { build } from 'esbuild';

await build({
  entryPoints: ['widget/src/index.ts'],
  outfile: 'public/widget.js',
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2019', 'chrome80', 'safari13'],
  legalComments: 'none',
  logLevel: 'info',
});
