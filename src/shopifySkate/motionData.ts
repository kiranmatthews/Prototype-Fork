import {siteRoot, skateWindow} from './host';

/** Downloads public/skate/boneman-loader.js started while the archive was
 * starting, by path: the file's bytes, or null where one failed. Each is
 * taken once. */
const early: Record<string, Promise<ArrayBuffer | null> | undefined> =
  (skateWindow as {boneManEarly?: {motion?: Record<string, Promise<ArrayBuffer | null>>}}).boneManEarly?.motion ?? {};

async function download(path: string): Promise<ArrayBuffer> {
  const response = await fetch(new URL(path,siteRoot));
  if (!response.ok) throw new Error(`BoneMan motion asset ${path}: ${response.status}`);
  return response.arrayBuffer();
}

async function packedJson(path: string): Promise<any> {
  const started = early[path];
  delete early[path];
  let bytes = await started ?? await download(path);
  const header = new Uint8Array(bytes);
  if (header[0] === 31 && header[1] === 139)
    bytes = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return JSON.parse(new TextDecoder().decode(bytes));
}

export interface MotionData {jak: any; skate: any}

/** The recorded motion BoneMan's animation is built from. This module is light
 * enough for the adapter to ask for the data as it starts importing the native
 * runtime, so the two downloads overlap instead of queueing. */
export function loadMotionData(): Promise<MotionData> {
  const data = Promise.all([packedJson('motion-study/jak/motion.json.gz'), packedJson('motion-study/skate/gameplay.json.gz')])
    .then(([jak, skate]) => ({jak, skate}));
  // The runtime may still be importing when a download fails. It reports the
  // failure when it awaits the data; until then nothing else is listening.
  data.catch(() => {});
  return data;
}
