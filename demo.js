import { continuation, editingFrame, originalFrames, positionAt } from "./motion.js";
import { createViewport } from "./scene.js";

const phases = ["original", "edit", "resume"];
const trailSamples = 81;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const narrowScreen = window.matchMedia("(max-width: 780px)");

export function initializeDemo() {
  const byId = (id) => document.getElementById(id);
  const rail = byId("demo-rail");
  const track = byId("demo-track");
  const cards = Array.from(track.querySelectorAll("[data-stage]"));
  const controls = phases.map((phase) => byId(phase + "-controls"));
  const views = Object.fromEntries(phases.map((phase) => [phase, createViewport(byId(phase + "-view"), phase)]));
  const replay = byId("replay-original");
  const replayMobile = byId("replay-original-mobile");
  const forward = byId("begin-edit");
  const resume = byId("resume-policy");
  const retry = byId("retry-edit");
  const offset = byId("gripper-offset");
  const reading = byId("gripper-reading");
  const outcome = byId("outcome");
  const formatOffset = new Intl.NumberFormat("en", { signDisplay: "exceptZero" });
  const frameRequests = new Map();
  let phase = "original";
  let originalStarted = false;

  function showStatus(name, label, state) {
    const element = byId(name + "-status");
    element.textContent = label;
    element.dataset.state = state;
  }

  function showPhase(next, keyboardFocus) {
    phase = next;
    track.dataset.phase = phase;
    const activeIndex = phases.indexOf(phase);
    cards.forEach((card, index) => {
      const active = index === activeIndex;
      card.toggleAttribute("data-active", active);
      controls[index].inert = !active && card.dataset.stage !== "original";
    });
    forward.hidden = phase !== "original";
    replayMobile.hidden = phase === "original";
    keyboardFocus?.focus({ preventScroll: true });
    if (narrowScreen.matches) {
      const selected = cards[activeIndex];
      const x = selected.getBoundingClientRect().left - rail.getBoundingClientRect().left + rail.scrollLeft;
      rail.scrollTo({
        left: x - (rail.clientWidth - selected.offsetWidth) / 2,
        behavior: reducedMotion.matches ? "auto" : "smooth",
      });
    }
  }

  function play(name, frames, duration, done) {
    cancelAnimationFrame(frameRequests.get(name) ?? 0);
    const view = views[name];
    const progress = byId(name + "-progress");
    view.route(Array.from({ length: trailSamples }, (_, index) => {
      return positionAt(frames, index / (trailSamples - 1)).gripper;
    }));
    view.draw(frames[0], 0);
    progress.style.width = "0%";

    const start = performance.now();
    function draw(now) {
      const time = reducedMotion.matches ? 1 : Math.min(1, (now - start) / duration);
      view.draw(positionAt(frames, time), time);
      progress.style.width = time * 100 + "%";
      if (time < 1) frameRequests.set(name, requestAnimationFrame(draw));
      else {
        frameRequests.delete(name);
        done();
      }
    }
    frameRequests.set(name, requestAnimationFrame(draw));
  }

  function playOriginal() {
    if (replay.disabled) return;
    if (phase !== "original") showPhase("original", byId("original-title"));
    originalStarted = true;
    replay.textContent = "Replay";
    replay.disabled = true;
    forward.disabled = true;
    showStatus("original", "Playing", "current");
    play("original", originalFrames, 4500, () => {
      showStatus("original", "Failed", "failed");
      replay.disabled = false;
      forward.disabled = false;
    });
  }

  function updateEdit() {
    const millimeters = Number(offset.value);
    views.edit.draw(editingFrame(millimeters));
    reading.textContent = formatOffset.format(millimeters) + " mm";
  }

  function enterEditor() {
    showStatus("edit", "Active", "current");
    updateEdit();
    showPhase("edit", offset);
  }

  replay.addEventListener("click", playOriginal);
  replayMobile.addEventListener("click", playOriginal);
  forward.addEventListener("click", enterEditor);
  offset.addEventListener("input", updateEdit);

  resume.addEventListener("click", () => {
    if (phase !== "edit") return;
    const attempt = continuation(Number(offset.value));
    outcome.textContent = "";
    outcome.removeAttribute("data-result");
    retry.disabled = true;
    showStatus("edit", "Applied", "idle");
    showStatus("resume", "Running", "current");
    showPhase("resume", byId("resume-title"));
    play("resume", attempt.frames, attempt.duration, () => {
      const state = attempt.success ? "success" : "failed";
      showStatus("resume", attempt.success ? "Success" : "Failed", state);
      outcome.textContent = attempt.success ? "Bowl placed in the drawer." : "Empty grasp.";
      outcome.dataset.result = state;
      retry.textContent = attempt.success ? "Try another edit" : "Retry edit";
      retry.disabled = false;
    });
  });

  retry.addEventListener("click", enterEditor);
  views.original.draw(originalFrames[0]);
  views.resume.draw(editingFrame(0));
  updateEdit();
  replay.disabled = false;
  replay.textContent = "Play rollout";

  function playWhenVisible() {
    if (originalStarted) {
      observeRollout.disconnect();
      return;
    }
    const { top, bottom, height } = rail.getBoundingClientRect();
    const visibleHeight = Math.min(bottom, innerHeight) - Math.max(top, 0);
    if (height > 0 && visibleHeight >= height * .34) {
      observeRollout.disconnect();
      playOriginal();
    }
  }

  const observeRollout = new IntersectionObserver(playWhenVisible, { threshold: [0, .34] });
  observeRollout.observe(rail);
  playWhenVisible();
}
