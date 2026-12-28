import { handleKeys } from '../speed-profile.js';
const tiers = ['Standard', 'High', 'Max', 'Ultra'];
const stops = [
  [510, 525],
  [538, 550],
  [593, 602],
  [659, 666],
];
const ultraFrame = stops.at(-1)[1];
const curveKeys = tiers.map((t) => handleKeys(t.toLowerCase()));
const railCurves = [
  [0.68, 0, 0.92, 1],
  [0.73, 0, 0.93, 1],
  [0.77, 0, 0.94, 1],
  [0.82, 0, 0.96, 1],
];
const levelDefaults = {
  kickBase: 12,
  kickStep: 13,
  ...Object.fromEntries(curveKeys.flatMap((keys, i) => keys.map((key, j) => [key, railCurves[i][j]]))),
};
const rings = tiers.map((tier, i) => ({
  key: tier.toLowerCase() + 'Ring',
  min: 75,
  max: 180,
  initial: [140, 125, 115, 110][i],
}));
export { curveKeys, levelDefaults, rings, stops, tiers, ultraFrame };
