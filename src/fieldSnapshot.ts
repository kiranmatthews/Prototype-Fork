/**
 * Some of an object's fields as they stood when the snapshot was taken, to be
 * put back in place later. Numbers, strings, booleans, null and three.js
 * vectors, quaternions, matrices, eulers, boxes and colours are kept, and so
 * are arrays and plain objects made of them. Objects of any other class (a
 * scene node, a map, a helper with state of its own) are refused when the
 * snapshot is taken: they need resets of their own.
 *
 * Restoring writes into what each field holds where it can, so a readonly
 * array, record or vector keeps its identity for anything holding it.
 */
export class FieldSnapshot {
  private readonly saved = new Map<string, unknown>();

  constructor(private readonly owner: object, names: readonly string[]) {
    const fields = owner as Record<string, unknown>;
    for (const name of names) {
      if (!Object.prototype.hasOwnProperty.call(fields, name))
        throw new Error(`FieldSnapshot: ${owner.constructor.name} has no field ${name}`);
      this.saved.set(name, cloneValue(fields[name], name));
    }
  }

  restore(): void {
    const fields = this.owner as Record<string, unknown>;
    for (const [name, value] of this.saved) fields[name] = restoreValue(fields[name], value);
  }
}

interface MathValue { clone(): MathValue; copy(from: MathValue): MathValue }

function isMathValue(value: object): value is MathValue {
  const flags = value as Record<string, unknown>;
  return !!(flags.isVector2 || flags.isVector3 || flags.isVector4 || flags.isQuaternion || flags.isEuler ||
    flags.isMatrix3 || flags.isMatrix4 || flags.isBox3 || flags.isColor);
}

function isPlainObject(value: object): value is Record<string, unknown> {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function cloneValue(value: unknown, path: string): unknown {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'function') throw new Error(`FieldSnapshot: ${path} is a function`);
    return value;
  }
  if (Array.isArray(value)) return value.map((item, i) => cloneValue(item, `${path}[${i}]`));
  if (isMathValue(value)) return value.clone();
  if (isPlainObject(value)) {
    const copy: Record<string, unknown> = {};
    for (const key of Object.keys(value)) copy[key] = cloneValue(value[key], `${path}.${key}`);
    return copy;
  }
  throw new Error(`FieldSnapshot: ${path} holds a ${value.constructor?.name ?? 'object'}, which it cannot keep`);
}

function restoreValue(current: unknown, saved: unknown): unknown {
  if (saved === null || typeof saved !== 'object') return saved;
  if (Array.isArray(saved)) {
    if (!Array.isArray(current)) return cloneValue(saved, '');
    current.length = saved.length;
    for (let i = 0; i < saved.length; i++) current[i] = restoreValue(current[i], saved[i]);
    return current;
  }
  if (isMathValue(saved)) {
    if (current !== null && typeof current === 'object' && current.constructor === saved.constructor) {
      (current as MathValue).copy(saved);
      return current;
    }
    return saved.clone();
  }
  const record = saved as Record<string, unknown>;
  if (current === null || typeof current !== 'object' || Array.isArray(current) || !isPlainObject(current))
    return cloneValue(record, '');
  for (const key of Object.keys(current)) if (!(key in record)) delete current[key];
  for (const key of Object.keys(record)) current[key] = restoreValue(current[key], record[key]);
  return current;
}
