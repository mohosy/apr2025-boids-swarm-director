const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");

const countInput = document.getElementById("count");
const alignInput = document.getElementById("align");
const cohesionInput = document.getElementById("cohesion");
const separationInput = document.getElementById("separation");
const speedInput = document.getElementById("speed");
const respawnBtn = document.getElementById("respawn");
const predatorBtn = document.getElementById("togglePredator");
const statusEl = document.getElementById("status");
const metricsEl = document.getElementById("metrics");

let boids = [];
let predatorOn = false;
let predator = { x: canvas.width / 2, y: canvas.height / 2 };
let frames = 0;
let fps = 0;
let fpsTimer = performance.now();

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clampMag(v, max) {
  const mag = Math.hypot(v.x, v.y);
  if (mag === 0 || mag <= max) return v;
  v.x = (v.x / mag) * max;
  v.y = (v.y / mag) * max;
  return v;
}

function spawnBoids() {
  const n = Number(countInput.value);
  boids = Array.from({ length: n }, () => ({
    x: rand(20, canvas.width - 20),
    y: rand(20, canvas.height - 20),
    vx: rand(-1, 1),
    vy: rand(-1, 1),
  }));
}

function steerBoid(i) {
  const self = boids[i];
  const viewRadius = 64;
  const sepRadius = 24;

  let neighbors = 0;
  let align = { x: 0, y: 0 };
  let cohesion = { x: 0, y: 0 };
  let separation = { x: 0, y: 0 };

  for (let j = 0; j < boids.length; j += 1) {
    if (i === j) continue;
    const other = boids[j];
    const dx = other.x - self.x;
    const dy = other.y - self.y;
    const d = Math.hypot(dx, dy);

    if (d > viewRadius || d < 1e-3) continue;

    neighbors += 1;
    align.x += other.vx;
    align.y += other.vy;
    cohesion.x += other.x;
    cohesion.y += other.y;

    if (d < sepRadius) {
      separation.x -= dx / d;
      separation.y -= dy / d;
    }
  }

  const force = { x: 0, y: 0 };

  if (neighbors > 0) {
    align.x = align.x / neighbors - self.vx;
    align.y = align.y / neighbors - self.vy;

    cohesion.x = cohesion.x / neighbors - self.x;
    cohesion.y = cohesion.y / neighbors - self.y;

    force.x += align.x * (Number(alignInput.value) / 5000);
    force.y += align.y * (Number(alignInput.value) / 5000);

    force.x += cohesion.x * (Number(cohesionInput.value) / 9000);
    force.y += cohesion.y * (Number(cohesionInput.value) / 9000);

    force.x += separation.x * (Number(separationInput.value) / 2400);
    force.y += separation.y * (Number(separationInput.value) / 2400);
  }

  const edgeMargin = 42;
  if (self.x < edgeMargin) force.x += 0.05;
  if (self.x > canvas.width - edgeMargin) force.x -= 0.05;
  if (self.y < edgeMargin) force.y += 0.05;
  if (self.y > canvas.height - edgeMargin) force.y -= 0.05;

  if (predatorOn) {
    const pdx = self.x - predator.x;
    const pdy = self.y - predator.y;
    const pd = Math.hypot(pdx, pdy);
    if (pd < 150 && pd > 1e-3) {
      force.x += (pdx / pd) * 0.22;
      force.y += (pdy / pd) * 0.22;
    }
  }

  self.vx += force.x;
  self.vy += force.y;

  clampMag(self, Number(speedInput.value) / 60);
}

function update() {
  for (let i = 0; i < boids.length; i += 1) steerBoid(i);

  boids.forEach((b) => {
    b.x += b.vx;
    b.y += b.vy;

    if (b.x < 0) b.x += canvas.width;
    if (b.x > canvas.width) b.x -= canvas.width;
    if (b.y < 0) b.y += canvas.height;
    if (b.y > canvas.height) b.y -= canvas.height;
  });
}

function drawBoid(b) {
  const a = Math.atan2(b.vy, b.vx);
  const size = 7;

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(a);

  ctx.fillStyle = "#7ec9ff";
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.8, size * 0.58);
  ctx.lineTo(-size * 0.8, -size * 0.58);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function render() {
  ctx.fillStyle = "rgba(4,10,18,0.24)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 130; i += 1) {
    const x = (i * 71) % canvas.width;
    const y = (i * 139) % canvas.height;
    ctx.fillStyle = "rgba(130,180,240,0.05)";
    ctx.fillRect(x, y, 1.4, 1.4);
  }

  boids.forEach(drawBoid);

  if (predatorOn) {
    const g = ctx.createRadialGradient(predator.x, predator.y, 0, predator.x, predator.y, 64);
    g.addColorStop(0, "rgba(255,92,120,0.28)");
    g.addColorStop(1, "rgba(255,92,120,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(predator.x, predator.y, 64, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff7f98";
    ctx.beginPath();
    ctx.arc(predator.x, predator.y, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const avgSpeed =
    boids.length > 0
      ? boids.reduce((s, b) => s + Math.hypot(b.vx, b.vy), 0) / boids.length
      : 0;

  statusEl.textContent = predatorOn ? "Running | Predator active" : "Running";

  metricsEl.innerHTML = [
    `Boids: ${boids.length}`,
    `Avg Speed: ${avgSpeed.toFixed(2)}`,
    `FPS: ${fps.toFixed(0)}`,
    `Align: ${(Number(alignInput.value) / 100).toFixed(2)}`,
    `Cohesion: ${(Number(cohesionInput.value) / 100).toFixed(2)}`,
    `Separation: ${(Number(separationInput.value) / 100).toFixed(2)}`,
  ]
    .map((m) => `<span class="pill">${m}</span>`)
    .join("");
}

function frame(now) {
  update();
  render();

  frames += 1;
  if (now - fpsTimer >= 1000) {
    fps = (frames * 1000) / (now - fpsTimer);
    frames = 0;
    fpsTimer = now;
  }

  requestAnimationFrame(frame);
}

canvas.addEventListener("mousemove", (e) => {
  if (!predatorOn) return;
  const rect = canvas.getBoundingClientRect();
  predator.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
  predator.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
});

respawnBtn.addEventListener("click", spawnBoids);
predatorBtn.addEventListener("click", () => {
  predatorOn = !predatorOn;
  predatorBtn.textContent = `Predator: ${predatorOn ? "On" : "Off"}`;
});

countInput.addEventListener("change", spawnBoids);

spawnBoids();
requestAnimationFrame(frame);
