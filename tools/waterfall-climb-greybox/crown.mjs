import { grid, reach } from './kit.mjs';
import { CROWN, LOCK, FOUNTAIN, heading } from './course.mjs';

export function crown(level) {
  const { scene, add, point, rock, block, post, moss, lily, pool, stream, falls, fruit, cp, boxes, sluice, shift, chevron } = reach(level, CROWN, true);
  scene(15, 'Salmon run');
  rock('The high steps', 15, 24.5, 82.4, 6, 0, 78);
  cp(22, 82.4);
  pool('Salmon run', 24.5, 86, 80);
  moss('Salmon run', [[24.5, 82.4, 6], [28, 81.45, 5.6], [29, 81.45, 5.6]]);
  rock('Salmon · launch', 29, 33.5, 81.45, 5.6, 0, 78);
  chevron(32.4, 81.45);
  // The whole bar resets inside the bank. Its nose reaches running height
  // at 59.34, behind the opening between the two piers.
  stream('Salmon · upstream', 43.4, 80, 7.5, 4, 10.5, 2.625, 2.2);
  for (const side of [-1, 1])
    post('Salmon · outlet pier', 58.8, 60.7, 79, 1.65, side * 2.05, 2.36);
  post('Salmon · outlet recess', 59.15, 60.7, 79, 2.45, 0, 2.36);
  block('Salmon · outlet', 58.7, 60.7, 81.82, 5.8, 0, .46);
  moss('Salmon · run out', [[60.7, 81.82, 5.8], [63, 81.82, 5.8], [68, 81.43, 5.7], [69.25, 81.43, 5.7]]);
  chevron(59.65, 81.82);
  lily('Head of the shoal', 74.25, 80.52, 0, 8.6, 6.8, { along: .28, phase: .25, period: 4, bounce: 36 });
  rock('The overlook', 80, 91, 96.35, 6, 0, 77);
  fruit([26, 82.65], [31, 82.25], [35.5, 83.5], [39, 82], [44, 83.35], [48.6, 82], [53.5, 83.35], [57, 83.5],
    [61, 82.65], [65, 82.5], [69, 82.25], [74.25, 85.5], [75.75, 90], [77.35, 94], [79.25, 97.85],
    [81.55, 100], [83.85, 100.5], [86.25, 98.5]);

  scene(16, 'Eye of the falls');
  cp(88, 96.35);
  pool('The eye', 86, 123, 90.9);
  // Keep a drop from the crystal to the moving spring below the heavy
  // landing threshold. A normal bounce exits right, a held one reaches
  // the sandstone end of the fuse shelf. All of that stone is blast-safe.
  rock('Stair down · one', 91, 95.5, 94.95, 6, 0, 89);
  rock('Stair down · two', 95.5, 100, 93.55, 6, 0, 89);
  rock('Stair down · three', 100, 105.5, 92.15, 6, 0, 89);
  lily('The eye', 111, 91.42, 0, 8.65, 6.5, { along: .7, period: 3.8, bounce: 23.45 });
  block('Fuse shelf', 94.75, 104, 102.1, 9.5, -2.25, 1.15, '#ffcb69');
  block('Fuse · shelter', 104, 106.3, 102.1, 9.5, -2.25, 1.15);
  boxes('Eye · light the fuse', 100.3, 102.1, 0, ['T']);
  // Blast the buried switch from the red lid. Both sides of the switch
  // are live, including the approach from the rope on a very high bounce.
  boxes('Eye · seal the climb', 96.524, 102.1, 0, ['NN', 'GNNN', 'NNNNNN']);
  block('Crystal balcony', 96, 105.6, 110.35, 9.5, -2.25, 1.25, '#ffcb69');
  // Close the pickup itself on all four sides in the side-on play plane.
  // After the blast it floats one box above the gold floor, in walking reach.
  boxes('Eye · crystal cage', 102.4, 110.35, 0, ['NNNNN', 'N   N', 'N   N', 'N   N', 'NNNNN']);
  // Leave the whole swing, including the rider at the knot, clear of
  // the live stack. The jump from the shelf still goes left, then up.
  const braid = 92.4;
  add('wallpath', 'Eye · rope beam', {
    p: point(braid, 113.38, -12.7), pts: [[0, 0], [0, 12.7]], w: .68, rise: .44,
    curve: 'corner', solid: false, tex: 'solid', color: '#896039',
  });
  add('ropeswing', 'Eye · climb the braid', { p: point(braid, 113.55), len: 9, amp: .1, speed: 1.2 });
  add('crystal', 'Inside the eye', { p: point(102.4, 110.35 + grid) });
  fruit([93.4, 95.8], [98, 94.4], [103, 93], [107, 94.5], [111, 93], [112.3, 96],
    [114.1, 98.5], [116.1, 100], [118.4, 100], [121, 97.85]);
  fruit([110, 97], [109, 100.5], [107.2, 103.5], [105.3, 104.25],
    [94.9, 104.7], [braid, 105.6], [braid, 108], [braid, 110.4],
    [94.65, 112.65], [97.4, 112.9], [98.75, 111.25]);
  rock('The far side of the eye', 117.8, 131, 96.35, 6, 0, 84);
  boxes('Side of the eye', 123.4, 96.35, 0, ['ww', 'w']);
  pool('The hanging shelf', 123, 164, 95.15);
  moss('Needle', [[133.6, 97.45, 5.2], [140, 97.45, 4.2], [146, 96.6, 5.2]]);
  lily('Off the needle', 151.5, 95.67, 0, 7.4, 6, { along: 1, period: 4, bounce: 30 });
  rock('The last gate', 158.25, 166, 106.15, 7, 0, 93);
  fruit([132.4, 99], [137, 98.25], [143.6, 97.7], [148.35, 99], [153, 100],
    [154.9, 104.2], [157, 108], [159.3, 109.7], [161.6, 107.45]);

  scene(17, 'Two falling doors');
  cp(164.6, 106.15);
  // A smaller echo of the mill. The inside line around the pillar is
  // shorter, the outside shows the two doors and their landing at once.
  pool('Behind the curtain', 164, 196, 104.85, 26);
  rock('Back of the needle', 166, 196, 106.15, 9, 0, 101);
  post('Needle core', 169, 191, 100, 4.5, -10, 33);
  falls('Spray off the needle', 171, 188, 104.85, 130, -7.6);
  chevron(169, 106.15, 0, 0, true); chevron(188, 106.15, 0, 0, true);
  fruit([168, 107], [174, 107, -.5], [180, 107, -1], [186, 107, -.5], [192, 107]);
  shift(LOCK - CROWN);
  rock('Behind the first door', 164, 176, 106.15, 8.5, 0, 102);
  pool('High lock', 164, 213, 104.85);
  sluice('Door one · a spin in the air', 175.65, 107.45, 0, 9.55, 5.2, 4);
  lily('Under the door', 191.3, 105.37, 0, 7.5, 8.5, { along: .85, phase: .2, period: 4.6 });
  lily('The second door', 200.8, 105.37, 0, 7.8, 8.7, { along: 1.15, phase: .2, period: 4.6, bounce: 28 });
  rock('The hinge', 206.65, 218, 114.15, 9, 0, 103);
  pool('The breach', 213, 264, 108.75);
  moss('The door is a slide', [[218, 114.15, 9], [224, 113.35, 9, 0, -.45], [233.95, 110.25, 9]], .54, .24);
  // The upright slide is set down in front of him while the leaf throws him up to it.
  level.components.at(-1).cue = {
    by: 'runner', zone: [...point(195, 109), 13, 24, 9], seconds: 1.25, ease: 'fall', dust: 2,
    from: { turn: 91, axis: [Math.cos(heading(LOCK + 218) * Math.PI / 180), 0, Math.sin(heading(LOCK + 218) * Math.PI / 180)], pivot: point(218, 114.15) },
  };
  lily('The long brake', 242, 109.27, 0, 12.4, 9.4, { along: .9, period: 4 });
  lily('The bell', 254, 109.27, 0, 7.7, 8.5, { along: .9, period: 4, bounce: 31 });
  rock('Belfry', 260.7, 294, 120.5, 10, 0, 107);
  chevron(268, 120.5, 0, 0, true); chevron(285, 120.5, 0, 0, true);
  fruit([265, 121.35], [271, 121.35], [277, 121.35], [283, 121.35], [289, 121.35]);
  boxes('Ring the bell', 260, 129.7, 0, ['w', 'wL']);
  fruit([172.8, 107.7], [176.5, 109.45], [181.5, 108.35], [187.3, 109.85], [195.7, 107.8], [202.1, 110],
    [204, 113.85], [206, 116.9], [208.1, 118], [211, 115], [218.4, 115], [224, 114.2], [229, 112.55], [232.8, 111.45],
    [236.4, 112.35], [242, 110.1], [249, 111.65], [255.35, 113.6], [257.35, 118.2], [259, 121.3], [261.6, 124.1]);

  scene(18, 'The fountain');
  pool('Around the bell', 264, 290, 119.1, 27);
  shift(FOUNTAIN - LOCK);
  rock('Fountain approach', 268, 276, 120.5, 7.5, 0, 110);
  cp(270, 120.5);
  // One tap, three springs. The pockets of water rise with the player. Their upstream
  // boundary is far enough back for the previous flower to lift him clear of the lip.
  pool('Fountain · first', 264, 286.05, 119.1);
  lily('Fountain I', 281.5, 119.62, 0, 7.1, 6.5, { along: .5, period: 4, bounce: 26 });
  pool('Fountain · second', 286.05, 297.4, 125.6, 22, 119.1);
  lily('Fountain II', 290.9, 126.12, 0, 8.1, 6.7, { along: .55, period: 4, phase: .75, bounce: 28 });
  pool('Fountain · third', 297.4, 316, 133.75, 22, 125.6);
  lily('Fountain III', 303.1, 134.27, 0, 10.75, 8.5, { along: .28, period: 4, phase: .5, bounce: 35.5 });
  rock('Fountain rim', 310.25, 337, 145.85, 7, 0, 132);
  fruit([273, 121.35], [277.75, 122.8], [282.5, 123.45], [284, 127.1], [286, 129.75], [288.2, 130],
    [291.1, 129], [292.6, 133.3], [295, 137.6], [297.3, 138.7], [299, 137.85],
    [301.7, 139], [303.55, 144.1], [305.6, 148.7], [308.3, 152.2], [310.7, 153.75], [313, 151.6], [316, 146.7]);

  scene(19, 'The source');
  cp(328, 145.85);
  pool('At the source', 316, 356, 144.5);
  lily('Queen of the river', 343.3, 145.02, 0, 8.9, 8, { along: 1.25, period: 5, bounce: 39 });
  rock('Above the clouds', 351.5, 366, 163.45, 8, 0, 142);
  pool('Headwater', 356, 418, 161.65);
  moss('Where the river starts', [[366, 163.45, 8], [376, 162.5, 9], [384, 162.5, 9]]);
  rock('Home', 384, 411, 162.5, 10, 0, 160);
  boxes('Freight over the source', 348.5, 172.2, 0, ['w', 'w', 'w']);
  boxes('The last catch', 387, 162.5, 0, ['w', 'ww', 'w']);
  // Meet the top of the warp plinth without a ledge grab on the last stride.
  add('ramp', 'Approach to the spring', { p: point(395.5, 162.5), len: 6, rise: .68, w: 4, yaw: -90, tex: 'solid', color: '#f6e7b5' });
  add('gate', 'Headwater arch', { p: point(400, 162.5), yaw: 90, w: 8 });
  fruit([321, 146.7], [334, 146.7], [339.2, 148.3], [343.5, 149.15], [345, 154.4], [346.6, 159.5], [348.3, 163.6],
    [350, 166.5], [355, 168.55], [357, 167.45], [359, 164.3], [364, 164.3], [370, 163.9],
    [376, 163.35], [382, 163.35], [392, 163.35], [396, 163.35]);

  scene(104, 'Curtains · high falls');
  shift(CROWN - FOUNTAIN);
  for (const [a, b, y, h, u] of [[19, 42, 77, 122, -12], [46, 72, 78, 146, -7],
    [83, 97, 83, 124, -12], [106, 122, 85, 130, -12], [134, 156, 92, 154, -7],
    [168, 184, 103, 133, -11], [187, 209, 101, 169, -8], [220, 237, 107, 165, -9],
    [245, 263, 105, 141, -8], [270, 286, 117, 164, -7], [286, 296, 124, 164, -9],
    [296, 311, 131, 164, -11], [332, 354, 142, 163, -8]]) {
    const extra = a < 164 ? 0 : a < 268 ? LOCK - CROWN : FOUNTAIN - CROWN;
    falls('Veil', a + extra, b + extra, y, h, u);
  }
  for (const [a, b, y, h] of [[18, 82, 77, 132], [82, 134, 82, 123], [134, 165, 92, 145],
    [197, 295, 101, 150], [326, 411, 110, 163]]) post('Basalt face', a, b, y - 10, 5, -15, h - y + 10);
  post('Eye · dark recess', 97, 106, 87, 2.5, -8, 31);
  shift(FOUNTAIN - CROWN);
  // The water comes from under the gate. Beyond its lip there is only sky.
  post('The spring · left jamb', 392.5, 395, 159, 4, -8, 18);
  post('The spring · right jamb', 405, 407.5, 159, 4, -8, 18);
  post('The spring · lintel', 392.5, 407.5, 177, 4, -8, 2.2);
  falls('The last ribbon', 395, 405, 161.65, 177, -7);
}
