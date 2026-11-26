const tg = window.Telegram && window.Telegram.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  try { tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (e) {}
  try { tg.setBackgroundColor("#0E1218"); tg.setHeaderColor("#0E1218"); } catch (e) {}
}
const haptic = {
  eat() { try { tg && tg.HapticFeedback.impactOccurred("light"); } catch (e) {} },
  over() { try { tg && tg.HapticFeedback.notificationOccurred("error"); } catch (e) {} },
};

const COLS = 14, ROWS = 14, CELL = 30;
const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");
const ovTitle = document.getElementById("ovTitle");
const ovText = document.getElementById("ovText");
const ovBtn = document.getElementById("ovBtn");
const pauseBtn = document.getElementById("pauseBtn");

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

let snake, dir, queue, food, score, best, state, last, acc;

best = loadBest();
bestEl.textContent = best;

function loadBest() {
  try { return Number(localStorage.getItem("snakeBest")) || 0; } catch (e) { return 0; }
}
function saveBest() {
  try { localStorage.setItem("snakeBest", String(best)); } catch (e) {}
}

function reset() {
  snake = [{ x: 7, y: 7 }, { x: 6, y: 7 }, { x: 5, y: 7 }];
  dir = { x: 1, y: 0 };
  queue = [];
  score = 0;
  scoreEl.textContent = 0;
  acc = 0;
  placeFood();
}

function placeFood() {
  const free = [];
  for (let x = 0; x < COLS; x++)
    for (let y = 0; y < ROWS; y++)
      if (!snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
  food = free[Math.floor(Math.random() * free.length)];
}

function turn(nx, ny) {
  const ref = queue.length ? queue[queue.length - 1] : dir;
  if ((nx === ref.x && ny === ref.y) || (nx === -ref.x && ny === -ref.y)) return;
  if (queue.length < 2) queue.push({ x: nx, y: ny });
}

const keys = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
document.addEventListener("keydown", (e) => {
  if (keys[e.code]) {
    e.preventDefault();
    if (state === "idle" || state === "over") start();
    turn(...keys[e.code]);
  } else if (e.code === "Space") {
    e.preventDefault();
    togglePause();
  }
});

let touchStart = null;
canvas.addEventListener("touchstart", (e) => {
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });
canvas.addEventListener("touchmove", (e) => {
  if (!touchStart || state !== "running") return;
  const t = e.touches[0];
  const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 1 : -1, 0);
  else turn(0, dy > 0 ? 1 : -1);
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });

function start() {
  reset();
  state = "running";
  overlay.classList.add("hidden");
  pauseBtn.textContent = "Пауза";
  last = performance.now();
  requestAnimationFrame(loop);
}

function togglePause() {
  if (state === "running") {
    state = "paused";
    showOverlay("Пауза", "Игра остановлена", "Продолжить");
    pauseBtn.textContent = "Дальше";
  } else if (state === "paused") {
    resume();
  }
}

function resume() {
  state = "running";
  overlay.classList.add("hidden");
  pauseBtn.textContent = "Пауза";
  last = performance.now();
  requestAnimationFrame(loop);
}

function showOverlay(title, text, btn) {
  ovTitle.textContent = title;
  ovText.textContent = text;
  ovBtn.textContent = btn;
  overlay.classList.remove("hidden");
}

function stepDelay() {
  return Math.max(80, 150 - score * 3);
}

function loop(now) {
  if (state !== "running") return;
  acc += now - last;
  last = now;
  while (acc >= stepDelay() && state === "running") {
    acc -= stepDelay();
    tick();
  }
  draw();
  if (state === "running") requestAnimationFrame(loop);
}

function tick() {
  if (queue.length) dir = queue.shift();
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  const eating = head.x === food.x && head.y === food.y;

  const hitWall = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
  const body = eating ? snake : snake.slice(0, -1);
  const hitSelf = body.some((s) => s.x === head.x && s.y === head.y);
  if (hitWall || hitSelf) return gameOver();

  snake.unshift(head);
  if (eating) {
    score++;
    scoreEl.textContent = score;
    haptic.eat();
    if (snake.length === COLS * ROWS) return gameOver(true);
    placeFood();
  } else {
    snake.pop();
  }
}

function gameOver(won) {
  state = "over";
  haptic.over();
  if (score > best) {
    best = score;
    bestEl.textContent = best;
    saveBest();
  }
  draw();
  showOverlay(won ? "Победа!" : "Игра окончена", `Твой счёт: ${score}`, "Играть снова");
}

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;
}
const center = (s) => ({ x: s.x * CELL + CELL / 2, y: s.y * CELL + CELL / 2 });

function draw() {
  const headC = hexToRgb(css("--head")), tailC = hexToRgb(css("--tail"));

  ctx.fillStyle = css("--board");
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = css("--grid");
  for (let x = 0; x < COLS; x++)
    for (let y = 0; y < ROWS; y++)
      if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);

  const f = center(food);
  ctx.save();
  ctx.shadowColor = css("--food");
  ctx.shadowBlur = 16;
  ctx.fillStyle = css("--food");
  ctx.beginPath();
  ctx.arc(f.x, f.y + 1, CELL * 0.33, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(f.x - 4, f.y - 3, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#7CD992";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 8);
  ctx.quadraticCurveTo(f.x + 2, f.y - 13, f.x + 6, f.y - 12);
  ctx.stroke();

  const n = snake.length;
  ctx.lineCap = "round";
  for (let i = n - 1; i >= 0; i--) {
    const t = n > 1 ? i / (n - 1) : 0;
    const a = center(snake[i]);
    const b = i > 0 ? center(snake[i - 1]) : a;
    ctx.strokeStyle = ctx.fillStyle = mix(headC, tailC, t);
    ctx.lineWidth = CELL * (0.8 - 0.28 * t);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  const h = center(snake[0]);
  ctx.fillStyle = mix(headC, headC, 0);
  ctx.beginPath();
  ctx.arc(h.x, h.y, CELL * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = css("--food");
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(h.x + dir.x * 12, h.y + dir.y * 12);
  ctx.lineTo(h.x + dir.x * 19, h.y + dir.y * 19);
  ctx.stroke();

  for (const side of [-1, 1]) {
    const ex = h.x + dir.x * 4 - dir.y * 6 * side;
    const ey = h.y + dir.y * 4 + dir.x * 6 * side;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(ex, ey, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0E1218";
    ctx.beginPath();
    ctx.arc(ex + dir.x * 1.5, ey + dir.y * 1.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

ovBtn.addEventListener("click", () => (state === "paused" ? resume() : start()));
pauseBtn.addEventListener("click", togglePause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "running") togglePause();
});

reset();
state = "idle";
draw();