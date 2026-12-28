import { welcome } from './welcome.js';
import {
  rect,
  icon,
  text,
  gradient,
  lights,
  middle,
  line,
  avatar,
  dot,
  sub,
  ink,
  scaleAt,
  panel,
  smooth,
  dim,
} from './core.js';
import { frame } from './desktop.js';
import { act, messages, modelTip, request } from './edit.js';
import { adjustment, rail, gripScale } from './handles.js';
import { entry } from './input.js';
import { sendFlash, chargeRim, lightDetents } from './power.js';
import { tiers, ultraFrame } from './level-controls.js';
import { evalClickScale } from '../cursor/engine/cursor-rig.js';
const levels = ['Lite', ...tiers];
const model = 'Shouzhuo-6.3 Astra';
const bg = '#161617';
function themeCog(c, x, y, r, k) {
  c.save();
  c.translate(x, y);
  c.rotate(0.38);
  c.beginPath();
  for (let i = 0; i < 90; i++) {
    let u = (i / 90) * Math.PI * 2,
      r1 = r * (1 + 0.05 * Math.cos(7 * u));
    c.lineTo(r1 * Math.cos(u), r1 * Math.sin(u));
  }
  c.closePath();
  c.fillStyle = k;
  c.fill();
  icon(c, 'play', 0, 0, r * 1.03, '#222226', 4);
  c.restore();
}
function side(c, t) {
  rect(c, 0, 0, 252, 976, 0, gradient(c, 0, 0, 0, 970, '#202025', '#222328', '#202126'));
  lights(c);
  const row = (id, label, y, strong = false) => {
    if (strong) rect(c, 7, y - 15, 228, 30, 9, '#323237');
    icon(c, id, 23, y, 16, strong ? ink : '#d3d3d8', 1.55);
    text(c, label, 39, y, 14.7, strong ? ink : '#d7d7da', strong ? 500 : 400);
  };
  icon(c, 'pane', 104, 23, 15, sub);
  middle(c, '‹    ›', 204, 22, 20, dim);
  text(c, 'Shouzhuo', 15, 72, 19, ink, 650);
  text(c, '﹀', 116, 69, 14, sub);
  icon(c, 'search', 221, 71, 15, sub);
  for (let i = 0; i < 3; i++) line(c, 178 + i * 2, 67 + i * 3.4, 191 - i * 2, 67 + i * 3.4, sub, 1.1);
  ['新聊天', '智能体', '资料空间', '插件', '代码审查', '更多'].forEach((s, i) =>
    row(['edit', 'dot', 'library', 'plug', 'branch', 'more'][i], s, 118 + 32 * i),
  );
  if (t >= act.say) {
    text(c, '项目', 15, 326, 14, sub, 500);
    row('folder', '交互练习', 360);
    rect(c, 12, 380, 221, 31, 8, '#313236');
    text(c, '打包鼠标动效 Skill', 39, 395, 14.2, ink);
  }
  avatar(c, 24, 954, 10);
  text(c, '访客', 42, 955, 14, sub);
  dot(c, 176, 955, 11, null, '#505055', 1.9);
  dot(c, 176, 955, 1.25, '#949499');
  themeCog(c, 216, 955, 12, '#8f8f92');
}
function composer(c, f, p, age) {
  const active = messages.find(([at, , , end]) => f >= at && f < end);
  if (f < act.say) {
    rect(c, 292, 803, 725, 72, 16, '#28282b');
    icon(c, 'cpu', 315, 825, 16);
    text(c, '此计算机', 329, 825, 13.5);
    icon(c, 'folder', 415, 825, 16);
    text(c, '交互练习', 430, 825, 13.5);
  }
  rect(c, 278, 845, 752, 117, 23, '#303031', active ? '#414142' : '#38383a', 0.72);
  const val = entry(c, f, active);
  icon(c, 'plus', 301, 939, 18);
  text(c, '完全访问', 324, 939, 14, '#ed844b');
  const level = levels[adjustment(f, p).level];
  const activeModel = age >= -2 && f < act.closeLevel;
  if (activeModel) {
    c.save();
    scaleAt(c, modelTip.x, modelTip.y, 0.72 + 0.28 * evalClickScale(age / 30, 0.15));
    rect(c, 737, 924, 212, 30, 15, age >= 0 && age < 3 ? '#ffffff25' : '#ffffff13');
  }
  const lw = text(c, level, 937, 939, 14.5, level === 'Ultra' ? '#aa77fc' : '#a3a3a6', 450, 'right');
  text(c, model, 933 - lw, 939, 14.5, ink, 400, 'right');
  if (activeModel) c.restore();
  icon(c, 'mic', 971, 939, 17);
  c.save();
  for (const at of [act.say, act.send]) scaleAt(c, 1007, 939, evalClickScale((f - at) / 30, 0.17));
  const working = f >= act.say && f < act.answerEnd;
  dot(c, 1007, 939, 14.5, working ? '#fafafa' : val ? '#2469d8' : '#2758af');
  if (working) rect(c, 1002.5, 934.5, 9, 9, 1.7, bg);
  else icon(c, 'up', 1007, 939, 19, val ? ink : '#b7ccf7', 1.65);
  c.restore();
}
function adjust(c, f, p, age, fromGrip) {
  const { x, amount, level, speed, pressure } = adjustment(f, p);
  const hue = ['#c6cedc', '#9dd5ff', '#92bfff', '#ac9eff', '#c08bff'][level];
  const y = rail.y;
  const extra = 28 * smooth(f, ultraFrame - 2, ultraFrame + 3);
  const top = 805 - extra,
    open = smooth(age, 1, 6);
  c.save();
  scaleAt(c, modelTip.x, 912, 0.89 + 0.11 * open);
  c.translate(0, 5 * (1 - open));
  chargeRim(c, f, top);
  panel(c, 626, top, 268, 909 - top, 16, gradient(c, 0, top, 0, 909, '#252527', '#2b2b2c'), 30, '#454546');
  icon(c, 'flash', 645, top + 22, 15, sub);
  icon(c, 'reload', 875, top + 22, 15, sub);
  middle(c, levels[level], 760, top + 22, 15.5, hue, 530);
  middle(c, model + '  ›', 760, top + 42, 13.2, '#a4a4a5');
  if (extra > 15) middle(c, '本次将用尽剩余额度', 760, top + 69, 13, '#e1e4ea', 490);
  const end = rail.x + 4 * rail.step;
  rect(c, 639, 870, end - 625, 26, 13, '#444446');
  const fill = gradient(
    c,
    639,
    870,
    end + 14,
    875,
    ...[
      ['#0986fa', '#1080f8', '#137fff'],
      ['#0986fa', '#1080f8', '#137fff'],
      ['#0986fa', '#2c7bff', '#625df6'],
      ['#166afa', '#4759fa', '#916dff'],
      ['#2446d3', '#5447eb', '#8c57fc', '#a96bff'],
    ][level],
  );
  c.save();
  rect(c, 639, 870, x - 625, 26, 13, fill);
  c.clip();
  for (let i = 0; i < Math.floor(23 * (amount / 4) ** 1.5); i++) {
    const px = 638 + ((i * 73 + f * (0.23 + (i % 5) * 0.093)) % 200);
    const py = 873 + ((i * 11.3) % 20);
    dot(c, px, py, (0.6 + (i % 3) * 0.19) * Math.sqrt(amount / 4), '#ffffff85');
  }
  c.restore();
  for (let i = 0; i <= 4; i++)
    if (Math.abs(i - amount) > 0.2) dot(c, rail.x + i * rail.step, y, 1.8, '#ffffff55');
  lightDetents(c, f, x, top, p);
  dot(c, rail.infinityX, y, 14.7, '#fcfcfc');
  c.save();
  c.translate(rail.infinityX, y);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(9, -10, 9, 10, 0, 0);
  c.bezierCurveTo(-9, -10, -9, 10, 0, 0);
  c.lineWidth = 1.18;
  c.strokeStyle = '#353537';
  c.stroke();
  c.restore();
  const grip = gripScale(act.grip + fromGrip, act.grip, act.release);
  c.save();
  c.translate(x, y);
  c.scale((1 + 0.008 * speed - 0.17 * pressure) * grip, (1 - 0.006 * speed + 0.11 * pressure) * grip);
  c.shadowColor = '#0005';
  c.shadowBlur = 5;
  c.shadowOffsetY = 1;
  dot(c, 0, 0, 14.8, '#fff');
  c.restore();
  c.restore();
}
function sent(c, s, y, right = 1009) {
  c.save();
  c.font = '400 17.5px -apple-system, BlinkMacSystemFont, "PingFang SC", "Video Sans", sans-serif';
  const w = c.measureText(s).width + 34;
  rect(c, right - w, y - 23, w, 46, 23, '#19396b');
  text(c, s, right - w + 17, y, 17.5, '#f5f8ff');
  c.restore();
}
function tools(c, y) {
  for (let [i, id] of ['library', 'like', 'like', 'mic'].entries())
    icon(c, id, 312 + 32 * i, y, 16, '#898990', 1.4, i === 2 ? 3.14 : 0);
  text(c, '···', 431, y, 18, sub);
}
function conversation(c, f, p) {
  if (f < act.say) return welcome(c, p);
  c.save();
  rect(c, 252, 46, 808, 793, 0);
  c.clip();
  sent(c, request, 555);
  if (f < act.answer) {
    const x = 272 + (142 * (f - act.say)) / (act.answer - act.say);
    const color = gradient(
      c,
      x - 38,
      660,
      x + 38,
      660,
      '#87878d',
      '#a3a3ab',
      '#f2f2f4',
      '#a3a3ab',
      '#87878d',
    );
    text(c, '正在思考', 304, 660, 15.2, color, 420);
  } else {
    text(c, '已思考 1 秒  ›', 304, 660, 15.2, sub);
    const n = [act.answer, act.answer + 6, act.answer + 11].filter((at) => at <= f).length;
    const w = text(c, '阿巴'.repeat(n), 304, 696, 19, ink);
    if (f < act.answerEnd) dot(c, 314 + w, 696, 5.2, ink);
    else tools(c, 736);
  }
  c.restore();
}
function app(c, f, p, age, fromGrip) {
  side(c, f);
  rect(c, 244, 0, 816, 976, 12, bg, '#2b2b2e', 0.8);
  icon(c, 'pane', 1033, 24, 14, ink, 1.8, Math.PI);
  if (f >= act.say) text(c, '打包鼠标动效 Skill  ﹀', 271, 24, 14, '#e4e4e9', 520);
  conversation(c, f, p);
  composer(c, f, p, age);
  if (f > act.settings && f < act.closeLevel) adjust(c, f, p, age, fromGrip);
  if (f >= act.grip && f < act.exit) sendFlash(c, f);
}
function chat(c, f, p, age = f - act.settings, fromGrip = f - act.grip) {
  frame(c);
  app(c, f, p, age, fromGrip);
}
export { chat };
