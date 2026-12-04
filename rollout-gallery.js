const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const interpolate = (a, b, share) => a + (b - a) * share;
const colors = ["#d1dceb", "#8fe6fd"];
const faint = ["#9aaec183", "#6cc6ec70"];
let dataRequest;

function signals() {
  dataRequest ??= fetch("./assets/rollout-curves.json?v=3").then(response => {
    if (!response.ok) throw new Error("Could not load recorded trajectories");
    return response.json();
  }).catch(error => {
    dataRequest = null;
    throw error;
  });
  return dataRequest;
}

function currentPosition(records, framesPerSecond, time) {
  const frame = clamp(time * framesPerSecond, 0, records.length - 1);
  const index = Math.floor(frame);
  const a = records[index];
  const b = records[index + 1] ?? a;
  if (Array.isArray(a)) return a.map((value, branch) => interpolate(value, b[branch], frame - index));
  return interpolate(a, b, frame - index);
}

function showTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const whole = Math.max(0, Math.floor(seconds));
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

function plotRollout(canvas, record, readTime) {
  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let geometry;
  let paths = [];

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w < 1 || h < 1 || (w === width && h === height)) return;
    width = w;
    height = h;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const x0 = width < 480 ? 36 : 51;
    const x1 = width - 14;
    const y0 = 23;
    const y1 = height - 19;
    const px = (step) => x0 + (x1 - x0) * step / record.end;
    const py = (normalized) => y1 - (y1 - y0) * normalized;
    geometry = { x0, x1, y0, y1, px, py };
    paths = record.traces.map((trace) => {
      const path = new Path2D();
      let started = false;
      function add(value, index) {
        if (value === null) {
          started = false;
          return;
        }
        const args = [px(index * record.spacing), py(value)];
        if (started) path.lineTo(...args);
        else {
          path.moveTo(...args);
          started = true;
        }
      }
      trace.forEach(add);
      return path;
    });
  }

  function dotValue(trace, head) {
    const i = Math.floor(head / record.spacing + 1e-7);
    if (i < 0 || i >= trace.length || trace[i] === null) return null;
    if (trace[i + 1] === null || trace[i + 1] === undefined) return trace[i];
    return interpolate(trace[i], trace[i + 1], clamp(head / record.spacing - i, 0, 1));
  }

  function draw(time) {
    if (!geometry) return;
    const { x0, x1, y0, y1, px, py } = geometry;
    const [low, high] = record.bounds;
    const [editStart, editEnd] = record.edit;
    const step = currentPosition(record.movie, record.fps, time);
    const heads = record.branchMovie
      ? currentPosition(record.branchMovie, record.fps, time)
      : record.traces.map(trace => Math.min(step, (trace.length - 1) * record.spacing));

    ctx.clearRect(0, 0, width, height);
    ctx.font = "500 10px IBM Plex Mono, monospace";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e8a46126";
    ctx.fillRect(px(editStart), y0, px(editEnd) - px(editStart), y1 - y0);
    ctx.fillStyle = "#e9b78e";
    ctx.textAlign = "left";
    const textX = clamp(px(editStart) + 3, x0, x1 - ctx.measureText("Agent edit").width);
    ctx.fillText("Agent edit", textX, 11);

    ctx.lineWidth = 1;
    ctx.strokeStyle = "#23364b";
    ctx.fillStyle = "#a6b9cd";
    ctx.textAlign = "right";
    for (const value of record.ticks) {
      const y = py((value - low) / (high - low));
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
      ctx.fillText(String(value), x0 - 6, y);
    }
    ctx.strokeStyle = "#40556d";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0, y1);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.textAlign = "center";
    const tickGap = 12;
    const endLabel = String(record.end);
    const endLabelLeft = x1 - ctx.measureText(endLabel).width / 2;
    let lastRight = -Infinity;
    for (const value of record.xTicks) {
      const x = px(value);
      const text = String(value);
      const halfWidth = ctx.measureText(text).width / 2;
      if (value !== record.end && (x + halfWidth + tickGap > endLabelLeft || x - halfWidth < lastRight + tickGap)) continue;
      lastRight = x + halfWidth;
      ctx.fillText(text, x, y1 + 11);
    }

    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let i = 0; i < paths.length; i++) {
      const head = heads[i];
      const y = dotValue(record.traces[i], head);
      ctx.strokeStyle = faint[i];
      ctx.lineWidth = 1.3;
      ctx.stroke(paths[i]);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 - 2, y0 - 4, Math.max(0, px(head) - x0 + 2), y1 - y0 + 8);
      ctx.clip();
      ctx.lineWidth = 2.05;
      ctx.strokeStyle = colors[i];
      ctx.stroke(paths[i]);
      ctx.restore();
      if (y !== null) {
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.arc(px(head), py(y), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const cursor = px(step);
    ctx.strokeStyle = "#a3d9fc75";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(cursor, y0);
    ctx.lineTo(cursor, y1);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const observer = new ResizeObserver(() => {
    resize();
    draw(readTime());
  });
  observer.observe(canvas);
  resize();
  canvas.setAttribute("aria-label", record.metric + " for the original and agent-refined rollouts. Horizontal axis: " + record.axis + ".");
  return { draw, dispose: () => observer.disconnect() };
}

function revealPanel(first, last = first) {
  // Leave room for the results group's entrance animation to settle.
  const header = document.querySelector(".masthead").offsetHeight + 36;
  const top = first.getBoundingClientRect().top - header;
  const overflow = last.getBoundingClientRect().bottom - window.innerHeight + 13;
  const distance = top < 0 ? top : clamp(overflow, 0, top);
  if (Math.abs(distance) < 6) return;
  window.scrollBy({ top: distance, behavior: reducedMotion.matches ? "auto" : "smooth" });
}

export function initializeRollouts() {
  const template = document.getElementById("rollout-player-template");
  let active;

  function close(session, returnToCard) {
    session.details.removeAttribute("data-open");
    session.closeButton.hidden = true;
    session.preview.setAttribute("aria-expanded", "false");
    session.preview.inert = false;
    if (returnToCard) session.preview.focus({ preventScroll: true });
    session.details.inert = true;
    session.stop();
    if (returnToCard) revealPanel(session.heading, session.preview);
    return new Promise(resolve => {
      window.setTimeout(() => {
        session.dispose();
        resolve();
      }, reducedMotion.matches ? 0 : 540);
    });
  }

  function open(card, keyboard) {
    const preview = card.querySelector(".rollout-preview");
    const details = card.querySelector(".rollout-details");
    const heading = card.querySelector("h4");
    const previousAbove = active && active.heading.getBoundingClientRect().top < heading.getBoundingClientRect().top - 3;
    const previousClosed = active && close(active, false);
    const clip = card.dataset.clip;
    const title = heading.textContent;
    const inner = details.querySelector(".rollout-details-inner");
    const content = template.content.cloneNode(true);
    const player = content.querySelector(".rollout-player");
    const closeButton = content.querySelector(".rollout-close");
    const video = player.querySelector(".rollout-video");
    const play = player.querySelector(".rollout-toggle");
    const seek = player.querySelector(".rollout-seek input");
    const clock = player.querySelector(".rollout-clock");
    const phase = player.querySelector(".rollout-phase");
    const metric = player.querySelector(".rollout-metric");
    const axis = player.querySelector(".rollout-axis");

    let data;
    let graph;
    let frame = 0;
    let closed = false;
    let clockLabel = "";
    let lastPaint = -1;
    const session = {
      preview,
      details,
      heading,
      closeButton,
      stop() {
        closed = true;
        video.pause();
        cancelAnimationFrame(frame);
      },
      dispose() {
        graph?.dispose();
        video.removeAttribute("src");
        video.load();
        player.remove();
        closeButton.remove();
      },
    };
    active = session;

    function sync(time = video.currentTime) {
      if (closed) return;
      const length = Number.isFinite(video.duration) ? video.duration : 0;
      const text = showTime(time) + " / " + showTime(length);
      if (text !== clockLabel) {
        clock.textContent = text;
        seek.setAttribute("aria-valuetext", text);
        clockLabel = text;
      }
      if (length) seek.value = Math.round(time / length * 1000);
      if (!data) return;
      graph.draw(time);
      const position = currentPosition(data.movie, data.fps, time);
      const stage = time >= data.successAt ? "success" : position < data.edit[0] ? "prefix" : position < data.edit[1] ? "edit" : "resume";
      if (phase.dataset.stage !== stage) {
        phase.dataset.stage = stage;
        phase.textContent = { prefix: "Prefix", edit: "Agent edit", resume: "Policy resume", success: "Success" }[stage];
      }
    }

    function tick() {
      if (video.currentTime !== lastPaint) {
        lastPaint = video.currentTime;
        sync(lastPaint);
      }
      if (!video.paused && !video.ended && !closed) frame = requestAnimationFrame(tick);
    }

    function toggle() {
      if (video.paused) {
        if (video.ended) video.currentTime = 0;
        video.play().catch(() => { play.textContent = "Play"; });
      } else {
        video.pause();
      }
    }

    video.setAttribute("aria-label", title + " comparison footage");
    video.muted = true;
    video.poster = preview.querySelector("img").src;
    video.src = "./assets/clips/" + clip + ".mp4?v=3";
    play.addEventListener("click", toggle);
    video.addEventListener("click", toggle);
    video.addEventListener("play", () => {
      play.textContent = "Pause";
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    });
    video.addEventListener("pause", () => {
      if (closed) return;
      play.textContent = video.ended ? "Replay" : "Play";
      cancelAnimationFrame(frame);
      sync();
    });
    for (const event of ["loadedmetadata", "seeked", "ended"]) {
      video.addEventListener(event, () => sync());
    }
    video.addEventListener("error", () => {
      if (closed) return;
      phase.textContent = "Video unavailable";
      play.disabled = true;
      seek.disabled = true;
    });
    seek.addEventListener("input", () => {
      if (!Number.isFinite(video.duration)) return;
      const requested = video.duration * Number(seek.value) / 1000;
      video.currentTime = requested;
      sync(requested);
    });
    closeButton.setAttribute("aria-controls", details.id);
    closeButton.addEventListener("click", () => {
      close(session, true);
      active = null;
    });
    player.addEventListener("keydown", event => {
      if (event.key === "Escape") closeButton.click();
    });

    inner.replaceChildren(player);
    details.before(closeButton);
    details.inert = false;
    preview.setAttribute("aria-expanded", "true");
    preview.inert = true;
    requestAnimationFrame(async () => {
      if (closed) return;
      closeButton.hidden = false;
      details.setAttribute("data-open", "");
      if (keyboard) play.focus({ preventScroll: true });
      if (previousAbove && !reducedMotion.matches) await previousClosed;
      if (!closed) revealPanel(heading, player);
    });
    video.play().catch(() => { if (!closed) play.textContent = "Play"; });
    signals().then(records => {
      if (closed) return;
      data = records[clip];
      if (!data) throw new Error("No recorded trajectory for " + clip);
      metric.textContent = data.metric;
      axis.textContent = data.axis;
      graph = plotRollout(player.querySelector("canvas"), data, () => video.currentTime);
      sync();
    }).catch(() => { if (!closed) metric.textContent = "Trajectory unavailable"; });
  }

  for (const card of document.querySelectorAll(".rollout-card")) {
    card.querySelector(".rollout-preview").addEventListener("click", event => open(card, event.detail === 0));
  }
}
