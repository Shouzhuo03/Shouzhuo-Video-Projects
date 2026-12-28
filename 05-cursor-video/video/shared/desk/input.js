import { text, ink, line, panel, rect } from './core.js';
import { act } from './edit.js';
const inputs = {
  [act.focus]: [
    [0, 8, '帮我把', 'bang wo ba', '帮我把  帮我  帮'],
    [9, 18, '刚刚的', 'gang gang de', '刚刚的  刚刚  刚'],
    [19, 26, '这些', 'zhe xie', '这些  这  这个'],
    [27, 35, '动效', 'dong xiao', '动效  东校  动向'],
    [35, 36, ' ', '', ''],
    [37, 44, '打包', 'da bao', '打包  大宝  大包'],
    [45, 53, '成一个', 'cheng yi ge', '成一个  成  成为'],
    [54, 64, 'Skill', null],
    [65, 69, '吧', 'ba', '吧  把  八'],
  ].map(([a, b, ...parts]) => [act.query + a, act.query + b, ...parts]),
  [act.ready]: [
    [act.begin, 448, '给我', 'gei wo', '给我  给  给过'],
    [449, 456, '打包成', 'da bao cheng', '打包成  打包  大宝'],
    [457, 463, 'Skill', null],
    [act.commit, act.commit, '！', null],
  ],
};
const partial = {
  bang: '帮  棒  绑',
  gang: '刚  港  钢',
  zhe: '这  着  折',
  dong: '动  懂  东',
  da: '打  大  达',
  cheng: '成  城  乘',
  gei: '给  给我  给你',
};
function composition(f, msg) {
  let committed = '',
    pre = '',
    options = [];
  for (const [a, b, cn, roman, candidates] of inputs[msg[0]]) {
    if (f >= b) {
      committed += cn;
      continue;
    }
    if (f >= a) {
      if (roman === null) {
        committed += cn.slice(0, 1 + Math.floor((cn.length * (f - a)) / (b - a)));
        break;
      }
      const n = Math.min(roman.length, Math.floor(((f - a) / (b - a)) * roman.length * 1.12) + 1);
      pre = roman.slice(0, n).trimEnd().replaceAll(' ', "'");
      const first = roman.split(' ')[0];
      options = ((!pre.includes("'") && partial[first]) || candidates).split('  ');
    }
    break;
  }
  return { committed, pre, options };
}
function entry(c, f, active) {
  if (!active) {
    text(c, f < act.say ? '输入消息' : '和守拙一起工作', 296, 872, 17.5, '#858588');
    return false;
  }
  const { committed, pre, options } = composition(f, active);
  const size = active[0] === act.focus ? 15.5 : 17.5;
  const origin = 296 + text(c, committed, 296, 872, size, ink);
  const x = origin + text(c, pre, origin, 872, size, ink);
  if (pre) {
    line(c, origin, 882, x, 882, '#d7d7d9', 0.8);
    c.save();
    c.font = '400 15px -apple-system, BlinkMacSystemFont, "PingFang SC", "Video Sans", sans-serif';
    const widths = options.map((s, i) => c.measureText(i + 1 + ' ' + s).width + 15);
    const width = widths.reduce((a, b) => a + b, 0);
    const y = 885;
    panel(c, origin - 2, y, width + 53, 33, 8, '#171719', 15, '#363637');
    let cx = origin + 1;
    for (let i = 0; i < options.length; i++) {
      if (!i) rect(c, cx, y + 3, widths[i], 27, 5, '#396eec');
      text(c, i + 1 + ' ' + options[i], cx + 6, y + 16.5, 15, i ? '#c8c8cb' : ink, 400);
      cx += widths[i];
    }
    text(c, '﹀  ⌘', cx + 5, y + 17, 13, '#77777a');
    c.restore();
  }
  if (f <= active[2] + 10 || (f - active[2]) % 29 > 15)
    line(c, x + 1.6, 861.5, x + 1.6, 882.5, '#f0f0f2', 1.4);
  return Boolean(pre || committed);
}
export { composition, entry };
