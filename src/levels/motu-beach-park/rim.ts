import type { Site } from './site';

// THE RIM and what stands round the fire: the start gate, the fires, the watchers, the planting at the mountain's foot.

export function rim({ plan }: Site): void {
  const z = plan.zone('Rim dressing');
  z.palm([-34, 0, 49], 12);
}
