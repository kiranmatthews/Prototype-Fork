import type { ReferenceRailFrame } from './referenceRailCapture';

/** Measured course coordinates and historical rider stats retained when importing or exporting a level. */
export interface SkateReferenceData {
  kind: 'thps1';
  railCapture?: Omit<ReferenceRailFrame,'unit'>;
  metresPerUnit: number;
  stats: { ollie: number; speed: number; air: number; balance?: number };
}

export function validSkateReference(value: unknown): value is SkateReferenceData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const data = value as SkateReferenceData;
  if (Object.keys(data).some(k => !['kind', 'metresPerUnit', 'stats', 'railCapture'].includes(k)) ||
      data.kind !== 'thps1' || !Number.isFinite(data.metresPerUnit) ||
      data.metresPerUnit < 0.001 || data.metresPerUnit > 1 ||
      !data.stats || typeof data.stats !== 'object' || Array.isArray(data.stats)) return false;
  const frame=data.railCapture;
  if(frame!==undefined&&(!frame||typeof frame!=='object'||Array.isArray(frame)||
    Object.keys(frame).some(k=>!['origin','axes'].includes(k))||
    !Array.isArray(frame.origin)||frame.origin.length!==3||!frame.origin.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6)||
    !Array.isArray(frame.axes)||frame.axes.length!==3||!frame.axes.every(n=>Number.isInteger(n)&&Math.abs(n)>=1&&Math.abs(n)<=3)||new Set(frame.axes.map(Math.abs)).size!==3))return false;
  return Object.keys(data.stats).every(k => ['ollie', 'speed', 'air', 'balance'].includes(k)) &&
    [data.stats.ollie, data.stats.speed, data.stats.air].every(n => Number.isInteger(n) && n >= 0 && n <= 10) &&
    (data.stats.balance === undefined || Number.isInteger(data.stats.balance) && data.stats.balance >= 0 && data.stats.balance <= 10);
}
