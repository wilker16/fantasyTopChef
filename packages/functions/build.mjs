/**
 * esbuild bundler for Lambda functions.
 * Bundles each handler into its own output file to minimize cold start size.
 */
import { build } from 'esbuild';
import { glob } from 'node:fs/promises';
import path from 'node:path';

const entryPoints = [];

// Find all index.ts handler entry points
for await (const file of glob('src/handlers/**/index.ts')) {
  entryPoints.push(file);
}

console.log(`Building ${entryPoints.length} Lambda handlers...`);

await build({
  entryPoints,
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  outdir: 'dist',
  outbase: 'src',
  sourcemap: true,
  external: [
    // AWS SDK v3 is available in Lambda runtime — don't bundle to reduce size
    '@aws-sdk/*',
  ],
  minify: false,
  treeShaking: true,
  logLevel: 'info',
});

console.log('Build complete.');
