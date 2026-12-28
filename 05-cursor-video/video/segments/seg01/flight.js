import { sample } from '../../shared/cursor/engine/interpolate.js';
import { timingDefaults, trackFrame, modelTip, glass, act, seam } from '../../shared/desk/edit.js';
import { speedProfile, handleKeys } from '../../shared/speed-profile.js';
import { rail } from '../../shared/desk/handles.js';
import { atMass, mass, route } from './motion.js';
import { restAngle } from '../../shared/cursor/engine/flight.js';
import { beat, cast } from '../../shared/desk/arrival.js';
import { evalClickScale } from '../../shared/cursor/engine/cursor-rig.js';
import { cursorMove } from '../../shared/cursor/engine/pointer.js';
const point = ([x, y]) => ({ x, y });
function move(a, b, from, to, { curve = 'strike', ...options } = {}) {
  const path = cursorMove({
    motion: 'route',
    size: glass.arrow,
    start: a / 30,
    duration: (b - a) / 30,
    from: point(from),
    to: point(to),
    curve,
    ...options,
  });
  return (t) => path(t / 30);
}
const lead = (i) => [190, ...seam.tips[i].slice(0, 2)];
const fly = (i, keys, landing, turnSec) =>
  route([lead(i), ...keys], seam.tips[i][2], landing, { heading: 'travel', turnSec });
const landing = [
  fly(
    0,
    [
      [193, 1458, 659],
      [196, 1436, 660],
      [202, 1384, 665],
      [205, 1354, 665],
      [211, 1293, 659],
      [217, 1228, 649],
      [222, 1155, 632],
      [230, 999, 593],
      [241, 778, 495],
      [248, 665, 454],
      [254, 580, 422],
      [258, 544, 383],
      [262, 540, 346],
      [268, 568, 293],
      [274, 632, 267],
      [280, 706, 276],
      [286, 760, 324],
      [291, 772, 369],
      [296, 744, 413],
      [302, 683, 444],
      [311, 579, 464],
      [318, 511.5, 541.3],
      [325, 450.1, 654.8],
      [332, 392.3, 768.2],
      [338, 349.8, 834.9],
      [342, 329, 856.4],
      [347, 316.9, 867.6],
      [355, 313, 872],
    ],
    0,
    0.63,
  ),
  fly(
    1,
    [
      [193, 1536, 613],
      [198, 1500, 608],
      [206, 1425, 600],
      [211, 1374.5, 612],
      [214, 1353, 628],
      [218, 1302, 629],
      [222, 1229, 603],
      [230, 1061, 515],
      [241, 854, 379],
      [248, 770, 311],
      [252, 746, 301],
      [256, 749, 314],
      [261, 763, 339],
      [266, 765, 377],
      [272, 735, 417],
      [280, 658, 441],
      [287, 586, 422],
      [294, 539, 372],
      [299, 533, 341],
      [304, 546, 318],
      [311, 563, 339],
      [318, 548.8, 409.5],
      [325, 493.3, 522.8],
      [333, 428.2, 663.5],
      [341, 378.9, 754.4],
      [349, 364.7, 783.7],
      [358, 364, 788.2],
      [373, 364, 790],
    ],
    -121,
    0.76,
  ),
  fly(
    2,
    [
      [193, 1539, 707],
      [198, 1505, 714],
      [207, 1440, 707],
      [215, 1374.5, 688],
      [218, 1350, 673],
      [222, 1294, 670],
      [230, 1156, 637],
      [241, 940, 515],
      [250, 789, 448],
      [257, 690, 440],
      [266, 613, 436],
      [272, 564, 407],
      [279, 538, 348],
      [286, 580, 287],
      [293, 660, 267],
      [300, 732, 290],
      [306, 768, 338],
      [311, 757, 393],
      [318, 704.9, 492.4],
      [325, 635.6, 624.3],
      [333, 565.3, 783.6],
      [340, 527.1, 881.6],
      [348, 505, 924.3],
      [358, 495.9, 935.5],
      [373, 493, 939],
    ],
    -19,
    0.85,
  ),
];
const input = [313, 872];
const rest = [input, [364, 790], [493, 939]];
function arrival(f, i) {
  const t = beat(f);
  return t < 330 ? cast(t, i) : landing[i](trackFrame(f));
}
const orangeHold = route([
  [325, 356, 786],
  [349, 378, 787],
  [369, 428, 787],
  [373, 439, 781],
  [379, 461, 727],
  [385, 494, 654],
  [393, 489, 648],
  [407, 477, 656],
  [414, 479, 661],
  [421, 462, 711],
  [429, 413, 788],
  [436, 399, 796],
  [452, 410, 797],
  [466, 426, 792],
  [475, 494, 794],
  [481, 619, 793],
  [487, 727, 794],
  [494, 778, 797],
  [500, 724, 788],
  [508, 655, 790],
  [516, 632, 804],
  [527, 653, 811],
  [546, 673, 820],
  [561, 685, 822],
  [571, 688, 835],
  [577, 664, 819],
  [580, 659, 821],
  [584, 696, 855],
  [587, 729, 877],
  [590, 763, 898],
]);
const orangeAngle = [
  [292, -121, 0],
  [322, -160, -1.5],
  [351, -187, 0],
  [369, -182, 0],
  [375, -236, -10],
  [382, -289, 0],
  [389, -325, 0],
  [397, -403, -11],
  [407, -451, 0],
  [414, -454, 0],
  [424, -479, 0],
  [434, -484, -1],
  [453, -524, -1],
  [464, -555, -6],
  [473, -596, 0],
  [481, -585, 1],
  [489, -563, 4],
  [495, -492, 15],
  [500, -421, 5],
  [507, -438, -6],
  [518, -562, 0],
];
const greenBack = route([
  [497, modelTip.x, modelTip.y],
  [501, 715, 952],
  [508, 653, 931],
  [516, 658, 923],
  [528, 676, 927],
  [550, 701, 934],
  [569, 699, 923],
  [583, 673, 921],
  [596, 675, 930],
  [611, 710, 929],
  [626, 711, 919],
  [634, 712, 924],
  [641, 693, 936],
  [644, 697, 939],
  [647, 745, 908],
  [649, 771, 891],
  [652, 814, 869],
]);
const back = [
  [497, 0, 0],
  [502, -73, 0],
  [508, -35, 7],
  [514, 60, 10],
  [518, 89, 0],
];
function standby(f, i) {
  if (i === 1) return { ...orangeHold(f), tiltDeg: sample(orangeAngle, f)[0] };
  return { ...greenBack(f), tiltDeg: sample(back, f)[0] };
}
const palm = [412, 934];
const ready = [
  [438, 930],
  [448, 792],
  [538, 929],
];
const parked = [input, [402, 794], [493, 935]];
const depart = [
  [424, 930],
  [415, 803],
  [524, 925],
];
const approach = [
  [625, 880],
  [723, 789],
  [modelTip.x, modelTip.y],
];
const firstRelease = move(359, 375, input, palm, { arc: 0.17, maxTiltDeg: 13, carry: [0.16, 0.12] });
const secondRelease = move(550, 566, input, palm, { arc: 0.17, maxTiltDeg: 13, carry: [0.16, 0.12] });
const type = rest.map((from, i) =>
  move(i ? 373 : 375, 454, i ? from : palm, ready[i], {
    fromTiltDeg: [0, -121, -19][i],
    toTiltDeg: [63, -213, 41][i],
    maxTiltDeg: 7,
    arc: [0.13, 0.06, 0.15][i],
  }),
);
const sizeOf = (i) => glass.arrow * (i ? 0.9 : 1);
const neutral = 360 + (restAngle * 180) / Math.PI;
function fromTip(t, i, q, vx = 0, vy = 0, turn = 0) {
  const m = mass({ ...q, size: sizeOf(i) });
  return [t, m.x, m.y, neutral + q.tiltDeg, vx, vy, turn];
}
function watch(i, keys) {
  return (t) => {
    const [x, y, a] = sample(keys, t);
    return atMass(x, y, a - 360, sizeOf(i));
  };
}
function rise(i, delay, to, tilt, arc) {
  return move(454 + delay, 485, ready[i], to, {
    heading: 'travel',
    turnSec: 0.42,
    fromTiltDeg: type[i](454).tiltDeg,
    toTiltDeg: tilt,
    arc,
  });
}
const riseBlue = rise(0, 0, [453, 711], -30, -0.1);
const riseGreen = rise(2, 0.7, [502, 736], -20, -0.08);
const orange = watch(1, [
  fromTip(445, 1, type[1](445), 0.16),
  [449, 433, 786, 24, 0.05, 0.48, 0],
  [453, 431, 792, 8, 0, 0, -9],
  [457, 433, 786, -34, 1, -2.7, -8],
  [461, 441, 773, -55, 3, -5, -3],
  [466, 464, 733, -67, 5, -11, -3],
  [470, 480, 689, -88, 2.2, -9.6, -10],
  [474, 486, 662, -145, 0, -4.2, -11],
  [480, 479, 650, -186, -1.06, -0.15, -3],
  [485, 474, 650, -201, -1.8, 0.47, -2],
  [489, 457, 654, -217, -5.75, 1.5, -5],
  [493, 440, 657, -234, 0, 0, 0],
  [496, 440, 657, -234, 0, 0, 0],
  [500, 441, 651, -282, 0.55, -1.76, -14],
  [503, 443, 648, -301, 0, 0, 0],
  [507, 443, 649, -296, 0, 0, 0],
  [514, 443, 649, -296, 0, 0, 0],
]);
const blue = watch(0, [
  fromTip(485, 0, riseBlue(485)),
  [493, 462.5, 710, 194, -0.28, -0.4, -0.68],
  [496, 462, 709, 193, 0, 0, 0],
  [500, 462, 709, 193, 0, 0, 0],
  [504, 473, 713, 222, 2.4, 1.6, 12.7],
  [507, 477, 717, 248, 0, 0, 0],
  [511, 476, 716, 243, 0, 0, 0],
  [514, 476, 716, 243, 0, 0, 0],
]);
const green = watch(2, [
  fromTip(485, 2, riseGreen(485)),
  [494, 516, 751, 202, 0, 0, 0],
  [503, 516, 751, 202, 0, 0, 0],
  [511, 513, 747, 221, 0, 0, 0],
  [514, 513, 747, 221, 0, 0, 0],
  [519, 512, 747, 219, -0.44, 0, -1.3],
  [523, 509, 755, 204, -1.75, 7.1, -6],
  [526, 500, 793, 182, -3.4, 16, -8.4],
  [530, 488, 856, 148, -1.8, 14, -8],
  [533, 488, 895, 133, 1.95, 10.2, 0],
  [539, 504, 929, 164, 1.56, 2.15, 4.8],
  fromTip(546, 2, { ...point(parked[2]), tiltDeg: -55 }),
]);
const reply = [
  (t) => (t < 485 ? riseBlue(t) : blue(t)),
  orange,
  (t) => (t < 485 ? riseGreen(t) : green(t)),
];
function returnToInput(look, start, to, tilt, arc) {
  const q = look(514);
  return move(start, 546, [q.x, q.y], to, {
    heading: 'travel',
    turnSec: 0.46,
    fromTiltDeg: q.tiltDeg,
    toTiltDeg: tilt,
    arc,
  });
}
const down = [
  returnToInput(blue, 514, parked[0], 0, 0.075),
  returnToInput(orange, 516.15, parked[1], -127, -0.09),
  green,
];
const retype = parked.map((from, i) =>
  move(i ? 546 : 566, 599, i ? from : palm, depart[i], {
    fromTiltDeg: i ? down[i](546).tiltDeg : 0,
    toTiltDeg: [45, -157, 45][i],
    maxTiltDeg: 6,
    arc: i === 1 ? 0.08 : -0.16,
  }),
);
const notice = watch(2, [
  fromTip(565, 2, retype[2](565), 0.85, 0.1, 3.1),
  [573, 521, 942, 229, 0, 0, 0],
  [587, 515, 943, 224, 0, 0, 0],
  [591, 515, 943, 224, 0, 0, 0],
  [594, 509.5, 945, 249, 0, 0, 14.8],
  [597, 516, 942.1, 300, 2.3, -1.7, 13.4],
  [599, 518, 939, 321, -1.2, -1.45, 6.5],
]);
const sight = notice(599);
const buttonPath = move(599, 638, [sight.x, sight.y], approach[2], { maxTiltDeg: 0, arc: -0.129 });
const buttonLook = [
  [599, 321, 6.5],
  [606, 355, 0],
  [613, 353, -1.3],
  [620, 308, -9],
  [629, 244, -2],
  [638, neutral, 0],
];
function findButton(t) {
  const [bearing] = sample(buttonLook, t);
  return { ...buttonPath(t), tiltDeg: bearing - neutral };
}
function follow(i, delay, tilt, arc) {
  return move(599 + delay, 638, depart[i], approach[i], {
    heading: 'travel',
    turnSec: 0.48,
    fromTiltDeg: retype[i](599).tiltDeg,
    toTiltDeg: tilt,
    arc,
  });
}
const model = [follow(0, 1.1, 82, -0.09), follow(1, 2.86, 197, -0.022), findButton];
const grip = approach.map((from, i) => {
  const target = i ? standby(act.grip, i) : rail;
  return move([644, 638, 642][i], 663, from, [target.x, target.y], {
    fromTiltDeg: model[i](638).tiltDeg,
    toTiltDeg: target.tiltDeg ?? 0,
    curve: i ? 'strike' : 'approach',
    arc: [0.09, 0.11, -0.08][i],
    maxTiltDeg: i ? 10 : 0,
    carry: i === 2 ? [0, 0.27] : [0, 0],
  });
});
function click(t, start, release) {
  return t >= start + 4
    ? release(t)
    : { ...point(input), tiltDeg: 0, scale: evalClickScale((t - start) / 30, 4 / 30) };
}
function duringChat(f, i, age, duration = timingDefaults.gripFrames, p = {}) {
  const t = trackFrame(f);
  if (t < (i ? 373 : 355)) return arrival(f, i);
  if (!i && t < 375) return click(t, 355, firstRelease);
  if (t < (i === 1 ? 445 : 454)) return type[i](t);
  if (t < 514) return reply[i](t);
  if (t < 546) return down[i](t);
  if (!i && t < 566) return click(t, 546, secondRelease);
  if (t < 599) return i === 2 && t >= 565 ? notice(t) : retype[i](t);
  if (t < 638) return model[i](t);
  if (i === 1) return grip[i](t);
  const elapsed = age ?? ((t - 638) * duration) / 25;
  if (i === 2 && elapsed <= 4)
    return { ...modelTip, tiltDeg: 0, scale: evalClickScale(elapsed / 30, 4 / 30) };
  const hold = i === 2 ? 4 : 6;
  const curve = speedProfile(handleKeys('grip').map((k) => p[k] ?? timingDefaults[k]));
  return grip[i](638 + hold + (25 - hold) * curve.progress((elapsed - hold) / (duration - hold)));
}
export { arrival, duringChat, standby };
