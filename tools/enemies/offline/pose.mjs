// The local transforms use the GLB coordinate system. Bearing owns aim
// and the character group owns travel. Frame zero holds the original bind.
export function bindNodes(scene,names) {
  return names.map(name=>{
    const o=scene.getObjectByName(name);
    if (!o) throw new Error('Missing joint '+name);
    return o;
  });
}
export function pose(nodes,data,frame) {
  let i=frame*nodes.length*10;
  for (const node of nodes) {
    node.position.fromArray(data,i);
    node.quaternion.fromArray(data,i+3).normalize();
    node.scale.fromArray(data,i+7);
    i+=10;
  }
}
