// Capture the encounter's own rest frames. The dress is fitted at one unit per rig metre.
import { createServer } from 'vite';
const vite = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: 'custom', configFile: false, logLevel: 'error',
});
try {
  const { TitanRig } = await vite.ssrLoadModule('/src/boss/titanRig.ts');
  const rig = new TitanRig();
  for (const [id, rest] of rig.rest) {
    const bone = rig.bones.get(id);
    bone.position.copy(rest.position);
    bone.quaternion.copy(rest.quaternion);
  }
  rig.object.updateMatrixWorld(true);
  console.log(JSON.stringify(rig.specs.map(j => ({ ...j, frame: rig.bones.get(j.id).matrixWorld.toArray() }))));
  rig.dispose();
} finally {
  await vite.close();
}
