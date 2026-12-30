// Clumps are planted at named shores, in the same running metres as the
// platforms. The individual pieces remain ordinary editable scenery.
import { place, heading, FALLS, MILL, UPPER, CROWN, LOCK, FOUNTAIN } from './course.mjs';
import { reach } from './kit.mjs';

function shore(level, point, facing) {
  const { scene, bank } = reach(level, 0);
  let grp;
  function group(id, nm) {
    grp = id;
    scene(id, nm);
  }
  function plant(nm, dkind, vr, w, s, y, u, turn, tilt = 0) {
    level.components.push({
      t: 'decor', nm, grp, dkind, vr, tn: 1, w, p: point(s, y, u),
      yaw: facing(s) + turn, ...(tilt && { amp: tilt }), solid: false, scenerySolid: false,
    });
  }
  // Broad spotted ears, fine red plumes and the blue ruff at the waterline.
  function ears(s, y, u, size, turn) {
    const way = Math.sign(u), v = size > 2.9 ? 1 : 3;
    plant('Violet elephant ears', 'grovetaro', v, size, s, y - .08, u, turn, way * 6);
    plant('Sulphur spikes', 'grovereed', 1, .47*size, s + size*.85, y, u - way*.21, turn+54);
    plant('Sea glass fern', 'grovefern', 3, .56*size, s - size*.78, y, u - way*.72, turn-42);
    plant('Blue fingers', 'groveshoot', 0, .95*size, s + size*.25, y, u - way*1.03, turn+10);
  }
  function fan(s, y, u, size, turn) {
    plant('Ink fan', 'grovebanana', turn < 0 ? 0 : 1, size, s, y - .21, u, turn);
    plant('Reed fire', 'grovereed', 3, 1.28*size, s - size*1.43, y, u, turn-18);
    plant('Sea glass fern', 'grovefern', 1, size*1.48, s + size*1.22, y, u - Math.sign(u)*.92, turn+47);
  }
  function bloom(s, y, u, size) {
    const turn = (s*37)%211, sign = Math.sign(u);
    plant('Lantern lotus', 'grovelotus', 0, size, s, y, u, turn);
    plant('Star hyacinth', 'grovelotus', 1, size*.68, s - size*.87, y, u-sign*.64, turn-121);
  }
  function spill(s, y, u, w, tilt, pair = false) {
    const sign = Math.sign(u);
    plant('Washed-up waste', 'grovedrum', 0, w, s, y - .13*w, u, sign*12, tilt);
    plant('Outcrop', 'groverock', 1, 1.34, s+.51, y-.86, u+sign*1.48, 31);
    plant('Oil-stained rocks', 'groverock', 2, .9, s-1.7, y-.47, u+sign*.58, -12);
    plant('Blue fingers', 'groveshoot', 3, 2.1, s-1.6, y, u-sign*.48, 54);
    if (pair) plant('Leaking drum', 'grovedrum', 0, w*.85, s+2.25, y-.24*w, u+sign*.58, -sign*25, -tilt*1.8);
  }
  return { group, ears, fan, bloom, spill, bank };
}

export function wetland(level) {
  // The drums face the chase camera, then turn towards the lens for each
  // side view. No foreground silhouettes across the side-scrolling lane.
  const { group, ears, fan, bloom, spill, bank } = shore(level, place, s => {
    const profile = (s >= FALLS+20 && s < FALLS+280) || (s >= CROWN+19 && s <= CROWN+164) || s >= FOUNTAIN+264;
    return (profile ? 90 : 0) - heading(s);
  });

  group(106, 'Banks · Reedwater to the lower falls');
  const low = -.52;
  ears(5, low, -9.5, 2.6, -14);
  spill(11.5, low, -8.75, 3.13, 8, true);
  fan(16.8, low, -9.6, 1.38, 35);
  bloom(21.4, low, -8.3, 2);
  fan(7.6, low, 9.3, 1.12, -60);
  ears(15, low, 8.8, 3.36, 82);
  bloom(11, low, 7.2, 1.87);
  ears(27, low, -9, 3.61, -130);
  bloom(30, low, 8.2, 2.21);
  fan(37.5, low, 12.4, 1.7, 65);
  ears(43, low, -11, 3.1, 31);
  bloom(46, low, -9.8, 2.83);
  bloom(51, low, 11.3, 2.65);
  fan(65, low, -12.45, 1.8, -36);
  ears(69, low, 12.2, 2.5, -115);
  fan(83, low, 14.4, 2.25, -104);
  bloom(90, low, 10.55, 2.71);
  ears(100, low, -11.4, 3.85, 32);
  fan(112, low, 12.8, 1.93, 31);
  ears(119, low, 11.2, 2.94, -40);
  spill(123, low, 9.6, 2.65, 13);
  bloom(132, low, -11.7, 2.74);
  ears(143, low, 15.25, 3.13, 130);
  bloom(153, low, -13.6, 2.3);
  fan(160, low, -14.3, 2.28, -60);
  ears(174, low, -10.6, 3.6, 72);
  fan(181, low, 11.8, 1.39, -68);
  bloom(192, low, 9.9, 2.85);
  ears(197, low, -10.2, 2.7, 63);
  bloom(208, low, -11.3, 2.5);
  fan(218, 4.18, -12.6, 1.97, 25);
  ears(221, 4.18, 12.6, 3.51, 85);
  // Leave both cross-currents, including the submerged ends, open.
  bloom(225, 4.18, -10, 2.16);
  spill(256, 4.18, -10.2, 3.04, 11, true);
  fan(262, 4.18, -12.7, 1.54, -102);
  ears(261, 4.18, 12, 3.54, 50);
  bloom(275, 4.18, 10.45, 1.9);
  ears(283, 4.18, -11.2, 3.1, -100);
  fan(296, 4.18, 13, 1.85, -52);
  ears(315, 10.38, 10, 3.4, 63);
  bloom(320, 10.38, 8.42, 2.63);
  fan(326, 10.38, -10.5, 1.12, 66);
  ears(352, 10.38, -12.8, 3.9, 31);
  fan(363, 10.38, 14.6, 1.72, -129);
  spill(366, 10.38, 12.48, 2.67, -16);
  bloom(379, 10.38, -10.84, 2.52);
  ears(389, 10.38, 13.22, 3.13, 11);
  fan(402, 17.05, -14, 1.8, 48);
  bloom(415, 17.05, 16.1, 3);
  ears(440, 17.05, 9.82, 2.78, -53);
  bloom(448, 17.05, -8.36, 2.2);

  group(107, 'Banks · lower falls and mill');
  bank(FALLS-12, FALLS+39, 15, 42, -18);
  fan(FALLS+14, 17.05, -11.12, 1.91, 38);
  bloom(FALLS+20, 17.05, -8.8, 2.49);
  ears(FALLS+32, 15.48, -7.4, 3.84, 64);
  bloom(FALLS+44, 15.48, -6.2, 2.4);
  fan(FALLS+49, 15.48, -6.4, 1.1, -71);
  spill(FALLS+68, 15.48, -5.93, 2.7, -9, true);
  ears(FALLS+73, 15.48, -6.65, 2.18, 75);
  fan(FALLS+83, 21.68, -7.4, 1.38, -90);
  bloom(FALLS+96, 21.68, -6.38, 2.55);
  ears(FALLS+108, 28.75, -6, 3.22, -11);
  fan(FALLS+128, 28.75, -8.8, 2.46, 41);
  bloom(FALLS+141, 28.75, -7.8, 2.65);
  ears(FALLS+154, 36.52, -6, 3.34, 32);
  bloom(FALLS+167, 36.52, -6, 2.41);
  fan(FALLS+189, 36.52, -8.7, 1.74, -38);
  ears(FALLS+201, 46.17, -7.4, 2.94, 21);
  bloom(FALLS+208, 46.17, -6.1, 1.97);
  ears(FALLS+223, 52.5, -7.9, 2.77, -70);
  fan(FALLS+253, 59.14, -7, 1.51, 38);
  spill(FALLS+263, 59.14, -6.1, 2.67, 23);
  bloom(FALLS+267, 59.14, -6.85, 2.9);
  ears(FALLS+293, 54.48, -6.95, 3.05, 74);
  fan(MILL+288, 54.48, 12.4, 1.83, -111);
  bloom(MILL+323, 54.48, -7.72, 2.97);
  ears(MILL+348, 62.65, -6.52, 3.48, -68);
  fan(MILL+364, 62.65, 11.6, 1.28, 56);
  bloom(MILL+377, 64.12, -6, 2.03);

  group(108, 'Banks · upper river');
  ears(UPPER+18, 66, 10.5, 3.55, 95);
  bloom(UPPER+29, 66, -9.1, 2.8);
  fan(UPPER+44, 66, -11.52, 1.7, -91);
  ears(UPPER+59, 66, 14, 4.48, -31);
  fan(UPPER+81, 66, 14.03, 2.21, 67);
  bloom(UPPER+96, 66, -11.31, 2.96);
  ears(UPPER+109, 66, -13.1, 3.7, -52);
  spill(UPPER+113, 66, -10.31, 3, 14, true);
  ears(UPPER+129, 66, 12.13, 3.21, 107);
  fan(UPPER+154, 68.22, -12, 1.79, 46);
  bloom(UPPER+168, 68.22, 12.54, 2.84);
  ears(UPPER+188, 68.22, -12.7, 3.2, 59);
  fan(UPPER+206, 68.22, 12.22, 1.48, -18);
  bloom(UPPER+221, 68.22, -11, 2.39);
  ears(UPPER+240, 75.42, 11.42, 2.83, -98);
  fan(UPPER+261, 75.42, -16.61, 1.96, 88);
  bloom(UPPER+277, 75.42, 15.8, 2.5);
  ears(UPPER+292, 75.42, -16.72, 2.89, -93);
  fan(UPPER+309, 75.42, 10.5, 1.24, 26);
  bloom(UPPER+329, 72.9, -9.76, 2.49);
  ears(UPPER+341, 72.9, 10.04, 3.18, 65);
  fan(UPPER+354, 72.9, -12.65, 1.33, 118);
  bloom(UPPER+374, 72.9, 10.6, 2.94);
  ears(UPPER+401, 81.18, -11.68, 3.36, -39);
  bloom(UPPER+417, 81.18, 11.25, 2.05);

  group(109, 'Banks · Salmon run and headwater');
  bank(CROWN-21, CROWN+39, 77, 111, -17);
  ears(CROWN+16, 81.18, -9.42, 3.54, 61);
  bloom(CROWN+21, 81.18, -7.35, 1.98);
  fan(CROWN+29, 80, -9.21, 1.77, -91);
  spill(CROWN+34, 80, -7.62, 2.9, 10, true);
  bloom(CROWN+42, 80, -7.85, 2.18);
  ears(CROWN+57, 80, -6.06, 2.58, -51);
  bloom(CROWN+68, 80, -5.34, 2.67);
  fan(CROWN+79, 80, -8, 1.7, 82);
  // Lower flowers only under the rope. Keep the dark recess unbroken.
  bloom(CROWN+90, 90.9, -7.7, 2.57);
  bloom(CROWN+117, 90.9, -6.8, 2.22);
  ears(CROWN+131, 95.15, -6.1, 3.4, 112);
  fan(CROWN+145, 95.15, -5.86, 1.19, -16);
  bloom(CROWN+174, 104.85, -6, 2.2);
  fan(LOCK+172, 104.85, -6.5, 1.52, 64);
  ears(LOCK+189, 104.85, 12.73, 3.7, -33);
  spill(LOCK+197, 104.85, -6.85, 2.43, -8);
  bloom(LOCK+209, 104.85, -7.24, 2.12);
  ears(LOCK+228, 108.75, -7, 3.42, 77);
  fan(LOCK+252, 108.75, 13.1, 1.81, -119);
  bloom(LOCK+275, 119.1, -7.3, 2.8);
  bank(LOCK+252, FOUNTAIN+287, 116, 148, -17);
  fan(LOCK+286, 119.1, -10.36, 1.71, -42);
  bloom(FOUNTAIN+265, 119.1, -7.91, 2.14);
  ears(FOUNTAIN+274, 119.1, -6.1, 2.78, -93);
  bloom(FOUNTAIN+291, 125.6, -6.98, 2.16);
  fan(FOUNTAIN+309, 133.75, -9.38, 1.28, 71);
  ears(FOUNTAIN+322, 144.5, -6.26, 3.18, -18);
  bloom(FOUNTAIN+351, 144.5, -6.9, 2.52);
  fan(FOUNTAIN+365, 161.65, -7.66, 1.98, -77);
  bloom(FOUNTAIN+375, 161.65, -7, 2.7);
  ears(FOUNTAIN+387, 161.65, -6, 3.81, 21);
  ears(FOUNTAIN+410, 161.65, -6.25, 3.72, -13);
}

export function spillway(level) {
  const { group, ears, fan, bloom, spill } = shore(level, (x,y,z) => [x,y,z], () => 0);
  group(106, 'Banks · hidden spillway');
  const low = -4.7;
  ears(7, low, -6.1, 3.1, 95);
  spill(15, low, -6, 3.2, -11);
  bloom(20, low, -6.4, 2.7);
  fan(52, low, -7.49, 1.9, -67);
  ears(74, low, -6.23, 3.63, 48);
  bloom(96, low, -6, 3.4);
  fan(123, low, -7.27, 2.78, 27);
  ears(141, low, -7.4, 4.3, -119);
}
