const flowByStage = [
  ["task", "policy", "rollout"],
  ["rollout", "refined"],
  ["refined", "rubric"],
  ["rubric", "policy"],
];
const stageTimes = [3.0, 3.35, 2.8, 3.1];
// Schematic action sequences used in the workflow diagram.
const actionTraces = {
  "rollout-1": [.58, .34, .43, .64, .56, .27, .41, .58, .76],
  "rollout-2": [.72, .55, .63, .40, .23, .45, .33, .50, .28],
  "rollout-G": [.64, .44, .54, .32, .49, .68, .51, .68, .78],
  "edit-1": [.58, .34, .43, .47, .26, .39, .56, .31, .38],
  "edit-G": [.64, .44, .54, .36, .24, .43, .38, .63, .74],
};
const chunkColors = ["#a8bed3", "#f5c18a", "#9de3fe"];

function measureActions(canvas, dpr, pitch, sharedRadius) {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const key = canvas.dataset.actionTrace;
  const values = actionTraces[key];
  const chunkCount = key.startsWith("edit-") ? chunkColors.length : 1;
  const radius = Math.min(sharedRadius, width / (8 * chunkCount));
  const outline = Math.min(2.4, radius * .59);
  const verticalInset = radius + outline / 2;
  const horizontalInset = verticalInset + Math.min(3.4, pitch * .105, width / (20 * chunkCount));
  const span = width - 2 * horizontalInset;
  const pointCount = Math.max(2 * chunkCount, Math.floor(span / pitch) + 1);
  const spacing = Math.min(pitch, span / (pointCount - 1));
  const startX = (width - (pointCount - 1) * spacing) / 2;
  const actionsPerChunk = values.length / chunkCount;
  const segments = Array.from({ length: chunkCount }, (_, index) => {
    const startIndex = Math.round(pointCount * index / chunkCount);
    const endIndex = Math.round(pointCount * (index + 1) / chunkCount);
    const actions = values.slice(index * actionsPerChunk, (index + 1) * actionsPerChunk);
    const points = Array.from({ length: endIndex - startIndex }, (_, i) => {
      const position = i * (actions.length - 1) / (endIndex - startIndex - 1);
      const lower = Math.floor(position);
      const value = actions[lower] + (actions[Math.ceil(position)] - actions[lower]) * (position - lower);
      return [startX + (startIndex + i) * spacing, height / 2 + (height - 2 * verticalInset) * (value - .5) * 1.5];
    });
    return { points, color: chunkColors[index] };
  });

  if (chunkCount > 1) {
    const track = canvas.parentElement;
    const columns = segments.map(({ points }) => (points.length - 1) * spacing + 2 * horizontalInset);
    track.style.setProperty("--chunk-columns", columns.map(size => `${size}px`).join(" "));
    track.style.setProperty("--chunk-gap", `${spacing - 2 * horizontalInset}px`);
    if (key === "edit-1") {
      const refined = track.closest('[data-method-node="refined"]');
      const chunkSpan = (pointCount - 1) * spacing + 2 * horizontalInset;
      refined.style.setProperty("--refined-track-width", `${chunkSpan}px`);
    }
  }

  const bridges = segments.slice(1).map((segment, index) => {
    const [fromX, fromY] = segments[index].points.at(-1);
    const [toX, toY] = segment.points[0];
    const middle = (fromX + toX) / 2;
    const path = new Path2D();
    path.moveTo(fromX, fromY);
    path.bezierCurveTo(middle, fromY, middle, toY, toX, toY);
    return path;
  });
  return { ctx, width, height, segments, bridges, radius, outline };
}

function drawActions({ ctx, width, height, segments, bridges, radius, outline }, time) {
  ctx.clearRect(0, 0, width, height);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#9eb6cb";
  ctx.lineWidth = Math.min(1.7, outline * .9);
  ctx.setLineDash([.8, Math.max(3.1, radius * 1.2)]);
  ctx.lineDashOffset = -time * 13;
  for (const bridge of bridges) ctx.stroke(bridge);
  ctx.setLineDash([]);

  for (const { points, color } of segments) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.min(2.55, radius * .88);
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();

    ctx.fillStyle = "#0d1a29";
    ctx.lineWidth = outline;
    for (const point of points) {
      ctx.beginPath();
      ctx.arc(...point, radius, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function between(a, b, c, d, t) {
  const s = 1 - t;
  return [
    s ** 3 * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * c[0] + t ** 3 * d[0],
    s ** 3 * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * c[1] + t ** 3 * d[1],
  ];
}

function interpolate(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function distance(a, b) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function sweep(fromX, fromY, toX, toY) {
  const middle = (fromX + toX) / 2;
  const controls = [[fromX, fromY], [middle, fromY], [middle, toY], [toX, toY]];
  return Array.from({ length: 13 }, (_, i) => between(...controls, i / 12));
}

function roundCorners(points) {
  const rounded = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = points.slice(i - 1, i + 2);
    const incoming = distance(before, corner);
    const outgoing = distance(corner, after);
    const radius = Math.min(7, incoming / 2, outgoing / 2);
    if (!radius) continue;
    const start = interpolate(corner, before, radius / incoming);
    const end = interpolate(corner, after, radius / outgoing);
    rounded.push(start);
    for (let sample = 1; sample <= 5; sample++) {
      const t = sample / 5;
      rounded.push(interpolate(interpolate(start, corner, t), interpolate(corner, end, t), t));
    }
  }
  rounded.push(points.at(-1));
  return rounded;
}

function makeEdge(stage, points, hasArrow = true) {
  const path = new Path2D();
  path.moveTo(...points[0]);
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    path.lineTo(...points[i]);
    lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
  }
  return { stage, points, lengths, path, hasArrow };
}

function travel(edge, progress) {
  const reach = progress * edge.lengths.at(-1);
  const i = edge.lengths.findIndex((length, index) => index > 0 && length >= reach);
  const start = edge.lengths[i - 1];
  const span = edge.lengths[i] - start;
  return interpolate(edge.points[i - 1], edge.points[i], span ? (reach - start) / span : 0);
}

function arrow(ctx, edge, color) {
  const tip = edge.points.at(-1);
  const previous = edge.points.at(-2);
  const theta = Math.atan2(tip[1] - previous[1], tip[0] - previous[0]);
  const size = Math.min(6.3, edge.lengths.at(-1) * .82);
  ctx.beginPath();
  ctx.moveTo(...tip);
  for (const angle of [theta - .52, theta + .52]) {
    ctx.lineTo(tip[0] - size * Math.cos(angle), tip[1] - size * Math.sin(angle));
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function initializeMethodFigure() {
  const figure = document.getElementById("method-figure");
  const map = document.getElementById("method-map");
  const canvas = document.getElementById("method-connections");
  const video = document.getElementById("method-video");
  const nodes = [...map.querySelectorAll("[data-method-node]")];
  const actionCanvases = [...map.querySelectorAll("[data-action-trace]")];
  const ctx = canvas.getContext("2d");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const videoStart = 2.4;
  const videoEnd = 10.55;
  let inView = false;
  let time = 0;
  let previousTime = 0;
  let frame = 0;
  let width = 0;
  let height = 0;
  let edges = [];
  let editedTraces = [];
  let stage = -1;

  function layout() {
    const bounds = map.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    editedTraces = [];
    if (!width || !height) {
      edges = [];
      return;
    }
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pitch = Math.min(34, Math.max(16.6, width * .025));
    const trackHeight = Math.min(...actionCanvases.map(graphic => graphic.clientHeight).filter(Boolean));
    const radius = Math.min(6.1, trackHeight * .305, pitch * .245);
    for (const graphic of actionCanvases) {
      const trace = measureActions(graphic, dpr, pitch, radius);
      if (!trace) continue;
      if (trace.bridges.length) editedTraces.push(trace);
      else drawActions(trace, 0);
    }
    function boundsOf(element) {
      const rect = element.getBoundingClientRect();
      const left = rect.left - bounds.left;
      const top = rect.top - bounds.top;
      return { left, top, right: left + rect.width, bottom: top + rect.height, x: left + rect.width / 2, y: top + rect.height / 2 };
    }

    const [task, policy, rollouts, , rubric] = nodes.map(boundsOf);
    const [initial, refined, rewards] = nodes.slice(2).map(node => [...node.querySelectorAll(".method-rows > div")].map(boundsOf));
    const wrapped = rollouts.top >= policy.bottom;
    edges = [makeEdge(0, sweep(task.right, task.y, policy.left, policy.y))];

    if (wrapped) {
      const ingress = rollouts.left - 6;
      const splitY = (policy.bottom + rollouts.top) / 2;
      const portX = policy.left + 10;
      const bus = [[portX, policy.bottom], [portX, splitY], [ingress, splitY], [ingress, initial.at(-1).y]];
      edges.push(makeEdge(0, roundCorners(bus), false));
      for (const row of initial) edges.push(makeEdge(0, [[ingress, row.y], [row.left, row.y]]));
    } else {
      for (const row of initial) {
        const portY = policy.y + .62 * (row.y - policy.y);
        edges.push(makeEdge(0, sweep(policy.right, portY, row.left, row.y)));
      }
    }

    for (const [i, row] of initial.entries()) {
      const edit = refined[i];
      const reward = rewards[i];
      edges.push(makeEdge(1, sweep(row.right, row.y, edit.left, edit.y)));
      edges.push(makeEdge(2, sweep(edit.right, edit.y, reward.left, reward.y)));
    }

    const returnRail = rubric.right + 6;
    for (const row of rewards) edges.push(makeEdge(3, [[row.right, row.y], [returnRail, row.y]], false));
    const loopStart = [returnRail, rewards.at(-1).y];
    const loopY = Number.parseFloat(getComputedStyle(map).getPropertyValue("--feedback-line-y"));
    const portX = wrapped ? policy.left + 12 : policy.x;
    const labelOffset = (returnRail + portX) / 2 - width / 2;
    map.style.setProperty("--feedback-label-offset", `${labelOffset}px`);
    const feedback = [loopStart, [returnRail, loopY], [portX, loopY], [portX, policy.top]];
    edges.push(makeEdge(3, roundCorners(feedback)));
    paint();
  }

  function setStage(value) {
    if (value === stage) return;
    stage = value;
    map.dataset.step = String(stage);
    for (const node of nodes) {
      node.toggleAttribute("data-active", flowByStage[stage].includes(node.dataset.methodNode));
    }
  }

  function paint() {
    if (!edges.length) return;
    for (const trace of editedTraces) drawActions(trace, time);
    const cycle = stageTimes.reduce((sum, value) => sum + value, 0);
    let progress = time % cycle;
    const searchStage = stageTimes.findIndex(duration => {
      if (progress < duration) return true;
      progress -= duration;
      return false;
    });
    setStage(Math.max(0, searchStage));
    ctx.clearRect(0, 0, width, height);

    ctx.lineJoin = "round";
    for (const edge of edges) {
      const selected = edge.stage === stage;
      const color = selected ? (stage === 1 ? "#efbd8b" : "#8fdef5") : "#6d91ac";
      ctx.strokeStyle = "#455f77";
      ctx.lineWidth = 1.25;
      ctx.stroke(edge.path);
      if (selected) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.55;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -time * 27;
        ctx.stroke(edge.path);
        ctx.setLineDash([]);
        const particles = edge.lengths.at(-1) > 45 ? 2 : 1;
        for (let i = 0; i < particles; i++) {
          const [x, y] = travel(edge, (progress * .75 + i * .46) % 1);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, 1.65, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
      if (edge.hasArrow) arrow(ctx, edge, color);
    }
  }

  function animate(stamp) {
    if (previousTime) time += Math.min(.05, (stamp - previousTime) / 1000);
    previousTime = stamp;
    paint();
    frame = requestAnimationFrame(animate);
  }

  function managePlayback() {
    if (inView && !motion.matches) {
      if (!frame) frame = requestAnimationFrame(animate);
      if (!video.getAttribute("src")) video.src = "./assets/clips/faucet.mp4?v=3";
      video.play().catch(() => {});
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
      video.pause();
    }
  }

  video.addEventListener("loadedmetadata", () => {
    video.currentTime = videoStart;
  });
  video.addEventListener("timeupdate", () => {
    if (video.currentTime >= videoEnd) video.currentTime = videoStart;
  });
  motion.addEventListener("change", managePlayback);
  const resizeObserver = new ResizeObserver(layout);
  resizeObserver.observe(map);
  for (const graphic of actionCanvases) resizeObserver.observe(graphic);
  new IntersectionObserver(entries => {
    inView = entries.at(-1).isIntersecting;
    managePlayback();
  }, { threshold: 0.05 }).observe(figure);
  layout();
  managePlayback();
}
