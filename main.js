const CONFIG = {
  recipient: "", // destinatario
  sender: "David o untipazo :D",       // remitente
  message: "Feliz Navidad, payasa. Gracias por este año de lives, chistes y pailas; me quedo con las risas y con lo bonito. Que lo que viene te encuentre bien, con tus payasadas viendo cosas buenas y el circo extrañándote. Cuídate mucho", // mensaje
  snowDelay: 300,     
  burstTime: 800,     
  openTime: 1200,     
  closeTime: 400      
};

const $ = (s) => document.querySelector(s);
const body = document.body;
const envelope = $(".envelope");
const flap = $(".envelope__flap");
const card = $(".card");
const controls = $(".controls");
const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
let isOpen = false;
let timers = [];
let snow;

const later = (fn, ms) => timers.push(setTimeout(fn, ms));

function initSnow() {
  const canvas = $(".snow");
  const ctx = canvas.getContext("2d");
  let w, h, flakes = [], raf = 0, last = 0;

  const flake = (burst = false) => {
    const r = 0.6 + Math.random() * 2.2;
    return {
      burst, r,
      x: burst ? -Math.random() * w * 0.6 : Math.random() * w,
      y: Math.random() * h,
      vy: 12 + r * 14,
      vx: burst ? w * (1 + Math.random()) : 0,
      phase: Math.random() * 6.28
    };
  };
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#f3efe6";
    for (const f of flakes) {
      ctx.globalAlpha = 0.25 + f.r / 5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 6.29);
      ctx.fill();
    }
  };
  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    for (const f of flakes) {
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(now / 1400 + f.phase) * 10) * dt;
      if (!f.burst && f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
    }
    flakes = flakes.filter((f) => !f.burst || f.x < w + 4);
    draw();
    raf = requestAnimationFrame(tick);
  };
  const start = () => {
    cancelAnimationFrame(raf);
    if (motionQuery.matches) return draw(); // copos quietos
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flakes = Array.from({ length: Math.min(140, Math.round(w / 8)) }, () => flake());
    draw();
  };

  resize();
  flakes = [];
  draw();
  setTimeout(() => { resize(); start(); }, CONFIG.snowDelay);
  addEventListener("resize", () => { resize(); start(); }, { passive: true });

  return {
    start,
    burst() {
      if (motionQuery.matches) return;
      
      const extra = Array.from({ length: 160 }, () => flake(true));
      extra.forEach((f) => { f.vx *= 1000 / CONFIG.burstTime; });
      flakes.push(...extra);
    }
  };
}

const params = new URLSearchParams(location.search);
const read = (key, fallback, max) => (params.get(key)?.trim() || fallback).slice(0, max);
const data = {
  recipient: read("to", CONFIG.recipient, 40),
  sender: read("from", CONFIG.sender, 40),
  message: read("msg", CONFIG.message, 280)
};

function splitLines() {
  const box = $(".card__message");
  const words = data.message.split(/\s+/).map((word) => {
    const span = document.createElement("span");
    span.textContent = word;
    return span;
  });
  box.replaceChildren(...words.flatMap((s) => [s, " "]));
  const lines = new Map();
  words.forEach((s) => lines.set(s.offsetTop, [...(lines.get(s.offsetTop) || []), s.textContent]));
  box.replaceChildren(...[...lines.values()].map((line, i) => {
    const span = document.createElement("span");
    span.className = "card__line";
    span.style.setProperty("--i", i);
    span.textContent = line.join(" ");
    return span;
  }));
}

function initCard() {
  for (const el of document.querySelectorAll("[data-field]")) el.textContent = data[el.dataset.field];
  splitLines();
  document.fonts.ready.then(splitLines);
}

function setState(open) {
  timers.forEach(clearTimeout);
  timers = [];
  isOpen = open;
  body.classList.add("is-animating");
  body.classList.toggle("is-open", open);
  envelope.inert = open;
  card.inert = controls.inert = !open;
  later(() => body.classList.remove("is-animating"), open ? CONFIG.openTime : CONFIG.closeTime);
}

function openEnvelope() {
  if (isOpen) return;
  splitLines();
  void card.offsetWidth; // aplica el estado inicial de las líneas
  flap.style.transform = "";
  setState(true);
  snow.burst();
  later(() => card.focus({ preventScroll: true }), CONFIG.openTime);
}

function closeEnvelope() {
  if (!isOpen) return;
  setState(false);
  later(() => envelope.focus({ preventScroll: true }), CONFIG.closeTime);
}

function initEnvelope() {
  let startY = null, progress = 0, moved = false;

  envelope.addEventListener("pointerdown", (e) => {
    moved = false;
    if (e.button || !flap.contains(e.target) || motionQuery.matches) return;
    startY = e.clientY;
    progress = 0;
    envelope.setPointerCapture(e.pointerId);
    envelope.classList.remove("is-springing");
    envelope.classList.add("is-dragging");
  });
  envelope.addEventListener("pointermove", (e) => {
    if (startY === null) return;
    const dy = startY - e.clientY;
    if (Math.abs(dy) > 6) moved = true;
    progress = clamp(dy / 140, 0, 1);
    flap.style.transform = `rotateX(${progress * 160}deg)`;
  }, { passive: true });

  const release = (cancelled) => {
    if (startY === null) return;
    startY = null;
    envelope.classList.remove("is-dragging");
    if (!cancelled && progress > 0.4) return openEnvelope();
    envelope.classList.add("is-springing"); // vuelve con muelle
    flap.style.transform = "";
    setTimeout(() => envelope.classList.remove("is-springing"), 450);
  };
  envelope.addEventListener("pointerup", () => release(false));
  envelope.addEventListener("pointercancel", () => release(true));

  envelope.addEventListener("click", (e) => { if (!moved || e.detail === 0) openEnvelope(); });
}

function initReplay() {
  $('[data-action="close"]').addEventListener("click", closeEnvelope);
  $('[data-action="replay"]').addEventListener("click", () => {
    closeEnvelope();
    later(openEnvelope, CONFIG.closeTime + 100);
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") closeEnvelope(); });
  document.addEventListener("click", (e) => {
    if (isOpen && !e.target.closest(".card, .controls, .envelope")) closeEnvelope();
  });
}

function initParallax() {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const tilt = $(".tilt");
  let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
  const tick = () => {
    x += (tx - x) * 0.1;
    y += (ty - y) * 0.1;
    tilt.style.setProperty("--ry", `${x}deg`);
    tilt.style.setProperty("--rx", `${y}deg`);
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.02 ? requestAnimationFrame(tick) : 0;
  };
  const aim = (nx, ny) => { tx = nx; ty = ny; if (!raf) raf = requestAnimationFrame(tick); };

  envelope.addEventListener("pointermove", (e) => {
    if (motionQuery.matches || isOpen) return;
    const r = envelope.getBoundingClientRect();
    aim(clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5) * 8,
      clamp(0.5 - (e.clientY - r.top) / r.height, -0.5, 0.5) * 8);
  }, { passive: true });
  envelope.addEventListener("pointerleave", () => aim(0, 0), { passive: true });
}

function respectReducedMotion() {
  motionQuery.addEventListener("change", () => snow.start());
}

snow = initSnow();
initCard();
initEnvelope();
initReplay();
initParallax();
respectReducedMotion();
