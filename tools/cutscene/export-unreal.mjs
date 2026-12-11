/**
 * Export an Unreal-forward-compatible CutsceneSequence JSON into:
 *   1. <id>.unreal-sequence.json  (UE5 Z-Up cm manifest with CineCamera focal lengths, cuts, actors, lights, cues)
 *   2. import_<id>_ue5.py         (Ready-to-run Unreal Engine 5 Editor Python Sequencer importer)
 *
 * Usage:
 *   node tools/cutscene/export-unreal.mjs [sequence.json] [out-dir]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';

const repoRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const inputArg = process.argv[2] ?? 'public/characters/storm-head/sequence-rusty-rails.json';
const outDir = resolve(process.argv[3] ?? '/tmp/unreal-cutscene-export');

const server = await createServer({
  root: repoRoot,
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true },
});

try {
  const schema = await server.ssrLoadModule('/src/cutscene/schema.ts');
  const unreal = await server.ssrLoadModule('/src/cutscene/unrealExport.ts');
  const seqPath = resolve(repoRoot, inputArg);
  const sequence = JSON.parse(await readFile(seqPath, 'utf8'));
  const errors = schema.validateCutsceneSequence(sequence);
  if (errors.length) {
    throw new Error(`Invalid cutscene sequence (${seqPath}): ${errors.join('; ')}`);
  }

  // Canonical neutral Bone Man stage anchor (feet at origin, head center at y=1.88m, head height=0.656m).
  const stage = {
    origin: new THREE.Vector3(0, 0, 0),
    quaternion: new THREE.Quaternion(),
    heroHeadCenter: new THREE.Vector3(0, 1.88, 0),
    heroHeadHeight: 0.656,
  };
  const anchors = new Map();
  const groupSum = new THREE.Vector3();
  for (const actor of sequence.actors) {
    const scale = actor.scale ?? 1;
    const head = new THREE.Vector3(actor.offset[0], actor.offset[1] + 1.88 * scale, actor.offset[2]);
    const chest = new THREE.Vector3(actor.offset[0], actor.offset[1] + 1.35 * scale, actor.offset[2]);
    anchors.set(`actor:${actor.id}:head`, head);
    anchors.set(`actor:${actor.id}:chest`, chest);
    groupSum.add(chest);
  }
  groupSum.divideScalar(sequence.actors.length);
  groupSum.y += 0.14;
  anchors.set('group-center', groupSum);

  const primary = sequence.actors.find(actor => actor.role === 'primary-player');
  if (!sequence.subtitles?.length && primary?.speechFile) {
    const speech = JSON.parse(await readFile(resolve(dirname(seqPath), primary.speechFile), 'utf8'));
    sequence.subtitles = speech.subtitles ?? [];
  }
  const manifest = unreal.buildUnrealLevelSequenceManifest(sequence, stage, anchors, { aspect: 16 / 9 });
  const pyScript = unreal.generateUnrealSequencerPython(manifest);

  await mkdir(outDir, { recursive: true });
  const jsonOut = resolve(outDir, `${manifest.sequenceId}.unreal-sequence.json`);
  const pyOut = resolve(outDir, `import_${manifest.sequenceId}_ue5.py`);
  await writeFile(jsonOut, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  await writeFile(pyOut, pyScript, 'utf8');

  console.log(`Exported Unreal LevelSequence '${manifest.sequenceId}' (${manifest.actors.length} actors, ${manifest.cameras.length} cameras, ${manifest.cameraCuts.length} cuts, ${manifest.lights.length} lights):`);
  console.log(`  Manifest: ${jsonOut}`);
  console.log(`  UE5 Py:   ${pyOut}`);
} finally {
  await server.close();
}
