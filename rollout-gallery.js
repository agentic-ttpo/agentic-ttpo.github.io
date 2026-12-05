const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const interpolate = (a, b, share) => a + (b - a) * share;
const colors = ["#d1dceb", "#8fe6fd"];
let dataRequest;

function signals() {
  dataRequest ??= fetch("./assets/rollout-curves.json?v=5").then(response => {
    if (!response.ok) throw new Error("Could not load recorded trajectories");
    return response.json();
  }).catch(error => {
    dataRequest = null;
    throw error;
  });
  return dataRequest;
}

function stepsAtFrame(record, frame) {
  return record.branchMovie?.[frame] ?? record.traces.map(trace => (
    Math.min(record.movie[frame], (trace.length - 1) * record.spacing)
  ));
}

function showTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const whole = Math.max(0, Math.floor(seconds));
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

function plotRollout(canvas, record, readSteps) {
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

  function draw(steps) {
    if (!geometry) return;
    const { x0, x1, y0, y1, px, py } = geometry;
    const [low, high] = record.bounds;
    const [editStart, editEnd] = record.edit;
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

    if (!steps) return;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let i = 0; i < paths.length; i++) {
      const head = steps[i];
      const y = dotValue(record.traces[i], head);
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
  }

  const observer = new ResizeObserver(() => {
    resize();
    draw(readSteps());
  });
  observer.observe(canvas);
  resize();
  draw(readSteps());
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
  const openCards = new WeakMap();

  function close(session) {
    if (openCards.get(session.preview) !== session) return;
    openCards.delete(session.preview);
    session.details.removeAttribute("data-open");
    session.closeButton.hidden = true;
    session.titleButton.setAttribute("aria-expanded", "false");
    session.preview.setAttribute("aria-expanded", "false");
    session.preview.hidden = false;
    session.titleButton.focus({ preventScroll: true });
    session.details.inert = true;
    session.stop();
    revealPanel(session.heading, session.preview);
    window.setTimeout(session.dispose, reducedMotion.matches ? 0 : 540);
  }

  function open(card, preview, titleButton) {
    const details = card.querySelector(".rollout-details");
    const heading = card.querySelector("h4");
    const clip = card.dataset.clip;
    const title = heading.textContent;
    const inner = details.querySelector(".rollout-details-inner");
    const content = template.content.cloneNode(true);
    const player = content.querySelector(".rollout-player");
    const closeButton = content.querySelector(".rollout-close");
    const video = player.querySelector(".rollout-video");
    const poster = card.querySelector(".rollout-poster");
    const play = player.querySelector(".rollout-toggle");
    const seek = player.querySelector(".rollout-seek input");
    const clock = player.querySelector(".rollout-clock");
    const phase = player.querySelector(".rollout-phase");
    const metric = player.querySelector(".rollout-metric");
    const axis = player.querySelector(".rollout-axis");
    const useVideoFrames = typeof video.requestVideoFrameCallback === "function"
      && typeof video.cancelVideoFrameCallback === "function";

    let data;
    let graph;
    let frameRequest = null;
    let closed = false;
    let clockLabel = "";
    let presentedTime = null;
    let displayedSteps;
    let displayedFrame = -1;
    const session = {
      preview,
      titleButton,
      details,
      heading,
      closeButton,
      stop() {
        closed = true;
        video.pause();
        stopFrames();
      },
      dispose() {
        graph?.dispose();
        video.removeAttribute("src");
        video.load();
        player.remove();
        closeButton.remove();
      },
    };
    openCards.set(preview, session);

    function syncClock() {
      if (closed) return;
      const length = Number.isFinite(video.duration) ? video.duration : 0;
      const time = video.ended ? length : presentedTime ?? 0;
      const text = showTime(time) + " / " + showTime(length);
      if (text !== clockLabel) {
        clock.textContent = text;
        seek.setAttribute("aria-valuetext", text);
        clockLabel = text;
      }
      if (length && !video.seeking) seek.value = Math.round(time / length * 1000);
    }

    function syncGraph() {
      if (!graph || presentedTime === null) return;
      // The packaged clips have a fixed frame rate and an entry for every frame.
      const sample = presentedTime * data.fps;
      const frame = clamp(useVideoFrames ? Math.round(sample) : Math.floor(sample + 1e-6), 0, data.movie.length - 1);
      if (frame === displayedFrame) return;
      displayedFrame = frame;
      displayedSteps = stepsAtFrame(data, frame);
      graph.draw(displayedSteps);
      const refinedStep = displayedSteps[1];
      const stage = frame / data.fps >= data.successAt ? "success"
        : refinedStep < data.edit[0] ? "prefix" : refinedStep < data.edit[1] ? "edit" : "resume";
      if (phase.dataset.stage !== stage) {
        phase.dataset.stage = stage;
        phase.textContent = { prefix: "Prefix", edit: "Agent edit", resume: "Policy resume", success: "Success" }[stage];
      }
    }

    function present(time) {
      if (closed) return;
      presentedTime = time;
      syncClock();
      syncGraph();
    }

    function onVideoFrame(_now, { mediaTime }) {
      if (closed) return;
      present(mediaTime);
      frameRequest = video.requestVideoFrameCallback(onVideoFrame);
    }

    function stopFrames() {
      if (frameRequest === null) return;
      if (useVideoFrames) video.cancelVideoFrameCallback(frameRequest);
      else cancelAnimationFrame(frameRequest);
      frameRequest = null;
    }

    function syncFallbackFrame() {
      if (!video.seeking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) present(video.currentTime);
    }

    function tickFallback() {
      frameRequest = null;
      if (closed || video.paused || video.ended || video.seeking || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return;
      syncFallbackFrame();
      frameRequest = requestAnimationFrame(tickFallback);
    }

    function startPlayback() {
      video.play()?.catch(() => {
        if (!closed && video.paused) play.textContent = video.ended ? "Replay" : "Play";
      });
    }

    function toggle() {
      if (play.disabled) return;
      if (video.paused) {
        if (video.ended) video.currentTime = 0;
        startPlayback();
      } else {
        video.pause();
      }
    }

    video.setAttribute("aria-label", title + " comparison footage");
    video.muted = true;
    video.poster = poster.currentSrc || poster.src;
    seek.disabled = true;
    play.addEventListener("click", toggle);
    video.addEventListener("click", toggle);
    video.addEventListener("play", () => {
      play.textContent = "Pause";
    });
    for (const event of ["pause", "seeked", "ended"]) {
      video.addEventListener(event, () => {
        if (!closed && video.paused) play.textContent = video.ended ? "Replay" : "Play";
      });
    }
    video.addEventListener("loadedmetadata", () => {
      seek.disabled = false;
      syncClock();
    });
    video.addEventListener("ended", syncClock);
    if (useVideoFrames) {
      frameRequest = video.requestVideoFrameCallback(onVideoFrame);
    } else {
      for (const event of ["loadeddata", "seeked", "ended"]) video.addEventListener(event, syncFallbackFrame);
      for (const event of ["pause", "waiting", "seeking", "ended"]) video.addEventListener(event, stopFrames);
      video.addEventListener("playing", () => {
        stopFrames();
        tickFallback();
      });
    }
    video.addEventListener("error", () => {
      if (closed) return;
      stopFrames();
      phase.textContent = "Video unavailable";
      play.disabled = true;
      seek.disabled = true;
    });
    seek.addEventListener("input", () => {
      if (!Number.isFinite(video.duration)) return;
      video.currentTime = video.duration * Number(seek.value) / 1000;
    });
    closeButton.setAttribute("aria-controls", details.id);
    closeButton.addEventListener("click", () => close(session));

    inner.replaceChildren(player);
    details.before(closeButton);
    details.inert = false;
    titleButton.setAttribute("aria-expanded", "true");
    preview.setAttribute("aria-expanded", "true");
    preview.hidden = true;
    closeButton.hidden = false;
    details.setAttribute("data-open", "");
    video.src = "./assets/clips/" + clip + ".mp4?v=4";
    // Start playback within the tap before loading trajectories.
    startPlayback();
    requestAnimationFrame(() => {
      if (!closed) revealPanel(heading, player);
    });
    signals().then(records => {
      if (closed) return;
      data = records[clip];
      if (!data) throw new Error("No recorded trajectory for " + clip);
      metric.textContent = data.metric;
      axis.textContent = data.axis;
      graph = plotRollout(player.querySelector("canvas"), data, () => displayedSteps);
      syncGraph();
    }).catch(() => { if (!closed) metric.textContent = "Trajectory unavailable"; });
  }

  for (const card of document.querySelectorAll(".rollout-card")) {
    const preview = card.querySelector(".rollout-preview");
    const titleButton = card.querySelector(".rollout-title");
    const toggle = () => {
      const session = openCards.get(preview);
      if (session) close(session);
      else open(card, preview, titleButton);
    };
    titleButton.addEventListener("click", toggle);
    preview.addEventListener("click", () => {
      toggle();
      titleButton.focus({ preventScroll: true });
    });
    card.addEventListener("keydown", event => {
      const session = openCards.get(preview);
      if (event.key === "Escape" && session) {
        event.preventDefault();
        close(session);
      }
    });
  }
}
