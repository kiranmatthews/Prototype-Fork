import type { MedalTimes } from './campaign';

/** Campaign layouts that replaced an earlier course. The map and menus need
 * these IDs, titles and targets even before we download a level's geometry. */
export interface CourseVersion {
  id: string;
  name: string;
  bonusName?: string;
  /** Only the room was rebuilt here. Keep the existing main course. */
  roomOnly?: true;
  medalTimes?: MedalTimes;
  relicTime?: number;
}

export const COURSE_VERSIONS: Readonly<Record<string, CourseVersion>> = {
  'treehouse-trail': { id: 'treehouse-trail-greybox', name: 'Treehouse Trail', bonusName: 'Bonus: Canopy Cache',
    medalTimes: { gold: 210, silver: 290, bronze: 420 } },
  'beachside-run': { id: 'banana-bay-greybox', name: 'Banana Bay', bonusName: 'Bonus: Lifeguard Lockup',
    medalTimes: { gold: 360, silver: 430, bronze: 520 } },
  'rumblewater-run': { id: 'ripcord-river-greybox', name: 'Ripcord River', bonusName: 'Bonus: Sluicekeeper’s Cache',
    medalTimes: { gold: 150, silver: 175, bronze: 215 } },
  'jungle-cup': { id: 'motu-beach-invitational-greybox', name: 'Motu Beach Invitational' },
  'waterpark-cup': { id: 'deadwater-cup-greybox', name: 'Deadwater Cup' },
  'jungle': { id: 'jungle-ruins-greybox', name: 'Jungle Ruins', bonusName: 'Bonus: Fern Reliquary', relicTime: 480 },
  'custard-creek': { id: 'sunset-safari-greybox', name: 'Current Affair', bonusName: 'Bonus: Willowmill Cache',
    medalTimes: { gold: 272, silver: 340, bronze: 445 } },
  'waterfall-climb': { id: 'waterfall-climb-greybox', name: 'Slimewire Stream', bonusName: 'Bonus: Slimewire Stream',
    medalTimes: { gold: 205, silver: 250, bronze: 315 } },
  'tribal-run': { id: 'tribal-run-greybox', name: 'Tribal Run', bonusName: 'Bonus: The Resonance Vault',
    medalTimes: { gold: 98, silver: 125, bronze: 165 } },
  'test-course': { id: 'uga-ambush-greybox', name: 'Uga Ambush', bonusName: 'Bonus: Quayside Cargo', roomOnly: true },
  'drowned-crown': { id: 'merchant-wreck-greybox', name: 'The Merchant Wreck', bonusName: 'Bonus: The Captain’s Last Ledger',
    medalTimes: { gold: 160, silver: 210, bronze: 280 } },
  'coastal': { id: 'beach-street-greybox', name: 'Beach Street', bonusName: 'Bonus: Rooftop Deliveries' },
  'waterpark': { id: 'deadwater-park-greybox', name: 'Deadwater Park', bonusName: 'Bonus: Deadwater Valve House',
    medalTimes: { gold: 120, silver: 155, bronze: 195 } },
  'codex-switchback': { id: 'haunted-hassle-greybox', name: 'Haunted Hassle', bonusName: 'Bonus: Haunted Hassle',
    medalTimes: { gold: 125, silver: 156, bronze: 210 } },
  'hollowwake-descent': { id: 'tunnelbore-tracks-greybox', name: 'Tunnelbore Tracks', bonusName: 'Bonus: Willowmill Cache',
    medalTimes: { gold: 175, silver: 215, bronze: 280 } },
  'carlisle-coast': { id: 'carlisle-coast-greybox', name: 'Carlisle Coast', bonusName: 'Bonus: Springtide Skippers',
    medalTimes: { gold: 270, silver: 330, bronze: 420 } },
  'rooftop-relay': { id: 'hogsworth-harbour-greybox', name: 'Hogsworth Harbour', bonusName: 'Bonus: The Storm Parlour',
    medalTimes: { gold: 48, silver: 75, bronze: 110 } },
  'maynard-course-5': { id: 'cinder-sanctum-greybox', name: 'Cinder Sanctum', bonusName: 'Bonus: Cinder Vault',
    medalTimes: { gold: 136, silver: 180, bronze: 250 } },
  'maynard-boss': { id: 'powderkeg-peak-greybox', name: "Jungle's Edge", bonusName: 'Bonus: Cold Storage',
    medalTimes: { gold: 165, silver: 195, bronze: 240 } },
  'nightworks-after-hours': { id: 'guptus-eruptus-greybox', name: 'Guptus Eruptus', bonusName: 'Bonus: Caldera Counterweights',
    medalTimes: { gold: 110, silver: 135, bronze: 170 } },
  'secret-4': { id: 'rolling-bones-greybox', name: 'Rolling Bones', bonusName: 'Bonus: Moonbone Vault',
    medalTimes: { gold: 195, silver: 225, bronze: 270 } },
};
