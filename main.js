const stage = document.getElementById('stage');
const slides = [...document.querySelectorAll('.slide')];
let current = 0;

// 兩顆骰子：點骰子或按鈕才擲，兩顆一起轉、各自出點數
const dice = [...document.querySelectorAll('.rollDice')];
// 每個點數對應 .box 的 X、Y、Z 旋轉角度
const boxRotations = { 1: [0, 0, 0], 2: [90, 0, 0], 3: [0, 270, 0], 4: [0, 90, 0], 5: [270, 0, 0], 6: [0, 180, 0] };
const rotations = dice.map(() => [0, 0, 0]);
const ROLL_MS = 1500; // 跟 style.css 裡 .rollDice .box 的 transition 時間一致
let rolling = false;
let rollTimer;

// 擲完後恐龍像棋子一樣往右跳，兩顆骰子總和幾點就跳幾格。一格 120px，共 11 格，
// 超過最右邊那格時，用同樣的速度一格一格跳出右邊畫面，再從左邊畫面外跳回起點停住
const walkers = document.querySelector('.walkers');
const CELLS = 11;
const CELL = 120;
const HOP_MS = 300;
let cell = 0;

function walk(points) {
  const side = Math.max(0, (innerWidth / Math.min(innerWidth / 1920, innerHeight / 1080) - 1920) / 2); // 畫布外看得到的寬度
  const hops = [];
  for (let i = 0; i < points; i++) {
    const from = cell * CELL;
    cell = (cell + 1) % CELLS;
    if (cell) hops.push([from, cell * CELL]);
    else {
      // 長頸龍左緣在 160、三角龍右緣在 670，兩隻都離開畫面才換邊
      for (let x = from; x < 1760 + side; x += CELL) hops.push([x, x + CELL]);
      for (let x = -Math.ceil((670 + side) / CELL) * CELL; x < 0; x += CELL) hops.push([x, x + CELL]);
      break;
    }
  }
  walkers.style.translate = `${cell * CELL}px`;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { rolling = false; return; }
  // 每一跳：前 3/4 的時間在空中，剩下 1/4 落地停一下
  const frames = hops.flatMap(([from, to], i) => [[0, 0, 0], [.19, .25, 36], [.38, .5, 48], [.56, .75, 36], [.75, 1, 0], [1, 1, 0]].map(([t, x, height]) => ({
    translate: `${from + (to - from) * x}px ${-height}px`,
    offset: (i + t) / hops.length,
    easing: 'steps(2)',
  })));
  walkers.animate(frames, hops.length * HOP_MS).onfinish = () => { rolling = false; }; // 跳完才能再擲
}

// 恐龍回到起點，每次進到該頁時用
function reset() {
  clearTimeout(rollTimer);
  rolling = false;
  cell = 0;
  walkers.getAnimations().forEach((animation) => animation.cancel());
  walkers.style.translate = '';
}

function roll(values = dice.map(() => Math.floor(Math.random() * 6) + 1)) {
  if (rolling) return;
  rolling = true;
  rollTimer = setTimeout(() => {
    walk(values.reduce((sum, value) => sum + value));
  }, ROLL_MS);
  dice.forEach((die, i) => {
    // X、Y 軸各多轉 2 圈，再補到目標角度。圈數太多時每格畫面轉的角度太大，看起來會卡
    rotations[i] = rotations[i].map((angle, axis) => {
      const offset = (boxRotations[values[i]][axis] - (angle % 360) + 360) % 360;
      return angle + (axis < 2 ? 720 : 0) + offset;
    });
    const box = die.querySelector('.box');
    box.getBoundingClientRect(); // 頁面剛顯示時先算一次版面，transition 才會跑
    box.style.transform = rotations[i].map((angle, axis) => `rotate${'XYZ'[axis]}(${angle}deg)`).join(' ');
  });
}

[...dice, document.querySelector('.rollBtn')].forEach((button) => button.addEventListener('click', (e) => {
  roll();
  if (e.detail) button.blur(); // 滑鼠點完不留焦點，空白鍵才能繼續換頁
}));

function show(n) {
  const before = current;
  current = Math.max(0, Math.min(slides.length - 1, n));
  slides.forEach((s, i) => s.classList.toggle('on', i === current));
  document.getElementById('count').textContent = `${current + 1}/${slides.length}`;
  history.replaceState(null, '', `#${current + 1}`);
  if (current !== before && slides[current].contains(dice[0])) reset();
}

// 1920x1080 的畫面等比縮放置中
function fit() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `scale(${k}) translate(-50%, -50%)`;
}

addEventListener('resize', fit);
addEventListener('hashchange', () => show((parseInt(location.hash.slice(1), 10) || 1) - 1));
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ' && e.target.closest('button')) return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); show(current + 1); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); show(current - 1); }
  else if (e.key === 'Home') show(0);
  else if (e.key === 'End') show(slides.length - 1);
  else if (e.key === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
});
document.getElementById('prev').onclick = () => show(current - 1);
document.getElementById('next').onclick = () => show(current + 1);

// 點畫面任一處到下一頁，換頁列、骰子和擲骰子按鈕除外
addEventListener('click', (e) => { if (!e.target.closest('nav, .rollDice, .rollBtn')) show(current + 1); });

// 觸控：左右滑動換頁（單指、水平位移超過 50px）
let touch = null;
addEventListener('touchstart', (e) => { touch = e.touches.length === 1 ? e.touches[0] : null; });
addEventListener('touchend', (e) => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.clientX;
  const dy = e.changedTouches[0].clientY - touch.clientY;
  touch = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(current + (dx < 0 ? 1 : -1));
});

// images/ 裡有對應檔名就換成圖片，沒有就保留虛線框
document.querySelectorAll('.slot').forEach((slot) => {
  const exts = ['png', 'jpg', 'webp'];
  const img = new Image();
  img.alt = slot.parentElement.querySelector('h2')?.textContent ?? '桌遊展的骰子';
  img.onload = () => {
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
    slot.style.border = '0';
    slot.replaceChildren(img);
  };
  img.onerror = () => { if (exts.length) img.src = `${slot.dataset.img}.${exts.shift()}`; };
  img.onerror();
});

// 滑鼠移動時才顯示換頁列，停 1.5 秒後收起
let idle;
addEventListener('mousemove', () => {
  document.body.classList.add('mouse');
  clearTimeout(idle);
  idle = setTimeout(() => document.body.classList.remove('mouse'), 1500);
});

fit();
show((parseInt(location.hash.slice(1), 10) || 1) - 1);
