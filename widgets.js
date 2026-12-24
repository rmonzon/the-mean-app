// Lets the sample widgets drift around their pen, bump into things, and be thrown.
(() => {
  const pen = document.getElementById("pen");
  const still = document.getElementById("still");
  const items = [...pen.querySelectorAll("li")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const CRUISE = 26; // Pixels a second: slow enough to read.
  const FASTEST = 1400;

  let bodies = [], width = 0, height = 0;
  let frame = 0, last = 0, visible = false, paused = false;

  /** Measures the plain layout, then sets the widgets loose from where they stand. */
  function setUp() {
    pen.classList.remove("loose");
    pen.style.height = "";
    for (const item of items) item.style.transform = "";
    still.hidden = calm.matches;
    bodies = [];
    if (calm.matches) return;
    width = pen.clientWidth;
    height = pen.clientHeight;
    const box = pen.getBoundingClientRect();
    bodies = items.map((item, index) => {
      const at = item.getBoundingClientRect();
      const angle = index * 2.4 + 0.7; // Spreads the directions out.
      return {
        item, x: at.left - box.left, y: at.top - box.top, w: at.width, h: at.height,
        vx: Math.cos(angle) * CRUISE, vy: Math.sin(angle) * CRUISE, phase: index * 1.3, held: false,
      };
    });
    pen.style.height = `${height}px`;
    pen.classList.add("loose");
    draw(0);
  }

  function draw(time) {
    for (const { item, x, y, phase } of bodies) {
      const tilt = Math.sin(time / 2600 + phase) * 1.8;
      item.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`;
    }
  }

  function keepInside(body) {
    const right = width - body.w, bottom = height - body.h;
    if (body.x < 0) { body.x = 0; body.vx = Math.abs(body.vx); }
    if (body.x > right) { body.x = right; body.vx = -Math.abs(body.vx); }
    if (body.y < 0) { body.y = 0; body.vy = Math.abs(body.vy); }
    if (body.y > bottom) { body.y = bottom; body.vy = -Math.abs(body.vy); }
  }

  /** Pushes two overlapping widgets apart along the shorter way out, and swaps their speed that way. */
  function bump(a, b) {
    const dx = b.x + b.w / 2 - a.x - a.w / 2, dy = b.y + b.h / 2 - a.y - a.h / 2;
    const overX = (a.w + b.w) / 2 - Math.abs(dx), overY = (a.h + b.h) / 2 - Math.abs(dy);
    if (overX <= 0 || overY <= 0) return;
    const [at, speed, over, way] = overX < overY ? ["x", "vx", overX, Math.sign(dx) || 1] : ["y", "vy", overY, Math.sign(dy) || 1];
    const share = a.held ? 0 : b.held ? 1 : 0.5; // Someone's finger doesn't give way.
    a[at] -= way * over * share;
    b[at] += way * over * (1 - share);
    if ((a[speed] - b[speed]) * way > 0) [a[speed], b[speed]] = [b[speed], a[speed]];
  }

  function step(seconds) {
    for (const body of bodies) {
      if (body.held) continue;
      // Thrown widgets lose interest and go back to drifting.
      const speed = Math.hypot(body.vx, body.vy) || 1;
      const next = speed + (CRUISE - speed) * Math.min(1, seconds * 1.5);
      body.vx *= next / speed;
      body.vy *= next / speed;
      body.x += body.vx * seconds;
      body.y += body.vy * seconds;
    }
    for (let round = 0; round < 4; round++) {
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) bump(bodies[i], bodies[j]);
      bodies.forEach(keepInside);
    }
  }

  function tick(time) {
    step(Math.min((time - last) / 1000, 1 / 30));
    last = time;
    draw(time);
    frame = requestAnimationFrame(tick);
  }

  /** Runs only while there is something to see. */
  function update() {
    cancelAnimationFrame(frame);
    if (!visible || paused || !bodies.length) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  still.addEventListener("click", () => {
    paused = !paused;
    pen.classList.toggle("still", paused);
    still.textContent = paused ? "Fine, float" : "Hold still";
    update();
  });

  for (const item of items) {
    let grip = null;
    item.addEventListener("pointerdown", (event) => {
      const body = bodies.find((each) => each.item === item);
      if (!body || paused || event.button !== 0) return;
      grip = { body, id: event.pointerId, dx: event.clientX - body.x, dy: event.clientY - body.y, x: event.clientX, y: event.clientY, time: event.timeStamp };
      body.held = true;
      body.vx = body.vy = 0;
      item.classList.add("held");
      item.setPointerCapture(event.pointerId);
    });
    item.addEventListener("pointermove", (event) => {
      if (!grip || event.pointerId !== grip.id) return;
      const { body } = grip;
      const seconds = Math.max((event.timeStamp - grip.time) / 1000, 1 / 240);
      const limit = (speed) => Math.max(-FASTEST, Math.min(FASTEST, speed));
      body.vx = limit(body.vx * 0.4 + ((event.clientX - grip.x) / seconds) * 0.6);
      body.vy = limit(body.vy * 0.4 + ((event.clientY - grip.y) / seconds) * 0.6);
      body.x = Math.max(0, Math.min(width - body.w, event.clientX - grip.dx));
      body.y = Math.max(0, Math.min(height - body.h, event.clientY - grip.dy));
      grip.x = event.clientX; grip.y = event.clientY; grip.time = event.timeStamp;
    });
    const letGo = (event) => {
      if (!grip || event.pointerId !== grip.id) return;
      const { body, time } = grip;
      if (event.timeStamp - time > 80) body.vx = body.vy = 0; // Put down, not thrown.
      if (!body.vx && !body.vy) body.vy = CRUISE / 4;
      body.held = false;
      item.classList.remove("held");
      grip = null;
    };
    item.addEventListener("pointerup", letGo);
    item.addEventListener("pointercancel", letGo);
  }

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(pen);
  new ResizeObserver(() => { if (pen.clientWidth !== width || !bodies.length) { setUp(); update(); } }).observe(pen);
  calm.addEventListener("change", () => { setUp(); update(); });
})();
