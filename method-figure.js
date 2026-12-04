const flowByStage = [
  ["task", "policy", "rollout"],
  ["rollout", "refined"],
  ["refined", "rubric"],
  ["rubric", "policy"],
];
const stageTimes = [3.0, 3.35, 2.8, 3.1];

function between(a, b, c, d, t) {
  const s = 1 - t;
  return [
    s ** 3 * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * c[0] + t ** 3 * d[0],
    s ** 3 * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * c[1] + t ** 3 * d[1],
  ];
}

function curve(ctx, anchors, color, width) {
  const [a, b, c, d] = anchors;
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.bezierCurveTo(...b, ...c, ...d);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function arrow(ctx, anchors, color) {
  const [a, b] = [between(...anchors, .91), anchors[3]];
  const theta = Math.atan2(b[1] - a[1], b[0] - a[0]);
  ctx.beginPath();
  ctx.moveTo(...b);
  for (const angle of [theta - .53, theta + .53]) {
    ctx.lineTo(b[0] - 7 * Math.cos(angle), b[1] - 7 * Math.sin(angle));
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function connect(from, to) {
  const down = from.bottom <= to.top;
  if (down || to.bottom <= from.top) {
    const left = Math.max(from.left, to.left);
    const right = Math.min(from.right, to.right);
    const sharedX = (left + right) / 2;
    const startX = left < right ? sharedX : from.x;
    const endX = left < right ? sharedX : to.left + (to.right - to.left) * (from.x < to.x ? .22 : .78);
    const startY = down ? from.bottom : from.top;
    const endY = down ? to.top : to.bottom;
    const bend = (endY - startY) * .61;
    return [[startX, startY], [startX, startY + bend], [endX, endY - bend], [endX, endY]];
  }
  const rightward = from.x < to.x;
  const start = rightward ? from.right : from.left;
  const end = rightward ? to.left : to.right;
  const bend = (end - start) * .46;
  const y = (Math.max(from.top, to.top) + Math.min(from.bottom, to.bottom)) / 2;
  return [[start, y], [start + bend, y - 9], [end - bend, y + 9], [end, y]];
}

export function initializeMethodFigure() {
  const figure = document.getElementById("method-figure");
  const map = document.getElementById("method-map");
  const canvas = document.getElementById("method-connections");
  const video = document.getElementById("method-video");
  const toggle = document.getElementById("method-toggle");
  const nodes = [...map.querySelectorAll("[data-method-node]")];
  const ctx = canvas.getContext("2d");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const videoStart = 2.4;
  const videoEnd = 10.55;
  let paused = motion.matches;
  let inView = false;
  let time = 0;
  let previousTime = 0;
  let frame = 0;
  let width = 0;
  let height = 0;
  let edges = [];
  let stage = -1;

  function layout() {
    const bounds = map.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const boxes = nodes.map(node => {
      const rect = node.getBoundingClientRect();
      const left = rect.left - bounds.left;
      const top = rect.top - bounds.top;
      return { left, top, right: left + rect.width, bottom: top + rect.height, x: left + rect.width / 2, y: top + rect.height / 2 };
    });
    edges = boxes.slice(0, -1).map((box, i) => connect(box, boxes[i + 1]));
    const reward = boxes[4];
    const policy = boxes[1];
    const feedback = reward.top >= policy.bottom
      ? connect(reward, policy)
      : [[reward.x, reward.top], [reward.x, 5], [policy.x, 5], [policy.x, policy.top]];
    edges.push(feedback);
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
    const cycle = stageTimes.reduce((sum, value) => sum + value, 0);
    let progress = time % cycle;
    const searchStage = stageTimes.findIndex(duration => {
      if (progress < duration) return true;
      progress -= duration;
      return false;
    });
    setStage(Math.max(0, searchStage));
    ctx.clearRect(0, 0, width, height);

    for (const [i, anchors] of edges.entries()) {
      const selected = Math.max(0, i - 1) === stage;
      const color = selected ? (stage === 1 ? "#efbd8b" : "#8fdef5") : "#58708a";
      ctx.setLineDash([]);
      curve(ctx, anchors, "#385168", 1.25);
      if (selected) {
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -time * 27;
        curve(ctx, anchors, color, 1.7);
        ctx.setLineDash([]);
        for (let particle = 0; particle < (i === 4 ? 4 : 2); particle++) {
          const t = (progress * .72 + particle * .24) % 1;
          const [px, py] = between(...anchors, t);
          ctx.fillStyle = color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = color;
          ctx.beginPath();
          ctx.arc(px, py, 2.15, 0, 2 * Math.PI);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
      arrow(ctx, anchors, color);
    }
  }

  function animate(stamp) {
    if (previousTime) time += Math.min(.05, (stamp - previousTime) / 1000);
    previousTime = stamp;
    paint();
    frame = requestAnimationFrame(animate);
  }

  function managePlayback() {
    toggle.textContent = paused ? "Play animation" : "Pause animation";
    if (inView && !paused) {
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
  toggle.addEventListener("click", () => {
    paused = !paused;
    managePlayback();
  });
  motion.addEventListener("change", () => {
    paused = motion.matches;
    managePlayback();
  });
  new ResizeObserver(layout).observe(map);
  new IntersectionObserver(entries => {
    inView = entries.at(-1).isIntersecting;
    managePlayback();
  }, { threshold: 0.05 }).observe(figure);
  layout();
  managePlayback();
}
