const canvas = document.querySelector('canvas');
const button = document.querySelector('button');
const seek = document.querySelector('input');
const clock = document.querySelector('output');
const status = document.querySelector('#status');

function time(seconds) {
  const tenths = Math.round(seconds * 10);
  const minutes = Math.floor(tenths / 600);
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
  return minutes + ':' + rest;
}

async function start() {
  const { createSegment } = await import('../segments/seg01/index.js');
  const scene = await createSegment({ canvas });
  const { fps, frameCount, durationSec } = scene.getMeta();
  const last = frameCount - 1;
  const duration = time(durationSec);
  seek.max = last;
  let frame = 0;
  let startTime = 0;
  let playback = null;

  function show(next) {
    const index = Math.min(last, Math.max(0, next));
    if (index !== frame) scene.renderAt(index / fps);
    frame = index;
    seek.value = frame;
    const current = frame === last ? duration : time(frame / fps);
    seek.setAttribute('aria-valuetext', current + '，第 ' + (frame + 1) + ' 帧');
    clock.textContent = current + ' / ' + duration;
  }

  function pause() {
    cancelAnimationFrame(playback);
    playback = null;
    button.textContent = frame === last ? '重播' : '播放';
  }

  function advance() {
    const index = Math.floor((performance.now() - startTime) * fps / 1000);
    show(index);
    if (index >= frameCount) pause();
    else playback = requestAnimationFrame(advance);
  }

  function toggle() {
    if (playback !== null) return pause();
    if (frame === last) show(0);
    startTime = performance.now() - frame * 1000 / fps;
    button.textContent = '暂停';
    playback = requestAnimationFrame(advance);
  }

  function jump(index) {
    show(index);
    pause();
  }

  button.addEventListener('click', toggle);
  canvas.addEventListener('click', toggle);
  seek.addEventListener('input', () => jump(seek.valueAsNumber));
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) toggle();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      jump(frame + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  show(0);
  status.hidden = true;
  canvas.hidden = false;
  document.querySelector('#controls').hidden = false;
}

start().catch((error) => {
  status.textContent = '动画加载失败。' + error.message;
});
