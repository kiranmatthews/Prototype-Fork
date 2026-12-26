import * as THREE from 'three';
import { cloneGameFlowVortexProfile } from '../gameFlowVortexProfiles';
import type { CustomAtmosphereData } from '../levelAtmosphere';
import { FieldSwirl, type FieldProjection } from '../swirlfield';

export const GOURAUD_VORTEX = { id: 'gouraud-vortex', name: 'Gouraud Vortex' };

const CAMERA = { camDist: 14.5, camHeight: 8.3, camPitch: 8, camFov: 63 };
const RADIUS = 14;
const FAR = 350;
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

const project: FieldProjection = (positions, k, angle, linear, r, warp, u) => {
  const distance = linear < join ? Math.min(FAR, focal / r) : distanceAtJoin + (join - linear) * span;
  // Undo the disc's attenuation. Each moving crest keeps its physical
  // height while it approaches the board. Leave a gentler cross slope on
  // the upright sides so a high line can carry across several ridges.
  const x = Math.cos(angle), y = Math.sin(angle);
  const relief = warp * (1.85 - .95 * x * x) / (.15 + .85 * r);
  // Stagger successive rings into ridges. Use the field's travelling
  // coordinate so the ridges pass through the window without a seam.
  const ridge = .058 * Math.sin(2 * angle - 29 * u);
  const radius = RADIUS * (1 + relief + ridge) * Math.min(1, r * FAR / focal);
  positions[k * 3] = x * radius;
  positions[k * 3 + 1] = RADIUS + y * radius;
  positions[k * 3 + 2] = CAMERA.camDist - distance;
};

// Combine the menu's opaque ground and additive light in one draw. The
// rim fades at the edge of the lens, independent of the rider's lateral
// position. A soft contact shadow follows the actual triangles underfoot.
function tunnelMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { rider: { value: new THREE.Vector3() }, rim: { value: preset.rim }, radius: { value: RADIUS } },
    vertexShader: `
      attribute vec4 color, glow;
      uniform vec3 rider;
      varying vec4 body, light;
      varying vec3 contact, lens, local;
      void main() {
        body = color;
        light = glow;
        local = position;
        // Keep the vertices local even many kilometres into a ride.
        contact = (position + (modelMatrix[3].xyz - rider)) * vec3(1.17, 0.85, 0.89);
        vec4 eye = modelViewMatrix * vec4(position, 1.0);
        lens = vec3(eye.xy * min(projectionMatrix[0][0] / 1.16, projectionMatrix[1][1] / 1.33), -eye.z);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform float rim, radius;
      varying vec4 body, light;
      varying vec3 contact, lens, local;
      void main() {
        // Match the two menu passes in either a linear target or the sRGB framebuffer.
        vec3 field = linearToOutputTexel(body).rgb * body.a + linearToOutputTexel(light).rgb * light.a;
        // Light the same flat triangles the wheels touch. The core rakes
        // across their faces and the outer hollows fall into indigo.
        vec3 n = normalize(cross(dFdx(local), dFdy(local)));
        float height = radius - length(local.xy - vec2(0.0, radius));
        float key = dot(n, vec3(-0.32, 0.22, -0.92));
        float shade = smoothstep(-0.54, 0.62, key + 0.13 * height);
        vec3 lit = field * mix(vec3(0.29, 0.12, 0.52), vec3(1.24, 1.15, 1.1), shade);
        lit += vec3(0.15, 0.25, 0.35) * smoothstep(0.28, 0.87, key);
        field = mix(lit, field, smoothstep(38.0, 140.0, lens.z));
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
  readonly radius = RADIUS;
  private readonly spoke = new THREE.Raycaster();
  private readonly eye = new THREE.Vector3();
  private readonly target = new THREE.Vector3();

  // The menu seed starts past the differential-spin ramp. Keep that same
  // spin even when travelling back through negative pattern coordinates.
  private readonly field = new FieldSwirl({ ...preset, spinDiff: 0 }, { seed });
  readonly mesh = new THREE.Mesh(this.field.projectedGeometry(), tunnelMaterial());
  private elapsed = 0;

  constructor() {
    this.mesh.name = GOURAUD_VORTEX.name;
    this.mesh.userData = { solidDynamic: true, edgeGrinding: false, trough: true, vert: false, pipeTransition: true, noShadow: true };
    // The BVH refits its leaves. The whole window has fixed local bounds.
    const extent = RADIUS * 1.3;
    const bounds = new THREE.Box3(new THREE.Vector3(-extent, RADIUS - extent, -FAR),
      new THREE.Vector3(extent, RADIUS + extent, CAMERA.camDist - distanceAtJoin + span * .5));
    this.mesh.geometry.boundingBox = bounds;
    this.mesh.geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    this.reset();
  }

  reset(): void {
    this.elapsed = 0;
    this.update(0, 0);
  }

  // A vertical ray misses a steep wall and can see through a fold.
  // Each spoke from the axis crosses exactly one facet, even on vert.
  contact(point: THREE.Vector3, airborne = false) {
    const ray = this.spoke.ray;
    ray.origin.set(0, RADIUS, point.z);
    ray.direction.subVectors(point, ray.origin);
    const distance = ray.direction.length();
    if (airborne && (distance < RADIUS * .7 || distance > RADIUS * 1.4)) return null;
    ray.direction.normalize();
    this.spoke.far = airborne ? distance : Infinity;
    const hit = this.spoke.intersectObject(this.mesh, false)[0];
    if (!hit?.face) return null;
    point.copy(hit.point);
    return { mesh: this.mesh, y: point.y, normal: hit.face.normal, name: this.mesh.name, vert: false };
  }

  // Above the equator only speed around the tube keeps weight on the
  // wheels. As on a loop, v² / r + g cos(angle) must stay positive.
  carries(y: number, across: number, gravity: number): boolean {
    return y <= RADIUS || across * across > gravity * (y - RADIUS);
  }

  // Keep the lens inside the tube. Following only part of the arc lets
  // the skater climb across the picture with the core still in view.
  frameCamera(camera: THREE.PerspectiveCamera, rider: THREE.Vector3, dt: number, snap: boolean) {
    const follow = 1 - CAMERA.camHeight / RADIUS;
    this.target.set(rider.x * follow, RADIUS + (rider.y - RADIUS) * follow, rider.z + CAMERA.camDist);
    this.eye.lerp(this.target, snap ? 1 : 1 - Math.exp(-7 * dt));
    // A carve can send the rider back towards the lens. Keep enough
    // distance for the board to stay in frame as it dips into a trough.
    this.eye.z = Math.max(this.eye.z, this.target.z);
    camera.position.copy(this.eye);
    const bank = this.eye.x / (RADIUS * follow);
    camera.up.set(-bank * .32, 1, 0).normalize();
    const pitch = Math.tan(THREE.MathUtils.degToRad(CAMERA.camPitch));
    // Pan a little more on a narrow display, keeping the controls down -Z.
    const halfWidth = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * CAMERA.camDist;
    const lead = THREE.MathUtils.clamp(rider.x - this.eye.x, -halfWidth * .6, halfWidth * .6);
    this.target.set(rider.x - lead, this.eye.y - pitch * CAMERA.camDist, this.eye.z - CAMERA.camDist);
    camera.lookAt(this.target);
    return this.target;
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
