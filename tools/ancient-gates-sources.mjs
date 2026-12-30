// The playtest and the release both use the authored levels. Keep static
// checks on those sources too, without loading the whole game in Node.
import { build } from 'esbuild';

const result = await build({
  stdin: {
    contents: [
      "export * from './src/levels/ancient-gates-route';",
      "export * from './src/levels/ancient-gates-bonus';",
      "export * from './src/ancientGatesAssetBounds';",
    ].join('\n'),
    resolveDir: process.cwd(),
  },
  bundle: true, format: 'esm', write: false,
});
export const sources = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
export const courses = [sources.JUNGLE_GATE_RUN_LEVEL, sources.ANCIENT_GATES_BONUS];
