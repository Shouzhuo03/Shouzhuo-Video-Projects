const fps = 30;
const soundtrack = '/video/assets/soundtrack.flac';
const loadScenes = [
  () => import('../segments/seg01/index.js'),
  () => import('../segments/seg02/index.js'),
  () => import('../segments/seg03/index.js'),
];

const stage = document.querySelector('#stage');
const audio = document.querySelector('audio');
const status = document.querySelector('#status');

async function createTimeline({ width, height, quality }) {
  const textFonts = [400, 500, 700, 900].map(async (weight) => {
    const faces = await document.fonts.load(`${weight} 32px "Video Sans"`, '守拙音效 Aa');
    if (!faces.length) throw new Error('发布包字体加载失败。');
  });
  await Promise.all([...textFonts, document.fonts.load('24px "Video Emoji"', '🌚👀😭🙏🥹')]);

  const scenes = [];
  let frameCount = 0;
  for (const load of loadScenes) {
    const { createSegment } = await load();
    const canvas = document.createElement('canvas');
    canvas.hidden = scenes.length > 0;
    stage.append(canvas);
    const segment = await createSegment({ canvas, width, height, fps, quality });
    const start = frameCount;
    frameCount += Math.round(segment.getMeta().durationSec * fps);
    scenes.push({ canvas, segment, start, end: frameCount });
  }

  let active = scenes[0];
  return {
    fps,
    frameCount,
    renderFrame(index) {
      const frame = Math.max(0, Math.min(frameCount - 1, index));
      const scene = scenes.find(({ end }) => frame < end);
      if (scene !== active) {
        active.canvas.hidden = true;
        scene.canvas.hidden = false;
        active = scene;
      }
      scene.segment.renderAt((frame - scene.start) / fps);
    },
  };
}

async function loadSoundtrack() {
  const response = await fetch(soundtrack);
  if (!response.ok) throw new Error('发布包音轨加载失败。');
  const blob = await response.blob();
  await new Promise((accept, reject) => {
    audio.addEventListener('loadedmetadata', accept, { once: true });
    audio.addEventListener('error', () => reject(new Error('浏览器无法读取音轨。')), { once: true });
    audio.src = URL.createObjectURL(blob);
  });
}

async function start() {
  const [timeline] = await Promise.all([
    createTimeline({ width: 1440, height: 1080, quality: '1080' }),
    loadSoundtrack(),
  ]);

  timeline.renderFrame(0);
  status.hidden = true;

  let previousFrame = 0;
  let animation = 0;
  function draw() {
    const frame = Math.floor(audio.currentTime * timeline.fps);
    if (frame !== previousFrame) {
      timeline.renderFrame(frame);
      previousFrame = frame;
    }
  }
  function advance() {
    draw();
    if (!audio.paused) animation = requestAnimationFrame(advance);
  }
  audio.addEventListener('play', () => {
    cancelAnimationFrame(animation);
    advance();
  });
  audio.addEventListener('pause', () => {
    cancelAnimationFrame(animation);
    draw();
  });
  audio.addEventListener('seeked', draw);
  audio.addEventListener('ended', draw);
  audio.hidden = false;
}

start().catch((error) => {
  status.textContent = error.message;
  status.hidden = false;
  console.error(error);
});
