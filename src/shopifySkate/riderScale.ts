/** In these parks the stock rider stands 1.70 m board-to-crown. BoneMan's
 * upright rig measures 2.72 m, and his movement is authored at that size: his
 * speeds, jumps, gravity, reach and body are all lengths in his own metres.
 * Shrinking the model alone leaves him moving like the larger figure.
 *
 * So he is not shrunk. He lives in rider space: the park enlarged about the
 * world's origin until its rider is his size. Colliders, rails, copings and
 * checkpoints are enlarged on the way in. His pose, velocity and camera are
 * reduced on the way out, and the renderer draws his whole scene at the
 * park's scale. Everything he does keeps its proportion to him. */
export const RIDER_SCALE = 1.70 / 2.72;
/** Rider-space metres in one park metre. */
export const PARK_SCALE = 1 / RIDER_SCALE;
