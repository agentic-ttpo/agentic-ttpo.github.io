const originalAction = Object.freeze({ offset: 0, pull: 43 });
const trainingScene = Object.freeze({ shift: 0, bias: 17, required: 36 });
const testScenes = Object.freeze([
  { shift: -32, bias: 16, required: 36 },
  { shift: 31, bias: 21, required: 36 },
  { shift: -12, bias: 5, required: 35 },
  { shift: 19, bias: 30, required: 45 },
]);

const tolerance = 7;
const colors = {
  ink: "#27372f",
  muted: "#52655b",
  original: "#69766f",
  edit: "#ad482b",
  resume: "#286c87",
  shell: "#45564b",
};

export function simulate(scene, action) {
  const miss = scene.bias + action.offset;
  const contact = Math.abs(miss) <= tolerance;
  const travel = contact ? action.pull : 0;
  return { miss, contact, travel, score: Number(travel >= scene.required) };
}

function countSuccesses(action) {
  return testScenes.reduce((sum, scene) => sum + simulate(scene, action).score, 0);
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function trace(context, points, color, width, dashes = []) {
  context.beginPath();
  context.setLineDash(dashes);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineJoin = "round";
  context.lineCap = "round";
  for (const [i, point] of points.entries()) {
    if (i === 0) context.moveTo(...point);
    else context.lineTo(...point);
  }
  context.stroke();
  context.setLineDash([]);
}

function roundedRect(context, x, y, width, height, radius, fill, stroke) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fillStyle = fill;
  context.fill();
  if (stroke) {
    context.lineWidth = 2;
    context.strokeStyle = stroke;
    context.stroke();
  }
}

function dot(context, x, y, radius, fill, stroke = null) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = 3;
    context.stroke();
  }
}

function label(context, content, x, y, size, color) {
  context.fillStyle = color;
  context.font = "650 " + size + 'px "Instrument Sans", system-ui, sans-serif';
  context.fillText(content, x, y);
}

const waypointX = 381;
const handleX = 500;
const sideScale = 2.4;
const travelScale = 2.5;
const baselineY = [82, 266];
const prefixKnee = [214, 228];
const editEntry = [290, 222];

function drawScene(canvas, scene, action, time, mode) {
  const c = canvas.getContext("2d");
  const result = simulate(scene, action);
  const middle = 197 + scene.shift;
  const contactY = middle + result.miss * sideScale;
  const beforeY = middle + scene.bias * sideScale;
  const approach = [handleX, contactY];
  const end = [handleX - action.pull * travelScale, contactY];
  const retreat = [end[0] - 76, end[1] - 55];
  const pullProgress = clamp((time - .59) / .24, 0, 1);
  const travel = result.travel * travelScale * pullProgress;
  const handlePosition = handleX - travel;

  c.fillStyle = "#edf1eb";
  c.fillRect(0, 0, 760, 406);
  c.fillStyle = "#ced9cf";
  for (let y = 32; y < 406; y += 28) {
    for (let x = 17; x < 760; x += 28) c.fillRect(x, y, 2, 2);
  }

  roundedRect(c, 533, middle - 81, 133, 162, 5, "#6f8273", colors.shell);
  roundedRect(c, 530 - travel, middle - 66, 121, 132, 3, "#e69a6e", "#a65334");
  roundedRect(c, 546 - travel, middle - 51, 86, 103, 3, "#f1bc94", "#c8744d");
  roundedRect(c, 551, middle - 88, 126, 176, 3, "#98aa96", colors.shell);
  roundedRect(c, 506 - travel, middle - 65, 27, 130, 2, "#a65334");
  roundedRect(c, handlePosition - 9, middle - 14, 24, 28, 4, "#914328", "#6f3f28");

  trace(c, [baselineY, prefixKnee, editEntry], colors.original, 3.7);
  if (mode === "edit") {
    trace(c, [editEntry, [waypointX, beforeY], [handleX, beforeY]], "#75827b", 3, [6, 6]);
    trace(c, [editEntry, [waypointX, contactY], approach], colors.edit, 4.6);
    trace(c, [approach, end], colors.edit, 3, [6, 6]);
    trace(c, [end, retreat], colors.resume, 3, [6, 6]);
    dot(c, waypointX, contactY, 10, colors.edit, "#fffaf0");
    label(c, "Handle", 433, middle - 30, 24, "#5e392a");
    label(c, "Start", 62, 308, 24, colors.muted);
  } else {
    const color = mode === "baseline" ? colors.original : colors.resume;
    trace(c, [editEntry, [waypointX, contactY], approach], color, 4);
    trace(c, [approach, end, retreat], color, 3, [6, 6]);
  }

  let tip;
  if (time < .29) {
    tip = interpolatePath([baselineY, prefixKnee, editEntry], time / .29);
  } else if (time < .59) {
    tip = interpolatePath([editEntry, [waypointX, contactY], approach], (time - .29) / .30);
  } else if (time < .83) {
    tip = interpolatePath([approach, end], pullProgress);
  } else {
    tip = interpolatePath([end, retreat], (time - .83) / .17);
  }
  dot(c, ...tip, mode === "edit" ? 8 : 10, colors.ink, "#f8f8ef");
  return result;
}

function interpolatePath(points, progress) {
  const scaled = clamp(progress, 0, 1) * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(scaled));
  const offset = scaled - index;
  return points[index].map((v, i) => v + offset * (points[index + 1][i] - v));
}

export function initializeDemo(document) {
  const byId = (id) => document.getElementById(id);
  const offsetControl = byId("offset");
  const pullControl = byId("pull");
  const feedback = byId("demo-feedback");
  const editor = byId("edit-view");
  const comparison = byId("compare-view");
  const canvas = byId("edit-canvas");
  const waypoint = byId("edit-waypoint");
  const test = byId("test-edit");
  const learn = byId("learn-edit");
  const runPolicies = byId("run-policies");
  const layout = byId("layout");
  let tested = false;
  let currentScore = 0;
  let learned = null;
  let busy = false;
  let animation = 0;
  let pointer = null;

  const current = () => ({ offset: Number(offsetControl.value), pull: Number(pullControl.value) });
  waypoint.style.left = waypointX / canvas.width * 100 + "%";

  function announce(title, detail, state = "") {
    feedback.dataset.status = state;
    feedback.querySelector("strong").textContent = title;
    feedback.querySelector("p").textContent = detail;
  }

  function stopAnimation() {
    animation++;
    busy = false;
    runPolicies.disabled = false;
    test.disabled = false;
    offsetControl.disabled = false;
    pullControl.disabled = false;
    layout.disabled = false;
  }

  function changeProposal() {
    stopAnimation();
    tested = false;
    currentScore = 0;
    learn.disabled = true;
    const action = current();
    byId("offset-value").textContent = action.offset + " mm";
    byId("pull-value").textContent = action.pull + " mm";
    const waypointY = 197 + (trainingScene.bias + action.offset) * sideScale;
    waypoint.style.top = waypointY / canvas.height * 100 + "%";
    drawScene(canvas, trainingScene, action, 0, "edit");
    announce("Rubric pending", "Test a candidate to see whether it reaches the handle and opens the drawer.");
  }

  function animate(duration, frame, finish) {
    const ticket = ++animation;
    const first = performance.now();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      frame(1);
      finish();
      return;
    }
    function tick(timestamp) {
      if (ticket !== animation) return;
      const time = clamp((timestamp - first) / duration, 0, 1);
      frame(time);
      if (time < 1) requestAnimationFrame(tick);
      else finish();
    }
    requestAnimationFrame(tick);
  }

  function reportEdit(result) {
    if (!result.contact) {
      announce("Rubric = 0", "The gripper missed the handle by " + Math.abs(result.miss) + " mm. Try changing the sideways offset.", "failure");
    } else if (!result.score) {
      announce("Rubric = 0", "The gripper reached the handle. The drawer opened " + result.travel + " mm and needs " + trainingScene.required + " mm.", "failure");
    } else {
      announce("Rubric = 1", "The gripper reached the handle and opened the drawer " + result.travel + " mm. This correction is ready to learn.", "success");
    }
  }

  test.addEventListener("click", () => {
    if (busy) return;
    const action = current();
    busy = true;
    test.disabled = true;
    learn.disabled = true;
    offsetControl.disabled = true;
    pullControl.disabled = true;
    announce("Testing the correction", "The original policy resumes after your segment.");
    animate(1380, (time) => drawScene(canvas, trainingScene, action, time, "edit"), () => {
      stopAnimation();
      tested = true;
      const result = simulate(trainingScene, action);
      currentScore = result.score;
      learn.disabled = currentScore === 0;
      reportEdit(result);
    });
  });

  function showComparison(time, evaluated) {
    const scene = testScenes[Number(layout.value)];
    const a = drawScene(byId("before-canvas"), scene, originalAction, time, "baseline");
    const b = drawScene(byId("after-canvas"), scene, learned, time, "updated");
    for (const [id, result] of [["before-outcome", a], ["after-outcome", b]]) {
      const lane = byId(id);
      lane.textContent = evaluated ? (result.score ? "Drawer opened · r = 1" : "Task failed · r = 0") : "";
      lane.dataset.status = evaluated ? (result.score ? "success" : "failure") : "";
    }
  }

  learn.addEventListener("click", () => {
    if (!tested || !currentScore || busy) return;
    learned = current();
    editor.hidden = true;
    comparison.hidden = false;
    byId("edit-controls").hidden = true;
    byId("compare-controls").hidden = false;
    byId("control-title").textContent = "After learning";
    const total = testScenes.length;
    byId("toy-summary").textContent = "Success on " + total + " toy layouts · Original " +
      countSuccesses(originalAction) + "/" + total + " · Updated " + countSuccesses(learned) + "/" + total;
    announce("Correction stored", "Run both policies from the same selected layout.");
    showComparison(0, false);
    runPolicies.focus({ preventScroll: true });
  });

  runPolicies.addEventListener("click", () => {
    if (!learned || busy) return;
    busy = true;
    runPolicies.disabled = true;
    layout.disabled = true;
    announce("Running both policies", "Both rollouts start from the same layout.");
    animate(1380, (time) => showComparison(time, false), () => {
      stopAnimation();
      showComparison(1, true);
      announce("Comparison complete", "Choose another layout to test the learned correction.");
    });
  });

  layout.addEventListener("change", () => {
    stopAnimation();
    showComparison(0, false);
    announce("New layout selected", "Run both policies to compare their behavior.");
  });

  byId("reset-demo").addEventListener("click", () => {
    learned = null;
    comparison.hidden = true;
    editor.hidden = false;
    byId("edit-controls").hidden = false;
    byId("compare-controls").hidden = true;
    byId("control-title").textContent = "Your correction";
    layout.value = "0";
    offsetControl.value = originalAction.offset;
    pullControl.value = originalAction.pull;
    changeProposal();
  });

  [offsetControl, pullControl].forEach((control) => control.addEventListener("input", changeProposal));

  waypoint.addEventListener("pointerdown", (event) => {
    if (busy || event.button !== 0 || !event.isPrimary) return;
    pointer = event.pointerId;
    waypoint.setPointerCapture(pointer);
  });
  waypoint.addEventListener("pointermove", (event) => {
    if (pointer !== event.pointerId) return;
    const bounds = canvas.getBoundingClientRect();
    const y = (event.clientY - bounds.top) * canvas.height / bounds.height;
    offsetControl.value = clamp(Math.round((y - 197) / sideScale - trainingScene.bias), Number(offsetControl.min), Number(offsetControl.max));
    changeProposal();
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    waypoint.addEventListener(type, (event) => { if (pointer === event.pointerId) pointer = null; });
  }

  changeProposal();
  document.fonts?.ready.then(() => {
    if (!busy && !tested && !learned) drawScene(canvas, trainingScene, current(), 0, "edit");
  });
}
