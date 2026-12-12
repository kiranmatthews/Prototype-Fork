import { supportedPackEntry } from './level-pack-entries.mjs';
import { readFile } from "node:fs/promises";
import ts from "typescript";

const file = new URL("../public/levels.json", import.meta.url);
const payload = JSON.parse(await readFile(file, "utf8"));
const errors = [];
const rows = [];
// Reuse the runtime's declared allowlist; native editor primitives must not
// become unpublishable because a second handwritten enum falls behind.
const contractSource = await readFile(new URL("../src/level.ts", import.meta.url), "utf8");
const contract = ts.createSourceFile("level.ts", contractSource, ts.ScriptTarget.Latest, true);
const typesDeclaration = contract.statements.filter(ts.isVariableStatement)
  .flatMap(statement => [...statement.declarationList.declarations])
  .find(declaration => declaration.name.getText(contract) === "CUSTOM_COMPONENT_TYPES");
const declaredTypes = typesDeclaration?.initializer?.arguments?.[0];
if (!declaredTypes || !ts.isArrayLiteralExpression(declaredTypes) ||
    declaredTypes.elements.some(element => !ts.isStringLiteral(element)))
  throw new Error("Cannot inspect the runtime component type allowlist");
const componentTypes = new Set(declaredTypes.elements.map(element => element.text));
const deckTricks = new Set(["kick", "heel", "shove", "imposs", "varial"]);
// This validator reads the frozen archive only. Normalize retired rewards as the editor does.
const crateKinds = new Set([
  "wood", "bouncy", "metalbounce", "metal", "nitro", "tnt",
  "life", "multihit", "bang", "nitrobang", "empty",
]);

const finiteTuple = (value, length) =>
  Array.isArray(value) &&
  value.length === length &&
  value.every((part) => Number.isFinite(part));

if (payload?.v !== 2) errors.push("root.v must be 2");
if (!Array.isArray(payload?.levels)) errors.push("root.levels must be an array");

const ids = new Set();
for (const [levelIndex, level] of (payload.levels ?? []).entries()) {
  if (!supportedPackEntry(level)) continue;
  const label = `levels[${levelIndex}]`;
  if (!level || typeof level !== "object") {
    errors.push(`${label} must be an object`);
    continue;
  }
  if (typeof level.id !== "string" || !/^[a-z0-9_-]{1,80}$/i.test(level.id) ||
      ["__proto__", "prototype", "constructor"].includes(level.id))
    errors.push(`${label}.id must be a safe 1–80 character slug`);
  else if (ids.has(level.id)) errors.push(`${label}.id duplicates ${level.id}`);
  else ids.add(level.id);
  if (typeof level.name !== "string" || !level.name.trim())
    errors.push(`${label}.name must be a non-empty string`);

  const data = level.data;
  if (!data || typeof data !== "object") {
    errors.push(`${label}.data must be an object`);
    continue;
  }
  if (data.v !== 1) errors.push(`${label}.data.v must be 1`);
  if (data.crateLayoutRevision !== undefined && data.crateLayoutRevision !== 1)
    errors.push(`${label}.data.crateLayoutRevision must be 1 when present`);
  if (data.edgeGrindingRevision !== undefined && data.edgeGrindingRevision !== 1)
    errors.push(`${label}.data.edgeGrindingRevision must be 1 when present`);
  if (!finiteTuple(data.spawn, 3)) errors.push(`${label}.data.spawn must be three finite numbers`);
  if (!Number.isFinite(data.killY)) errors.push(`${label}.data.killY must be finite`);
  if (data.skatepark !== undefined && typeof data.skatepark !== 'boolean')
    errors.push(`${label}.data.skatepark must be boolean when present`);
  if (data.relicTime !== undefined && (typeof data.relicTime !== "number" || !Number.isFinite(data.relicTime) || data.relicTime < 0.01 || data.relicTime > 86400))
    errors.push(`${label}.data.relicTime must be 0.01–86400 seconds when present`);
  if (data.medalTimes !== undefined) {
    const t = data.medalTimes;
    if (!t || !['gold','silver','bronze'].every(key => typeof t[key] === 'number' && Number.isFinite(t[key]) && t[key] >= .01 && t[key] <= 86400)
      || !(t.gold <= t.silver && t.silver <= t.bronze)) errors.push(`${label}.data.medalTimes must be ordered gold <= silver <= bronze, in 0.01–86400 seconds`);
  }
  if (!Array.isArray(data.components)) {
    errors.push(`${label}.data.components must be an array`);
    continue;
  }

  let gates = 0;
  let minX = data.spawn?.[0] ?? 0;
  let maxX = minX;
  let minZ = data.spawn?.[2] ?? 0;
  let maxZ = minZ;
  for (const [componentIndex, component] of data.components.entries()) {
    const path = `${label}.data.components[${componentIndex}]`;
    if (!component || typeof component !== "object") {
      errors.push(`${path} must be an object`);
      continue;
    }
    if (typeof component.t !== "string" || !component.t)
      errors.push(`${path}.t must be a non-empty string`);
    else if (!componentTypes.has(component.t))
      errors.push(`${path}.t has unsupported component type ${component.t}`);
    if (!finiteTuple(component.p, 3)) errors.push(`${path}.p must be three finite numbers`);
    else {
      minX = Math.min(minX, component.p[0]);
      maxX = Math.max(maxX, component.p[0]);
      minZ = Math.min(minZ, component.p[2]);
      maxZ = Math.max(maxZ, component.p[2]);
    }
    if (component.s !== undefined && !finiteTuple(component.s, 3))
      errors.push(`${path}.s must be three finite numbers when present`);
    if (
      component.pts !== undefined &&
      (!Array.isArray(component.pts) ||
        component.pts.some(
          (point) =>
            !Array.isArray(point) ||
            point.length < 2 ||
            point.length > 5 ||
            point.some((part) => !Number.isFinite(part)),
        ))
    )
      errors.push(`${path}.pts must contain finite 2–5 number points when present`);
    if (component.t === "gate") gates += 1;
    if (
      component.t === "crate" &&
      component.kind !== undefined &&
      !crateKinds.has(["mask", "mystery"].includes(component.kind) ? "wood" : component.kind)
    )
      errors.push(`${path}.kind has unsupported crate kind ${component.kind}`);
    if (
      (component.t === "trickgate" || component.t === "trickrail") &&
      component.trick !== undefined &&
      !deckTricks.has(component.trick)
    )
      errors.push(`${path}.trick must be kick, heel, shove, imposs, or varial`);
    if (
      component.t === "returnportal" &&
      component.to !== undefined &&
      !finiteTuple(component.to, 3)
    )
      errors.push(`${path}.to must be three finite destination numbers when present`);
    if (
      (component.t === "woodpath" || component.t === "wallpath") &&
      component.pts !== undefined &&
      component.pts.length < 2
    )
      errors.push(`${path}.pts must contain at least two path nodes`);
    if (
      component.t === "wallpath" &&
      ((!component.pts && component.len !== undefined && component.len < 1) ||
        (component.w !== undefined && component.w < 0.1) ||
        (component.rise !== undefined && component.rise < 0.2) ||
        (component.collisionHeight !== undefined && component.collisionHeight < 0.2))
    )
      errors.push(`${path} wallpath thickness/height fields must be positive`);
    if (
      component.widths !== undefined &&
      (!Array.isArray(component.widths) ||
        component.widths.some((value) => !Number.isFinite(value) || value <= 0) ||
        (component.pts && component.widths.length !== component.pts.length))
    )
      errors.push(`${path}.widths must be positive finite values matching pts`);
    if (
      (component.t === "trampoline" || component.t === "speedpad") &&
      component.speed !== undefined &&
      (!Number.isFinite(component.speed) || component.speed <= 0)
    )
      errors.push(`${path}.speed must be a positive finite launch/boost speed`);
    if (
      component.t === "trickgate" &&
      component.radius !== undefined &&
      (!Number.isFinite(component.radius) || component.radius <= 0)
    )
      errors.push(`${path}.radius must be positive when present`);
    for (const key of ["spacing", "baySpacing", "supportDepth"]) {
      if (
        component[key] !== undefined &&
        (!Number.isFinite(component[key]) || component[key] <= 0)
      )
        errors.push(`${path}.${key} must be positive and finite when present`);
    }
    for (const key of ["yaw", "exitYaw", "amp", "cycle", "range", "rise", "w", "coverage", "radius", "collisionHeight"]) {
      if (component[key] !== undefined && !Number.isFinite(component[key]))
        errors.push(`${path}.${key} must be finite when present`);
    }
    if (component.bounce !== undefined &&
        (!["trampoline", "mover"].includes(component.t) || !Number.isFinite(component.bounce) ||
          component.bounce < .1 || component.bounce > 160))
      errors.push(`${path}.bounce must be a trampoline or mover launch speed from 0.1 to 160 m/s`);
    if (
      component.t === "trampoline" &&
      component.amp !== undefined &&
      component.amp < 1
    )
      errors.push(`${path}.amp must be at least 1 when present`);
    if (
      component.t === "speedpad" &&
      component.cycle !== undefined &&
      component.cycle <= 0
    )
      errors.push(`${path}.cycle must be positive when present`);
    if (
      component.t === "grindosaurus" &&
      ((component.range !== undefined && component.range < 0) ||
        (component.speed !== undefined && component.speed < 0) ||
        (component.coverage !== undefined &&
          (component.coverage < 0.1 || component.coverage > 1)))
    )
      errors.push(`${path} Grindosaurus range/speed/coverage are out of range`);
    if (
      component.t === "angryball" &&
      ((component.w !== undefined && component.w < 0) ||
        (component.rise !== undefined && component.rise < 0.5) ||
        (component.radius !== undefined && component.radius < 0.25) ||
        (component.range !== undefined && component.range < 1) ||
        (component.speed !== undefined && component.speed < 0))
    )
      errors.push(`${path} Angry Ball profile fields are out of range`);
    for (const key of [
      "scaffold",
      "supports",
      "rails",
      "terrainSupports",
      "airOnly",
      "solid", "scenerySolid",
      "edgeGrinding",
    ]) {
      if (component[key] !== undefined && typeof component[key] !== "boolean")
        errors.push(`${path}.${key} must be boolean when present`);
    }
    if (component.grindTopTriangles !== undefined) {
      const triangles = Array.isArray(component.indices) ? component.indices.length / 3 :
        Array.isArray(component.vertices) ? component.vertices.length / 9 : 0;
      if (component.t !== 'mesh' || !Number.isSafeInteger(component.grindTopTriangles) ||
          component.grindTopTriangles < 0 || component.grindTopTriangles > triangles)
        errors.push(`${path}.grindTopTriangles must select a bounded prefix of mesh triangles`);
    }
  }
  if (data.hudMode !== "hub" && !data.skatepark && gates !== 1) errors.push(`${label} must contain exactly one finish gate (found ${gates})`);
  rows.push({
    id: level.id,
    components: data.components.length,
    span: `${(maxX - minX).toFixed(1)} × ${(maxZ - minZ).toFixed(1)}`,
  });
}

if (errors.length) {
  console.error(`Level validation failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Validated ${rows.length} published level(s).`);
  console.table(rows);
}
