import type { SkaterRagdoll } from './skaterRagdoll';

// A fall starts from the animated skeleton. Even a tiny change in a joint's
// release angle can change a collision, then the whole route after the fall.
// These are the solver readings used by movement, sampled BEFORE the next
// solve. The local skeleton still tumbles and gets up during playback.
export interface BailFeedback {
  vx: number;
  vz: number;
  upright: number;
  pinned: boolean;
  ready: boolean;
  canPush: boolean;
  perched: boolean;
  rail?: { x: number; y: number; z: number; vy: number; low: number; high: number };
}

export function readBailFeedback(body: SkaterRagdoll, pinned: boolean): BailFeedback {
  const { velocity, center, sense, behavior } = body;
  const feedback: BailFeedback = {
    vx: velocity.x, vz: velocity.z, upright: sense.upright, pinned,
    ready: behavior.ready, canPush: behavior.canPush, perched: body.perchedOnRail,
  };
  // On a bar the solver also owns the rider's position and vertical flight.
  if (body.railFree) feedback.rail = {
    x: center.x, y: center.y, z: center.z, vy: velocity.y,
    low: body.boundsMin.y, high: body.boundsMax.y,
  };
  return feedback;
}

/** Full precision matters here. One row per physical tumble tick, none during ordinary play. */
export type BailFrame = [
  frame: number, vx: number, vz: number, upright: number, flags: number,
  ...rail: [] | [x: number, y: number, z: number, vy: number, low: number, high: number],
];

const PINNED = 1, READY = 2, CAN_PUSH = 4, PERCHED = 8;

export function packBail(frame: number, b: BailFeedback): BailFrame {
  const flags = (b.pinned ? PINNED : 0) | (b.ready ? READY : 0) |
    (b.canPush ? CAN_PUSH : 0) | (b.perched ? PERCHED : 0);
  const r = b.rail;
  return r ? [frame, b.vx, b.vz, b.upright, flags, r.x, r.y, r.z, r.vy, r.low, r.high]
    : [frame, b.vx, b.vz, b.upright, flags];
}

export function unpackBail(row: BailFrame): BailFeedback {
  const [, vx, vz, upright, flags] = row;
  const feedback: BailFeedback = {
    vx, vz, upright, pinned: !!(flags & PINNED), ready: !!(flags & READY),
    canPush: !!(flags & CAN_PUSH), perched: !!(flags & PERCHED),
  };
  if (row.length === 11) {
    const [, , , , , x, y, z, vy, low, high] = row;
    feedback.rail = { x, y, z, vy, low, high };
  }
  return feedback;
}

export function validBailFrames(rows: unknown, frames: number): rows is BailFrame[] {
  if (!Array.isArray(rows) || rows.length > frames) return false;
  let last = -1;
  for (const row of rows) {
    if (!Array.isArray(row) || (row.length !== 5 && row.length !== 11)) return false;
    for (const n of row) if (!Number.isFinite(n)) return false;
    const [frame, , , upright, flags] = row;
    if (!Number.isInteger(frame) || frame <= last || frame >= frames ||
        Math.abs(upright) > 1.000001 || !Number.isInteger(flags) || flags < 0 || flags > 15 ||
        (row.length === 11 && row[9] > row[10])) return false;
    last = frame;
  }
  return true;
}
