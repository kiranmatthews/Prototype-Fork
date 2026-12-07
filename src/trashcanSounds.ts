export const TRASHCAN_FILES = {
  trashcanCrush: 'trashcan/crumple.mp3',
  trashcanFall: 'trashcan/body-fall.mp3',
  trashcanLid: 'trashcan/lid-spin.mp3',
} as const;
export type TrashcanCue = keyof typeof TRASHCAN_FILES;
export const TRASHCAN_SOUNDS = Object.keys(TRASHCAN_FILES) as TrashcanCue[];
