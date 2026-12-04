/** A manually advanced test tick must run the host camera too. The game's
 * renderer normally copies this shot immediately before the BoneMan hook. */
export function installShopifyCameraFixture() {
  if (window.__presentShopifyCamera) return;
  const {native,host}=shopifyBoneMan, camera=host.camera();
  const fovOffset=camera.fov-sim.cameraFov;
  const viewportRotation=sim.cameraQuaternion.clone().invert().multiply(camera.quaternion);
  const stockRotation=camera.quaternion.clone();
  // At test setup the character is on flat ground with the unmodified shot.
  window.__presentShopifyCamera=(draw, dt)=>{
    const frame=native.frame;
    native.frame=()=>{};
    try { sim.update(dt,native.cameraBody,native.cameraRotation); } finally { native.frame=frame; }
    camera.position.copy(sim.cameraPosition);
    camera.quaternion.copy(sim.cameraQuaternion).multiply(viewportRotation);
    camera.fov=sim.cameraFov+fovOffset;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    stockRotation.copy(camera.quaternion);
    draw(camera,dt);
    return {distance:camera.position.distanceTo(sim.cameraPosition),
      turn:camera.quaternion.angleTo(stockRotation), lens:camera.fov-(sim.cameraFov+fovOffset)};
  };
}
