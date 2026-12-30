import assert from 'node:assert/strict';
import { walker } from './foot.mjs';

// Begin on foot at C7 and return to the same landing via the far ring.
export function oldAdit(r) {
  const { p, l, until, stepFor } = r;
  const { aim, go, spin, jump, launch } = walker(r);
  // Start running as each press rises. Waiting for the top leaves too little
  // time to accelerate from rest and reach the pocket before the next slam.
  function crossOnRise(x) {
    const press = l.crushers.find((c) => Math.abs(c.x - x) < 0.1);
    until(
      () => {
        const phase = ((l.time + press.phase) % press.cycle) / press.cycle;
        return phase > 0.85 && phase < 0.9;
      },
      {},
      { label: 'Adit press at ' + x, maxFrames: 170 },
    );
  }
  go(88.7, -611.8);
  launch(88.7, -614.7, 85.5, -614.7, 27.6);
  until(
    () => p.pos.x > 495,
    () => aim(84.5, -615.7),
    { label: 'Adit entrance', maxFrames: 120 },
  );
  stepFor(18);

  go(507, 0);
  spin();
  go(509, 0.4);
  // Spin through the pair on ice, then jump toward the outside of the lane
  // before sliding into the Nitro at the wall.
  jump(516.6, 0.15, 0.8, { twice: true });
  go(517.55, 0, true, false);
  jump(521.9, 1, 0.8);
  jump(527.7, 0.4, 1.6, { twice: true });
  jump(532.5, 0, 2.2);
  jump(537.4, 0, 2.8);

  go(538.75, 0);
  crossOnRise(541.3);
  go(544.3, 0);
  spin();
  crossOnRise(547.3);
  go(553.7, 0);
  jump(560.6, 0, 3.6, { twice: true, spin: true });
  go(562.9, 0, true);
  jump(568, 0, 4.4, { twice: true });
  go(568.1, 0);
  spin();
  go(570.5, 0);
  launch(573.2, 0, 576.9, 0, 12.9);
  go(578.6, 0);
  go(581, 0);
  spin(3);
  assert(
    l.colouredGemPickups.some((g) => g.colour === 'blue' && g.collected),
    'Missed the blue gem',
  );
  const left = l.crates.filter((c) => c.alive && !c.metalBounce && c.mesh.position.x > 495);
  assert(left.length === 1 && left[0].nitro, 'Only the Nitro should remain in the Adit');
  until(
    () => p.pos.x < 100,
    () => aim(584.2, -1.9),
    { label: 'Adit return', maxFrames: 160 },
  );
  stepFor(18);
  go(88.6, -610.3);
}
