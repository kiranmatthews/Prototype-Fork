import { campaignLevelById } from '../campaign';

/** Each brother can be spoiling for it, bruised, battered, or out cold. */
export type Hurt = 0 | 1 | 2 | 3;
export interface GangHurt { l: Hurt; r: Hurt; b: Hurt; }

export type BossCast =
  | { id: 'luke'; knockedOut?: () => boolean }
  | { id: 'petra'; glasses: () => boolean }
  // Is he laughing at a dead rider? And once he is beaten: still in the air, on his pole again, or on it with a crow on his head?
  // (Without the two of them he never laughs, and is on it at once.)
  | { id: 'hank'; gloat?: () => boolean; fate?: () => 'aloft' | 'landed' | 'perched' }
  | { id: 'utu'; hurt: Readonly<GangHurt>; struck: (side: 'l' | 'r') => boolean }
  | { id: 'tide' };

const names: Record<BossCast['id'], string> = { luke: 'Monkey Luke', petra: 'Madame Petra Fye', utu: 'The Utu Boys', hank: 'Hank Haywire', tide: 'King Tide' };

/** Load only this encounter's sheet. The level owns the decoded images, including on a retry. */
export class BossPlate {
  readonly name: string;
  readonly ready: Promise<void>;
  readonly portraits: HTMLImageElement | null;
  readonly gauge: HTMLImageElement | null;
  /** A checkpoint can remove exactly one pip, or not change health at all. */
  restart = 0;

  constructor(readonly cast: BossCast) {
    this.name = cast.id === 'luke' ? campaignLevelById('caldera-vert')?.name ?? names.luke : names[cast.id];
    const decoding: Promise<void>[] = [];
    const load = (file: string) => {
      if (typeof WebGL2RenderingContext === 'undefined') return null;
      const image = new Image();
      image.src = `${import.meta.env.BASE_URL}boss-hud/${file}.png`;
      // A missing illustration mustn't lock the player behind the level reveal.
      decoding.push(image.decode().catch(() => console.warn('Boss HUD art unavailable:', file)));
      return image;
    };
    this.portraits = load(cast.id);
    this.gauge = load('gauge');
    this.ready = Promise.all(decoding).then(() => undefined);
  }
}
