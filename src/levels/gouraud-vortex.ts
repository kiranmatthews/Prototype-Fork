import * as THREE from 'three';
import { cloneGameFlowVortexProfile } from '../gameFlowVortexProfiles';
import type { CustomComponent } from '../level';
import type { CustomAtmosphereData } from '../levelAtmosphere';
import { FieldSwirl, type FieldProjection } from '../swirlfield';

export const GOURAUD_VORTEX = { id: 'gouraud-vortex', name: 'Gouraud Vortex' };

const CAMERA = { camDist: 7.8, camHeight: 4.8, camPitch: 8, camFov: 61 };
const RADIUS = 6.4;
const FAR = 180;
const { preset, seed } = cloneGameFlowVortexProfile('menu');

// Invert the title's 16:9 projection. A ring of displayed radius r fills
// 1.16 * r of the half-width, so its distance from the eye is focal / r.
// Continue along the tangent near the rider to keep the spacing in metres
// constant underfoot. This also extends the tube behind the camera.
const focal = RADIUS / (Math.tan(THREE.MathUtils.degToRad(CAMERA.camFov / 2)) * 16 / 9 * 1.16);
const join = .60;
const depth = preset.depth ?? 1;
const distanceAtJoin = focal / Math.pow(join, depth);
const span = distanceAtJoin * depth / join;

const project: FieldProjection = (positions, k, angle, linear, r, warp) => {
  const distance = linear < join ? Math.min(FAR, focal / r) : distanceAtJoin + (join - linear) * span;
  // Limit the heave underfoot, then amplify the displacement in the distance
  // to retain the jagged inner rings. Close the white core at the far plane.
  const gain = .85 + 8 * Math.max(0, join - linear);
  const radius = RADIUS * (1 + warp * gain) * Math.min(1, r * FAR / focal);
  positions[k * 3] = Math.cos(angle) * radius;
  positions[k * 3 + 1] = RADIUS + Math.sin(angle) * radius;
  positions[k * 3 + 2] = CAMERA.camDist - distance;
};

// Combine the menu's opaque ground and additive light in one draw. The
// rim fades at the edge of the lens, independent of the rider's lateral
// position. A soft contact shadow follows the actual triangles underfoot.
function tunnelMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { rider: { value: new THREE.Vector3() }, rim: { value: preset.rim } },
    vertexShader: `
      attribute vec4 color, glow;
      uniform vec3 rider;
      varying vec4 body, light;
      varying vec3 contact, lens;
      void main() {
        body = color;
        light = glow;
        // Keep the vertices local even many kilometres into a ride.
        contact = (position + (modelMatrix[3].xyz - rider)) * vec3(1.17, 0.85, 0.89);
        vec4 eye = modelViewMatrix * vec4(position, 1.0);
        lens = vec3(eye.xy * min(projectionMatrix[0][0] / 1.16, projectionMatrix[1][1] / 1.33), -eye.z);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform float rim;
      varying vec4 body, light;
      varying vec3 contact, lens;
      void main() {
        // Match the two menu passes in either a linear target or the sRGB framebuffer.
        vec3 field = linearToOutputTexel(body).rgb * body.a + linearToOutputTexel(light).rgb * light.a;
        vec3 backdrop = linearToOutputTexel(vec4(0.0006, 0.0009, 0.003, 1.0)).rgb;
        float fade = clamp((1.0 - length(lens.xy) / lens.z) / (1.0 - rim), 0.0, 1.0);
        float shadow = max(0.0, 1.0 - dot(contact, contact));
        field *= 1.0 - 0.88 * shadow * shadow;
        gl_FragColor = vec4(mix(backdrop, field, fade * fade), 1.0);
      }`,
  });
}

/** One moving window of the menu grid. The visible mesh is the physical surface. */
export class GouraudVortex {
  readonly cameraRig = CAMERA;
  readonly atmosphere: CustomAtmosphereData = {
    backdrop: 'fog', fogColor: '#02030a', ambientSky: [0.8, 0.8, 1], ambientIntensity: 1.45,
    ambientGround: [0.55, 0.14, 0.65], sunColor: [1, 0.85, 0.94], fillColor: [0.32, 0.7, 1],
  };
  // Keep the rider on the lower banks before they turn vertical.
  readonly banks: CustomComponent[] = [-5.3, 5.3].map(x => ({
    t: 'wallpath', p: [x, -4, 0], len: 2e9, w: 1, rise: 32, invisible: true, containment: true,
  }));

  // The menu seed starts past the differential-spin ramp. Keep that same
  // spin even when travelling back through negative pattern coordinates.
  private readonly field = new FieldSwirl({ ...preset, spinDiff: 0 }, { seed });
  readonly mesh = new THREE.Mesh(this.field.projectedGeometry(), tunnelMaterial());
  private elapsed = 0;

  constructor() {
    this.mesh.name = GOURAUD_VORTEX.name;
    this.mesh.userData = { solidDynamic: true, edgeGrinding: false, trough: true, vert: false, noShadow: true };
    // The BVH refits its leaves. The whole window has fixed local bounds.
    const bounds = new THREE.Box3(new THREE.Vector3(-10, -4, -FAR), new THREE.Vector3(10, 17, 20));
    this.mesh.geometry.boundingBox = bounds;
    this.mesh.geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    this.reset();
  }

  reset(): void {
    this.elapsed = 0;
    this.update(0, 0);
  }

  update(dt: number, z: number, rider?: THREE.Vector3): void {
    // Moving the window and offsetting the ring phase by the same distance
    // cancel at the feet. Only the menu's flow moves a facet in world space.
    this.elapsed += dt;
    this.mesh.position.z = z;
    if (rider) this.mesh.material.uniforms.rider.value = rider;
    this.field.project(this.elapsed, z / span, project);
    this.mesh.geometry.boundsTree?.refit();
    this.mesh.updateMatrixWorld();
  }
}
