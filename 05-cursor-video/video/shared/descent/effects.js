import { slipstream } from './slipstream.js';
import { ease, mix, random, tau } from './stage.js';
import { project, contact } from './flight.js';
import { streaks } from './wind.js';
import { falling } from './jets.js';
import { glow, cold, hot } from './light.js';
import { cross, nib, shock, star } from '../desk/impact-ink.js';
function glint(c, p, r, tones, t, angle = -0.1) {
  if (r < 0.2) return;
  glow(c, p, r * 7.6, r * 7.6, tones[0], 0.55);
  glow(c, p, r * 3, r * 3, tones[1], 0.82);
  glow(c, p, r * 9, r * 0.17, tones[1], 0.89, angle);
  glow(c, p, r * 1.63, r * 1.63, tones[2], 0.86);
  c.save();
  c.translate(p.x, p.y);
  c.rotate(angle);
  c.globalCompositeOperation = 'lighter';
  cross(c, r * (4.3 + 0.65 * Math.sin(0.48 * t)), r * 0.124, tones[1]);
  cross(c, r * 3.6, r * 0.066, '#ffffff');
  const rnd = random(41);
  for (let j = 0; j < 19; j++) {
    const a = rnd() * tau;
    nib(
      c,
      a,
      0,
      r * (0.46 + rnd() ** 2 * 1.45) * (0.84 + 0.21 * Math.sin(j + t * 0.52)),
      r * (0.018 + 0.063 * rnd() ** 2),
      tones[1],
    );
  }
  c.rotate(0.74);
  cross(c, r * 1.05, r * 0.092, tones[2]);
  c.restore();
}
function wave(c, s) {
  const t = s.f - contact;
  if (t < 0 || t >= 23) return;
  const p = { x: 1096, y: 447 };
  const r = 1820 * (1 - Math.exp(-t * 0.152));
  const k = 1 - ease(t, 1, 16);
  if (t < 12) {
    c.save();
    c.translate(p.x, p.y);
    if (t > 0.15) {
      shock(c, r * 1.09, t, 16 * k, '#208dff');
      shock(c, r * 1.09 - 4, t, 11 * k, '#b9fbff');
      shock(c, r * 0.93, t + 2, 4 * k, '#ffffff');
    }
    c.restore();
  }
  c.save();
  c.translate(p.x, p.y);
  const rand = random(10713);
  for (let i = 0; i < 98; i++) {
    const u = Math.min(1, t / (7 + rand() * 16)),
      a = rand() * tau;
    const gain = (1 - u) ** 1.5;
    const radius = (212 + rand() * 1175) * (1 - (1 - u) ** 2.75);
    const length = (25 + rand() ** 2 * 238) * gain;
    const width = (0.85 + rand() ** 3 * 9.9) * gain;
    if (width > 0.14)
      nib(
        c,
        a,
        radius,
        radius + length,
        width,
        ['#248aff', '#ff8c35', '#56eaff', '#fff'][i % 4],
        length * 0.096,
      );
  }
  c.restore();
}
function dock(c, s) {
  const t = s.f - contact;
  if (t >= 12) return;
  const u = ease(t, 0, 12);
  for (const y of [-254, 254]) {
    glint(c, project(s.card, mix(427, -493, u), y), 21 * (1 - u), cold, s.f);
  }
  const heat = Math.exp(-t * 0.61);
  c.save();
  c.translate(s.socket.x, s.socket.y);
  c.rotate((s.card.rz * Math.PI) / 180);
  c.scale(1, 0.49 + 0.51 * ease(t, 1, 6));
  if (t < 3) {
    const r = (1 - ease(t, 0, 3)) * 106;
    star(c, t, r, 26, 0.8, '#1db4ff');
    star(c, t, r * 0.92, 19, 0.85, '#81f6ff');
    star(c, t, r * 0.8, 29, 0.7, '#fff');
  }
  const at = { x: 0, y: 0 };
  glow(c, at, 580, 410, cold[0], 0.85 * heat);
  glint(c, at, 91 * heat, cold, s.f);
  c.restore();
}
function behind(c, s) {
  const { f, shot, arrow, card } = s;
  streaks(c, s, false);
  if (shot === 2) {
    glow(c, arrow, 678, 658, cold[0], 0.35);
    glow(c, card, 660, 528, hot[0], 0.28);
  }
  if (shot === 3) {
    glow(c, project(card, 0, 243), 835, 361, cold[1], 0.16 + 0.26 * s.light);
    wave(c, s);
    if (f < contact) glow(c, arrow, 325, 325, cold[0], 0.43);
  }
  falling(c, s);
  slipstream(c, s);
}
function front(c, s) {
  const { f, shot, point, edge, socket, light } = s;
  streaks(c, s, true);
  if (shot === 1) {
    const r =
      (30 + Math.sin(0.63 * f) * 3 + light * 11 + ease(f, 42, 52) * 31) * (0.51 + 0.49 * ease(f, -0.35, 5));
    glint(c, s.card, r * 0.96, hot, f, -0.046);
    glint(c, s.arrow, r * 1.07, cold, f, -0.046);
  } else if (shot === 2) {
    glint(c, point, 38 + 5 * Math.sin(0.77 * f) + 17 * light, cold, f);
    glint(c, edge, 29 + 6 * Math.sin(0.49 * f) + 11 * light, hot, f);
  } else if (f < contact) {
    const k = 1 - ease(f, 116, 135);
    glint(c, point, 33 * k, cold, f);
    glint(c, edge, 27 * k, hot, f);
    const charge = ease(f, 120, 139);
    glint(c, socket, 18 * charge, hot, f);
    glow(c, socket, 181 * charge, 181 * charge, hot[0], 0.55);
    glint(c, socket, 29 * ease(f, 140, 148), cold, f);
  } else dock(c, s);
}
export { behind, front, glint };
