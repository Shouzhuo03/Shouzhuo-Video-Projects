import { icon, text } from './core.js';
function welcome(c, p) {
  icon(c, 'dot', 654, 313, 46, '#7b7b80', 1.45);
  const {
    welcomeText = '守拙是人类，回答可能会出错',
    welcomeSize = 20,
    welcomeWeight = 500,
    welcomeX = 0,
    welcomeY = 0,
  } = p;
  const line = welcomeText.replace(/[\r\n\u2028\u2029]+/g, ' ').trim();
  if (!line) return;
  text(
    c,
    line,
    654 + welcomeX,
    364 + welcomeY,
    welcomeSize,
    '#f1f1f3',
    welcomeWeight,
    'center',
    256 - 2 * Math.abs(welcomeX),
  );
}
export { welcome };
