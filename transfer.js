const TAU = 2 * Math.PI;
const fract = (x) => x - Math.floor(x);
const mix = (a, b, t) => a + (b - a) * t;
const seed = (i) => fract(Math.sin(i * 138.273 + 21.974) * 43758.5453);

const brainOutline = new Path2D(`
  M -1.07 .05 C -1.19 -.11 -1.13 -.34 -.96 -.43
  C -1.01 -.61 -.82 -.78 -.64 -.74 C -.53 -.91 -.34 -.93 -.20 -.82
  C -.06 -.94 .15 -.92 .27 -.82 C .42 -.87 .62 -.78 .68 -.67
  C .88 -.68 1.02 -.52 .99 -.36 C 1.14 -.26 1.16 -.06 1.04 .06
  C 1.16 .19 1.05 .38 .90 .40 C .86 .57 .64 .64 .45 .53
  C .35 .47 .25 .43 .14 .48 L .09 .74 Q .06 .80 -.03 .77 L -.16 .73
  Q -.21 .70 -.19 .64 L -.18 .46 C -.35 .52 -.50 .48 -.60 .36
  C -.81 .40 -1 .28 -1.01 .16 Q -1.07 .11 -1.07 .05 Z
`);
const brainFolds = new Path2D(`
  M -.96 -.44 C -.85 -.35 -.78 -.38 -.71 -.28 S -.77 -.10 -.62 -.06 S -.37 -.17 -.41 -.31
  M -.64 -.73 C -.57 -.65 -.65 -.54 -.52 -.52 S -.35 -.57 -.30 -.44
  M -.20 -.81 C -.20 -.64 -.02 -.71 .04 -.54 S -.04 -.35 -.20 -.35 S -.33 -.23 -.30 -.12
  M .25 -.80 C .30 -.69 .23 -.60 .36 -.57 S .52 -.50 .43 -.39 S .20 -.42 .18 -.26
  M .68 -.67 C .59 -.55 .68 -.49 .78 -.43 S .84 -.26 .67 -.24 S .49 -.21 .52 -.1
  M .98 -.36 C .93 -.20 1.04 -.14 .95 -.02 S .79 .02 .76 .15
  M -1.02 .15 C -.91 .04 -.77 .21 -.66 .13 S -.58 -.02 -.42 .02 S -.27 .13 -.30 .26
  M -.60 .35 C -.52 .25 -.48 .32 -.39 .34 S -.22 .32 -.17 .21 S -.10 .04 .04 .06
  M -.08 -.17 C .00 -.25 .12 -.26 .18 -.16 S .14 .04 .28 .08 S .51 .02 .62 .11
  M .14 .46 C .11 .31 .25 .22 .37 .23 S .56 .27 .66 .19 S .83 .23 .92 .26
  M .46 .37 C .57 .33 .67 .44 .82 .39 M .43 .45 C .54 .39 .67 .52 .79 .47
  M -.12 .42 Q -.06 .51 -.06 .70
`);
const synapses = Array.from({ length: 81 }, (_, i) => [2.17 * (seed(i + 101) - .5), 1.40 * seed(i + 182) - .84]);
const neuralLinks = synapses.flatMap((a, i) => synapses.slice(i + 1)
  .filter(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < .29).slice(0, 3).map(b => [a, b]));

const board = new Path2D("M -1.18 -.67 L -.93 -.91 H .94 L 1.19 -.66 V .63 L .95 .88 H -.95 L -1.18 .66 Z");
const boardTraces = [
  [[-1.18, -.40], [-.95, -.40], [-.75, -.59], [-.75, -.72], [-.56, -.72]],
  [[-1.18, -.20], [-.94, -.20], [-.68, -.46], [-.50, -.46]],
  [[-1.18, .00], [-.90, .00], [-.73, -.17], [-.51, -.17]],
  [[-1.18, .20], [-.95, .20], [-.78, .03], [-.62, .03]],
  [[-1.18, .40], [-.96, .40], [-.79, .23], [-.65, .23]],
  [[-.91, .61], [-.91, .46], [-.76, .31], [-.70, .31]],
  [[-.24, .71], [-.05, .71], [.12, .54], [.12, .38], [.31, .19]],
  [[.03, .80], [.16, .80], [.32, .64], [.32, .51], [.43, .40]],
  [[.18, -.77], [.36, -.77], [.56, -.57], [.76, -.57], [.94, -.75]],
  [[.30, -.68], [.50, -.48], [.83, -.48], [1.08, -.71]],
  [[1.10, -.28], [.99, -.17], [.79, -.17], [.63, .00]],
  [[1.10, -.10], [.94, .06], [.81, .06], [.72, .15]],
  [[1.10, .13], [.97, .26], [.87, .26], [.81, .34]],
  [[1.08, .41], [.92, .57], [.84, .57], [.68, .73], [.45, .73]],
  [[.96, .72], [.85, .82], [.55, .82]],
];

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

function drawBrain(ctx, x, y, radius, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  const glow = ctx.createRadialGradient(0, -.13, .14, 0, -.13, 1.5);
  glow.addColorStop(0, "#8378e252");
  glow.addColorStop(.58, "#6264b827");
  glow.addColorStop(1, "#6c70bd00");
  ctx.fillStyle = glow;
  ctx.fillRect(-1.5, -1.42, 3, 2.84);

  const tissue = ctx.createLinearGradient(-1, -.8, 1, .65);
  tissue.addColorStop(0, "#292841");
  tissue.addColorStop(.54, "#1b2340");
  tissue.addColorStop(1, "#17374c");
  ctx.fillStyle = tissue;
  ctx.fill(brainOutline);
  ctx.save();
  ctx.clip(brainOutline);
  for (const [i, [a, b]] of neuralLinks.entries()) {
    line(ctx, [a, b], "#a6baf83c", .65 / radius);
    if (i % 13 === 0) {
      const t = fract(time * .39 + seed(i + 255));
      point(ctx, mix(a[0], b[0], t), mix(a[1], b[1], t), 1.35 / radius, "#bdf3ff");
    }
  }
  synapses.forEach(([sx, sy], i) => {
    const pulse = .40 + .49 * (.5 + .5 * Math.sin(time * 2.7 + i * .84));
    point(ctx, sx, sy, (i % 6 === 0 ? 1.65 : .9) / radius, "rgba(193,198,251," + pulse + ")");
  });
  ctx.restore();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#91a9ff2b";
  ctx.lineWidth = 6 / radius;
  ctx.stroke(brainOutline);
  ctx.strokeStyle = "#c1caffdb";
  ctx.lineWidth = 1.4 / radius;
  ctx.stroke(brainOutline);
  ctx.strokeStyle = "#b6b0f9a8";
  ctx.lineWidth = 1.05 / radius;
  ctx.stroke(brainFolds);
  ctx.restore();
}

function signal(ctx, trace, progress) {
  const segment = progress * (trace.length - 1);
  const index = Math.floor(segment);
  const [ax, ay] = trace[index];
  const [bx, by] = trace[index + 1];
  point(ctx, mix(ax, bx, segment - index), mix(ay, by, segment - index), .016, "#aff5ff");
}

function drawArm(ctx, x, y, radius, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  const glow = ctx.createRadialGradient(0, -.05, .12, 0, -.05, 1.54);
  glow.addColorStop(0, "#63d9f744");
  glow.addColorStop(1, "#297b9a00");
  ctx.fillStyle = glow;
  ctx.fillRect(-1.54, -1.49, 3.08, 2.98);
  ctx.fillStyle = "#0e2536";
  ctx.fill(board);
  ctx.strokeStyle = "#65c8e4a6";
  ctx.lineWidth = 1.25 / radius;
  ctx.stroke(board);

  for (const [i, trace] of boardTraces.entries()) {
    line(ctx, trace, i % 3 === 0 ? "#68c7dd9c" : "#3c96b47a", .82 / radius);
    for (const [px, py] of [trace[0], trace.at(-1)]) {
      point(ctx, px, py, .025, "#3e8ba7");
      point(ctx, px, py, .012, "#a1eaf2");
    }
    if (i % 2 === 0) signal(ctx, trace, fract(time * .35 + seed(i + 8)));
  }
  for (const side of [-1, 1]) {
    for (let tick = 0; tick < 8; tick++) {
      const py = -.47 + .13 * tick;
      line(ctx, [[side * 1.16, py], [side * 1.25, py]], "#66c9e683", 1.1 / radius);
    }
  }

  const shoulder = [-.52, .42];
  const elbow = [-.26 + .043 * Math.sin(time * 1.2), -.46];
  const wrist = [.43 + .049 * Math.sin(time * 1.2), -.35 + .08 * Math.sin(time * 1.2 + .45)];
  const gripper = [wrist[0] + .12, wrist[1] + .26];
  ctx.fillStyle = "#142e42";
  ctx.strokeStyle = "#89d8ed";
  ctx.lineWidth = 1.25 / radius;
  ctx.beginPath();
  ctx.roundRect(-.88, .51, .71, .19, .047);
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const links = [shoulder, elbow, wrist, gripper];
  line(ctx, links, "#040e1b", .33);
  line(ctx, links, "#82d4eb", .245);
  line(ctx, links, "#204760", .215);
  line(ctx, links, "#8adce6aa", .034);
  for (const [px, py] of links.slice(0, -1)) {
    point(ctx, px, py, .139, "#8cdeee");
    point(ctx, px, py, .119, "#1b384b");
    point(ctx, px, py, .063, "#5896ad");
    point(ctx, px, py, .028, "#c3f1fc");
  }
  ctx.save();
  ctx.translate(...gripper);
  ctx.rotate(-.29);
  line(ctx, [[-.13,0],[.13,0]], "#9be4f3", .08);
  for (const side of [-1, 1]) {
    const finger = [[side * .11, .01], [side * .18, .13], [side * .13, .26]];
    line(ctx, finger, "#78b9d3", .061);
    point(ctx, side * .13, .26, .036, "#c5f5ff");
  }
  ctx.restore();
  ctx.strokeStyle = "#eec193cc";
  ctx.fillStyle = "#573e31";
  ctx.lineWidth = 1.1 / radius;
  ctx.beginPath();
  ctx.roundRect(.49, .35, .22, .18, .026);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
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
    transfer(ctx, ax + r * .86, bx - r * 1.14, y, r, width, time);
    drawBrain(ctx, ax, y, r, time);
    drawArm(ctx, bx, y, r, time);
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
