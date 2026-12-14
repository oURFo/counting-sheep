const world = document.querySelector('#world');
const canvas = document.querySelector('#meadow');
const ctx = canvas.getContext('2d');
const home = document.querySelector('#home');
const play = document.querySelector('#play');
const countButton = document.querySelector('#count');
const fullButton = document.querySelector('#fullscreen');
const shade = document.querySelector('#shade');
const number = document.querySelector('#number');

let count = 0;
let previousPress;
let intervals = [];
let consecutive = 0;
let darkness = 0;
let interval = 2000;
let elapsed = 0;
let previousFrame;
let lastJump = 0;
let nextJump = interval;
const automaticAdjustmentInterval = 15000;
let nextAutomaticAdjustment = automaticAdjustmentInterval;
let jumps = 0;
let countingAnimation;
let playing = false;
let immersive = false;
let aspect = 1;
const meadowZoom = 1.24;
const foregroundSheepSize = 3.6;
const jumpDuration = 1600;
const sheepInPen = [];
const landing = { x: 21, y: 84 };
const jumpStart = { x: 41, y: 82 };
const fencePoints = [[-2, 70], [6, 73], [15, 76], [23, 79], [30, 84], [34, 90], [36, 97], [36, 104]];

function toggleFullscreen(enter) {
  immersive = enter;
  world.classList.toggle('windowed', !enter);
  if (enter) {
    const request = world.requestFullscreen || world.webkitRequestFullscreen;
    if (request) Promise.resolve(request.call(world)).catch(() => {});
  } else {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if ((document.fullscreenElement || document.webkitFullscreenElement) && exit) {
      Promise.resolve(exit.call(document)).catch(() => {});
    }
  }
  fullButton.textContent = immersive ? '取消全螢幕' : '進入全螢幕';
}

function syncFullscreen() {
  immersive = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  world.classList.toggle('windowed', !immersive);
  fullButton.textContent = immersive ? '取消全螢幕' : '進入全螢幕';
}

function darkenAndSlow() {
  darkness = Math.min(100, darkness + 2);
  shade.style.opacity = darkness / 100;
  interval = Math.min(30000, interval * 1.03);
  nextJump = lastJump + interval;
}

document.addEventListener('fullscreenchange', syncFullscreen);
document.addEventListener('webkitfullscreenchange', syncFullscreen);
document.querySelector('#start').addEventListener('click', () => {
  toggleFullscreen(true);
  playing = true;
  home.hidden = true;
  play.hidden = false;
  fullButton.focus({ preventScroll: true, focusVisible: false });
});
fullButton.addEventListener('click', () => toggleFullscreen(!immersive));

countButton.addEventListener('click', () => {
  if (countButton.hidden || document.hidden) return;
  countButton.hidden = true;
  const now = performance.now();
  number.value = String(++count);
  countingAnimation?.cancel();
  countingAnimation = number.animate([
    { opacity: 0, transform: 'translateY(8px)' },
    { opacity: 1, transform: 'translateY(0)', offset: .25 / 1.4 },
    { opacity: 1, transform: 'translateY(0)', offset: .8 / 1.4 },
    { opacity: 0, transform: 'translateY(-5px)' },
  ], { duration: 1400, easing: 'linear' });
  if (previousPress !== undefined) {
    const gap = now - previousPress;
    if (intervals.length === 10) {
      const average = intervals.reduce((sum, value) => sum + value, 0) / 10;
      consecutive = gap < average ? consecutive + 1 : 0;
      if (consecutive === 3) {
        darkenAndSlow();
        consecutive = 0;
      }
      intervals.shift();
    }
    intervals.push(gap);
  }
  previousPress = now;
});

document.addEventListener('visibilitychange', () => {
  previousFrame = undefined;
  previousPress = undefined;
  intervals = [];
  consecutive = 0;
  if (document.hidden) countingAnimation?.pause();
  else if (countingAnimation?.playState === 'paused') countingAnimation.play();
});

function oval(x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function landscape(color, top, leftSlope, rightSlope) {
  ctx.beginPath();
  ctx.moveTo(0, top);
  ctx.bezierCurveTo(30, leftSlope, 49, rightSlope, 100, top);
  ctx.lineTo(100, 100);
  ctx.lineTo(0, 100);
  ctx.fillStyle = color;
  ctx.fill();
}

function sheep(x, y, size, phase = 0, height = 0, facing = 1) {
  const scaleX = Math.min(1, 1 / aspect);
  const scaleY = Math.min(1, aspect);
  oval(x, y + size * .16 * scaleY, size * (.51 - height * .021) * scaleX, size * .13 * scaleY, '#182d3555');
  ctx.save();
  ctx.translate(x, y - height * Math.max(.65, scaleY));
  ctx.scale(size * scaleX * facing, size * scaleY);
  ctx.lineWidth = .10;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#433c4b';
  for (const leg of [-.30, -.12, .13, .29]) {
    ctx.beginPath();
    ctx.moveTo(leg, -.05);
    ctx.lineTo(leg + Math.sin(phase + leg * 7) * .11, .19);
    ctx.stroke();
  }
  oval(-.04, -.25, .49, .32, '#beb698');
  for (const [a, b, r] of [[-.37,-.26,.21],[-.24,-.39,.24],[0,-.42,.26],[.22,-.32,.24],[-.07,-.19,.25]]) {
    oval(a, b, r, r * .87, '#eae1c1');
  }
  oval(-.43, -.31, .24, .22, '#504956');
  oval(-.29, -.43, .12, .07, '#504956');
  oval(-.51, -.35, .024, .024, '#fff2cc');
  ctx.restore();
}

function fence(points) {
  ctx.lineJoin = 'round';
  for (const offset of [-2.4, -.9]) {
    ctx.strokeStyle = offset < -1 ? '#aa8c68' : '#806b55';
    ctx.lineWidth = .50;
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y + offset) : ctx.moveTo(x, y + offset));
    ctx.stroke();
  }
  for (const [x, y] of points) {
    ctx.fillStyle = '#bf9b73';
    ctx.fillRect(x - .23, y - 3.15, .46, 3.4);
  }
}

function addSheepToPen(landedAt) {
  const y = 81 + Math.random() * 16;
  const rightEdge = Math.min(32, 21 + (y - 81) * 1.1);
  sheepInPen.push({
    landedAt,
    x: 3.5 + Math.random() * (rightEdge - 3.5),
    y,
    size: 3.32 + Math.random() * .59,
    facing: Math.random() < .5 ? -1 : 1,
  });
}

function drawSheepInPen() {
  const flock = sheepInPen.map(({ x, y, landedAt, size, facing }) => {
    const walking = Math.min(1, Math.max(0, (elapsed - landedAt) / 2600));
    return {
      x: landing.x + (x - landing.x) * walking,
      y: landing.y + (y - landing.y) * walking,
      size: foregroundSheepSize + (size - foregroundSheepSize) * walking,
      facing: walking < 1 ? (x > landing.x ? -1 : 1) : facing,
      phase: walking < 1 ? (elapsed - landedAt) / 115 : 0,
    };
  });
  flock.sort((a, b) => a.y - b.y);
  for (const member of flock) sheep(member.x, member.y, member.size, member.phase, 0, member.facing);
}

function render() {
  const sky = ctx.createLinearGradient(0, 0, 0, 65);
  sky.addColorStop(0, '#19283f');
  sky.addColorStop(.56, '#455166');
  sky.addColorStop(1, '#b68d79');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 100, 100);
  const halo = ctx.createRadialGradient(77, 16, 1, 77, 16, 14);
  halo.addColorStop(0, '#ffe4a85c');
  halo.addColorStop(1, '#ffe4a800');
  ctx.fillStyle = halo;
  ctx.fillRect(62, 1, 30, 30);
  oval(77, 16, 3.6 * Math.min(1, 1 / aspect), 3.6 * Math.min(1, aspect), '#f8e4b5');
  for (let i = 0; i < 66; i++) {
    oval((i * 71.13) % 100, (i * 23.29) % 51, i % 7 ? .075 : .15, i % 7 ? .075 : .15, '#ffe8bd85');
  }
  ctx.save();
  // Zoom around the bottom-left corner so the fence still meets both edges.
  ctx.translate(0, 100 * (1 - meadowZoom));
  ctx.scale(meadowZoom, meadowZoom);
  landscape('#526459', 61, 46, 69);
  landscape('#485f55', 66, 76, 48);
  landscape('#344e49', 73, 59, 69);
  landscape('#2b433f', 84, 68, 92);
  for (let i = 0; i < 270; i++) {
    const x = (i * 37.16) % 100;
    const y = 70 + (i * 11.93) % 30;
    oval(x, y, .11 + (y - 70) * .006, .085, i % 6 ? '#92a77935' : '#d9c38885');
  }
  for (let i = 0; i < 12; i++) {
    sheep(7 + (i * 13.7) % 88, 65 + (i * 6.3) % 10, .85 + i % 4 * .24, .4);
  }
  drawSheepInPen();
  const since = elapsed - lastJump;
  const moving = jumps > 0 && since < jumpDuration;
  const pass = Math.min(1, since / jumpDuration);
  const advance = jumps ? Math.min(1, since / jumpDuration) : 1;
  for (let i = 0; i < 6; i++) {
    sheep(jumpStart.x + i * 6 + (1 - advance) * 6, jumpStart.y + i * 1.2, foregroundSheepSize + i * .16,
      advance < 1 ? elapsed / 115 : 0);
  }
  fence(fencePoints);
  if (moving) {
    sheep(jumpStart.x + (landing.x - jumpStart.x) * pass,
      jumpStart.y + (landing.y - jumpStart.y) * pass,
      foregroundSheepSize, pass * 7, Math.sin(pass * Math.PI) * 8);
  }
  ctx.restore();
}

function frame(now) {
  if (!document.hidden && playing && previousFrame !== undefined) {
    elapsed += now - previousFrame;
    if (jumps > sheepInPen.length && elapsed - lastJump >= jumpDuration) {
      addSheepToPen(lastJump + jumpDuration);
    }
    if (elapsed >= nextJump) {
      lastJump = nextJump;
      nextJump += interval;
      jumps += 1;
      countButton.hidden = false;
    }
    while (elapsed >= nextAutomaticAdjustment) {
      darkenAndSlow();
      nextAutomaticAdjustment += automaticAdjustmentInterval;
    }
    if (elapsed - lastJump >= jumpDuration) countButton.hidden = true;
  }
  previousFrame = document.hidden ? undefined : now;
  render();
  requestAnimationFrame(frame);
}

function resize() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  aspect = canvas.width / canvas.height;
  ctx.setTransform(canvas.width / 100, 0, 0, canvas.height / 100, 0, 0);
}

new ResizeObserver(resize).observe(world);
resize();
requestAnimationFrame(frame);
