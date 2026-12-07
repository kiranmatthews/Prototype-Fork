export const STORM_TAKES = [
  {id: 'audio', label: 'Audio only', file: 'performance.json'},
  {id: 'kling', label: 'Kling', file: 'performance-kling.json'},
  {id: 'avatar', label: 'ElevenLabs avatar', file: 'performance-avatar.json'},
] as const;

export type StormTake = typeof STORM_TAKES[number]['id'];
export const DEFAULT_STORM_TAKE: StormTake = 'avatar';

export function stormTake(value: string | null): StormTake {
  return STORM_TAKES.find(take => take.id === value)?.id ?? DEFAULT_STORM_TAKE;
}
