const TAU = 2 * Math.PI;
const fract = (x) => x - Math.floor(x);
const mix = (a, b, t) => a + (b - a) * t;
const seed = (i) => fract(Math.sin(i * 138.273 + 21.974) * 43758.5453);

const agentNodes = Array.from({ length: 104 }, (_, i) => {
  const y = 1 - 2 * (i + .5) / 104;
  const band = Math.sqrt(1 - y * y);
  const angle = i * Math.PI * (3 - Math.sqrt(5));
  return [band * Math.cos(angle), y, band * Math.sin(angle)];
});

function line(ctx, points, color, width = 1) {
  ctx.beginPath();
  for (const [i, point] of points.entries()) {
    if (i === 0) ctx.moveTo(point[0], point[1]);
    else ctx.lineTo(point[0], point[1]);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function point(ctx, x, y, size, color) {
  ctx.beginPath();
  ctx.arc(x, y, size, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

function backdrop(ctx, width, height, centerY, radius) {
  const horizon = centerY + radius * .19;
  const floorEnd = height * .86;
  for (let i = -24; i <= 24; i++) {
    line(ctx, [[width / 2 + i * width * .018, horizon], [width / 2 + i * width * .075, floorEnd]], "#86c4ff13");
  }
  for (let i = 0; i < 11; i++) {
    const y = mix(horizon, floorEnd, Math.pow(i / 10, 1.9));
    const breadth = width * (.51 + i * .046);
    line(ctx, [[(width - breadth) / 2, y], [(width + breadth) / 2, y]], "#86c4ff16");
  }
  line(ctx, [[width * .075, floorEnd], [width * .925, floorEnd]], "#8dc9f127");
}

function agent(ctx, x, y, radius, time) {
  const glow = ctx.createRadialGradient(x, y, .06 * radius, x, y, 1.35 * radius);
  glow.addColorStop(0, "#b2a0f035");
  glow.addColorStop(.58, "#777dd81b");
  glow.addColorStop(1, "#5c7eec00");
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius * 1.4, y - radius * 1.4, radius * 2.8, radius * 2.8);

  const yaw = time * .23;
  const pitch = .31;
  const ca = Math.cos(yaw);
  const sa = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  function project([sx, sy, sz]) {
    const vx = ca * sx + sa * sz;
    const vz = -sa * sx + ca * sz;
    return [x + vx * radius, y + (sy * cp - vz * sp) * radius, sy * sp + vz * cp];
  }

  for (let i = 0; i < 7; i++) {
    const a = Math.PI * i / 7;
    const ring = Array.from({ length: 49 }, (_, j) => {
      const b = TAU * j / 48;
      return project([Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]);
    });
    line(ctx, ring, "#9ab3fa35");
  }

  for (const yLevel of [-.68, -.34, 0, .34, .68]) {
    const s = Math.sqrt(1 - yLevel * yLevel);
    const ring = Array.from({ length: 49 }, (_, j) => {
      const a = TAU * j / 48;
      return project([s * Math.cos(a), yLevel, s * Math.sin(a)]);
    });
    line(ctx, ring, "#8aabe93d");
  }

  const nodes = agentNodes.map(project).sort((a, b) => a[2] - b[2]);
  nodes.forEach(([px, py, pz], i) => {
    const front = (pz + 1) / 2;
    const pulse = .86 + .14 * Math.sin(time * 3 + i);
    const size = Math.max(1, radius * (.012 + .012 * front));
    point(ctx, px, py, size * pulse, "rgba(180, 194, 255," + (.26 + .69 * front) + ")");
    if (front > .75 && i % 7 === 0) {
      point(ctx, px, py, size * 3.1, "#a8b8ff26");
    }
  });

  ctx.strokeStyle = "#9fb6f478";
  ctx.lineWidth = .85;
  ctx.beginPath();
  ctx.ellipse(x, y, radius * 1.36, radius * .33, -.28, 0, TAU);
  ctx.stroke();
  const orbital = time * .46 + .5;
  const ex = radius * 1.36 * Math.cos(orbital);
  const ey = radius * .33 * Math.sin(orbital);
  point(ctx, x + .96 * ex + .277 * ey, y - .277 * ex + .96 * ey, 2.1, "#c4c6ff");
}

function lattice(ctx, x, y, radius, time) {
  const ax = radius * .81;
  const bx = radius * .58;
  const ay = radius * .26;
  const by = radius * .29;
  const layerHeight = radius * .24;
  const plateSpacing = radius * .26;

  function corner(u, v, dy) {
    return [x + ax * u - bx * v, y + ay * u + by * v + dy];
  }
  function face(points, fill, stroke, weight = 1) {
    ctx.beginPath();
    points.forEach((p, index) => index ? ctx.lineTo(...p) : ctx.moveTo(...p));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = weight;
    ctx.stroke();
  }

  const glow = ctx.createRadialGradient(x, y, radius * .1, x, y, radius * 1.65);
  glow.addColorStop(0, "#70deff36");
  glow.addColorStop(1, "#287da800");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 1.7 * radius, y - 1.7 * radius, radius * 3.4, radius * 3.4);

  for (let level = 4; level >= 0; level--) {
    const depth = (level - 2) * plateSpacing;
    const a = corner(-.84, -.80, depth);
    const b = corner(.84, -.80, depth);
    const c = corner(.84, .80, depth);
    const d = corner(-.84, .80, depth);
    const base = depth + layerHeight * .48;
    face([d, c, corner(.84, .80, base), corner(-.84, .80, base)], "#163e54", "#50899e94");
    face([b, c, corner(.84, .80, base), corner(.84, -.80, base)], "#102537", "#4e90ae85");
    face([a, b, c, d], level === 0 ? "#173c51" : "#122b3f", "#86e8fd9b");

    for (let tick = 1; tick < 7; tick++) {
      const u = -.84 + 1.68 * tick / 7;
      const v = -.8 + 1.6 * tick / 7;
      if (level === 0) {
        line(ctx, [corner(u, -.8, depth), corner(u, .8, depth)], "#78cde145");
        line(ctx, [corner(-.84, v, depth), corner(.84, v, depth)], "#78cde145");
      }
      const led = corner(u, .8, base - .04 * radius);
      const flash = .36 + .64 * Math.pow(.5 + .5 * Math.sin(time * 2 - tick * .8 + level), 2);
      point(ctx, led[0], led[1], Math.max(1.05, radius * .017), "rgba(138, 236, 252," + flash + ")");
    }
  }

  const top = -2 * plateSpacing - .029 * radius;
  for (let i = 0; i < 22; i++) {
    const sx = Math.round(seed(i + 12) * 6) / 6 * 1.42 - .71;
    const sy = Math.round(seed(i + 62) * 6) / 6 * 1.36 - .68;
    const p = corner(sx, sy, top);
    const flash = .26 + .68 * (.5 + .5 * Math.sin(time * 3.2 - sx * 4 + i));
    point(ctx, p[0], p[1], Math.max(1.25, radius * .019), "rgba(151, 242, 250," + flash + ")");
  }
}

function transfer(ctx, startX, endX, y, radius, width, time) {
  const lanes = width < 550 ? 12 : 26;
  const distance = endX - startX;
  for (let i = 0; i < lanes; i++) {
    const offset = i / (lanes - 1) - .5;
    const sy = y + offset * radius * 1.36;
    const ey = y + offset * radius * .72 + Math.sin(i * .93) * radius * .09;
    const drift = (seed(i + 7) - .5) * radius * .67;
    const y1 = sy + drift;
    const y2 = ey - drift;
    const color = ctx.createLinearGradient(startX, y, endX, y);
    color.addColorStop(0, "#99a4f449");
    color.addColorStop(.45, "#59b8ef49");
    color.addColorStop(1, "#9ae5ff83");
    ctx.strokeStyle = color;
    ctx.lineWidth = i % 5 === 0 ? 1.2 : .65;
    ctx.beginPath();
    ctx.moveTo(startX, sy);
    ctx.bezierCurveTo(startX + distance * .29, y1, endX - distance * .29, y2, endX, ey);
    ctx.stroke();
    for (let j = 0; j < (i % 3 === 0 ? 3 : 2); j++) {
      const t = fract(time * (.12 + seed(i + 29) * .12) + seed(3 * i + j + 81));
      const s = 1 - t;
      const px = s * s * s * startX + 3 * s * s * t * (startX + distance * .29) +
        3 * s * t * t * (endX - distance * .29) + t * t * t * endX;
      const py = s * s * s * sy + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * ey;
      const faded = .3 + .65 * Math.sin(Math.PI * t);
      ctx.fillStyle = "rgba(146, 222, 253," + faded + ")";
      ctx.fillRect(px - 2, py - .75, i % 5 === 0 ? 9 : 4, i % 5 === 0 ? 2 : 1.4);
    }
  }
}

export function startTransfer(canvas) {
  const ctx = canvas.getContext("2d");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let inView = false;
  let frame = 0;

  function draw(time) {
    ctx.clearRect(0, 0, width, height);
    const r = Math.min(height * .30, width * .097, 120);
    const ax = width * .176;
    const bx = width * .823;
    const y = height * .43;
    backdrop(ctx, width, height, y, r);
    transfer(ctx, ax + r * .67, bx - r * .73, y, r, width, time);
    agent(ctx, ax, y, r, time);
    lattice(ctx, bx, y, r, time);
  }

  function tick(stamp) {
    draw(stamp * .001);
    frame = inView && !motion.matches ? requestAnimationFrame(tick) : 0;
  }

  function manageMotion() {
    if (inView && !motion.matches) {
      if (!frame) frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      draw(2.1);
    }
  }

  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(1.65, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(2.1);
    manageMotion();
  }).observe(canvas);

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    manageMotion();
  }).observe(canvas);
  motion.addEventListener("change", manageMotion);
}
