function readSearchSeries(table) {
  return Array.from(table.tBodies[0].rows, row => ({
    row,
    id: row.dataset.series,
    provider: row.dataset.provider,
    name: row.cells[0].textContent.trim(),
    color: row.style.getPropertyValue("--series-color"),
    points: Array.from(row.cells).slice(1).map(cell => ({
      x: Number.parseFloat(cell.querySelector("small").textContent.slice(1)),
      y: Number.parseFloat(cell.querySelector("strong").textContent),
      depth: Number(cell.dataset.depth),
    })).filter(point => Number.isFinite(point.y)),
  }));
}

function drawPlot(canvas, plot, highlighted) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return null;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { xDomain, yDomain, xLabel, yLabel, xTicks, yTicks, scaleX, markerPaths } = plot;
  const markerBackground = markerPaths && getComputedStyle(canvas).backgroundColor;
  const left = 36;
  const right = width - 19;
  const top = plot.top ?? 28;
  const bottom = height - 38;
  const xMin = scaleX(xDomain[0]);
  const xSpan = scaleX(xDomain[1]) - xMin;
  const x = value => left + (scaleX(value) - xMin) / xSpan * (right - left);
  const y = value => bottom - (value - yDomain[0]) / (yDomain[1] - yDomain[0]) * (bottom - top);

  ctx.font = "12px Arial, sans-serif";
  ctx.fillStyle = "#a8bccf";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(yLabel, plot.yLabelInset ?? left, plot.yLabelY ?? 15);
  ctx.textAlign = "right";
  ctx.strokeStyle = "#263b50";
  ctx.lineWidth = 1;
  for (const tick of yTicks) {
    ctx.beginPath();
    ctx.moveTo(left, y(tick));
    ctx.lineTo(right, y(tick));
    ctx.stroke();
    ctx.fillText(String(tick), left - 7, y(tick));
  }
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();

  ctx.textAlign = "center";
  for (const [value, label] of xTicks(width)) ctx.fillText(label, x(value), bottom + 13);
  ctx.fillText(xLabel, (left + right) / 2, height - 9);

  const lines = [...plot.series.filter(line => !highlighted.has(line)), ...highlighted];
  const curves = [];
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const line of lines) {
    const active = highlighted.has(line);
    const muted = highlighted.size > 0 && !active;
    const stepped = line.stepEnd !== undefined;
    ctx.globalAlpha = muted ? .19 : 1;
    ctx.strokeStyle = ctx.fillStyle = line.color.trim();
    ctx.lineWidth = active ? 2.75 : 1.9;
    ctx.setLineDash(stepped ? [5, 4] : []);
    const samples = line.points.map(point => ({ x: x(point.x), y: y(point.y), point }));
    const path = [];
    for (const [i, sample] of samples.entries()) {
      if (stepped && i > 0) path.push({ ...samples[i - 1], x: sample.x });
      path.push(sample);
    }
    if (stepped) path.push({ ...samples.at(-1), x: x(line.stepEnd) });
    ctx.beginPath();
    for (const [i, vertex] of path.entries()) {
      if (i === 0) ctx.moveTo(vertex.x, vertex.y);
      else ctx.lineTo(vertex.x, vertex.y);
    }
    ctx.stroke();
    curves.push({ line, samples, path, muted });
  }

  ctx.setLineDash([]);
  for (const { line, samples, muted } of curves) {
    if (line.stepEnd !== undefined) continue;
    ctx.globalAlpha = muted ? .19 : 1;
    ctx.fillStyle = line.color.trim();
    for (const sample of samples) {
      const marker = markerPaths?.get(sample.point.depth);
      if (marker) {
        const radius = muted ? 2.5 : 4.2;
        ctx.save();
        ctx.translate(sample.x, sample.y);
        ctx.scale(radius, radius);
        ctx.strokeStyle = markerBackground;
        ctx.lineWidth = 2.8 / radius;
        ctx.stroke(marker);
        ctx.fill(marker);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(sample.x, sample.y, muted ? 2 : 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return { curves, top, bottom };
}

function findSearchTarget(curves, x, y, radius) {
  let nearest;
  for (const { line, samples } of curves) {
    for (const sample of samples) {
      const distance = Math.hypot(sample.x - x, sample.y - y);
      if (distance <= radius) {
        nearest = { line, sample };
        radius = distance;
      }
    }
  }
  if (!nearest) return;
  const { line, sample } = nearest;
  const { point } = sample;
  return {
    key: sample,
    x: sample.x,
    y: sample.y,
    color: line.color,
    values: [
      line.name,
      point.depth === 1 ? "1 attempt" : `${point.depth} attempts`,
      `${point.y.toFixed(1)}%`,
      `$${point.x.toFixed(1)}`,
    ],
  };
}

function findPolicyTarget(curves, x, y, radius) {
  let nearest;
  for (const curve of curves) {
    const { path } = curve;
    for (let i = 1; i < path.length; i++) {
      const start = path[i - 1];
      const end = path[i];
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const lengthSquared = dx * dx + dy * dy;
      const fraction = lengthSquared ? ((x - start.x) * dx + (y - start.y) * dy) / lengthSquared : 0;
      const t = Math.max(0, Math.min(1, fraction));
      const px = start.x + t * dx;
      const py = start.y + t * dy;
      const distance = Math.hypot(px - x, py - y);
      if (distance <= radius) {
        nearest = curve;
        radius = distance;
      }
    }
  }
  if (!nearest) return;
  const sample = nearest.samples.reduce((closest, candidate) => (
    Math.abs(candidate.x - x) < Math.abs(closest.x - x) ? candidate : closest
  ));
  const stepped = nearest.line.stepEnd !== undefined;
  const round = sample.point.x;
  const rates = curves
    .filter(curve => (curve.line.stepEnd !== undefined) === stepped)
    .map(curve => `${curve.line.points[round - 1].y.toFixed(1)}%`);
  return {
    key: sample.point,
    round,
    x: sample.x,
    y: sample.y,
    values: [stepped ? "Agent Refine" : "Standalone", `Round ${round}`, ...rates],
  };
}

function attachPlotTooltip(canvas, tooltip, findTarget) {
  const frame = canvas.parentElement;
  const marker = frame.querySelector(".finding-plot-marker");
  const guide = frame.querySelector(".finding-round-guide");
  const fields = tooltip.querySelectorAll("[data-point-value]");
  let curves = [];
  let shown;

  function hide() {
    shown = undefined;
    tooltip.hidden = true;
    if (marker) marker.hidden = true;
    if (guide) guide.hidden = true;
  }

  function inspect(event) {
    const bounds = canvas.getBoundingClientRect();
    const pointerX = event.clientX - bounds.left - canvas.clientLeft;
    const pointerY = event.clientY - bounds.top - canvas.clientTop;
    const radius = event.pointerType === "touch" ? 22 : 12;
    const target = findTarget(curves, pointerX, pointerY, radius);
    if (!target) return hide();
    if (target.key !== shown) {
      shown = target.key;
      fields.forEach((field, i) => { field.textContent = target.values[i]; });
      tooltip.hidden = false;
      if (marker) {
        marker.style.setProperty("--point-color", target.color);
        marker.hidden = false;
      }
      if (guide) {
        guide.dataset.round = target.round;
        guide.hidden = false;
      }
    }

    const x = target.x + canvas.clientLeft;
    const y = target.y + canvas.clientTop;
    if (marker) {
      marker.style.left = `${x}px`;
      marker.style.top = `${y}px`;
    }
    if (guide) guide.style.left = `${x}px`;
    const right = frame.clientWidth - tooltip.offsetWidth - 6;
    const plotBottom = guide ? guide.offsetTop + guide.offsetHeight : frame.clientHeight;
    const bottom = plotBottom - tooltip.offsetHeight - 6;
    const left = x + 12 <= right ? x + 12 : x - tooltip.offsetWidth - 12;
    const top = y - tooltip.offsetHeight - 12;
    tooltip.style.left = `${Math.min(right, Math.max(6, left))}px`;
    tooltip.style.top = `${Math.min(bottom, Math.max(6, top >= 6 ? top : y + 12))}px`;
  }

  canvas.addEventListener("pointermove", event => {
    if (event.pointerType !== "touch") inspect(event);
  });
  canvas.addEventListener("pointerup", event => {
    if (event.pointerType !== "mouse") inspect(event);
  });
  canvas.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") hide();
  });
  canvas.addEventListener("pointercancel", hide);
  return drawn => {
    curves = drawn?.curves ?? [];
    if (guide && drawn) {
      guide.style.top = `${drawn.top + canvas.clientTop}px`;
      guide.style.height = `${drawn.bottom - drawn.top}px`;
    }
    hide();
  };
}

function watchPlot(canvas, plot, { select, tooltip, findTarget }) {
  if (!canvas.getContext("2d")) return;
  canvas.hidden = false;
  const updateTooltip = attachPlotTooltip(canvas, tooltip, findTarget);
  const draw = () => {
    const selection = select?.value;
    const highlighted = new Set(selection ? plot.series.filter(line => line.id === selection || line.provider === selection) : []);
    if (select) {
      for (const line of plot.series) {
        line.row.toggleAttribute("data-highlighted", highlighted.has(line));
        line.button.setAttribute("aria-pressed", String(selection === line.id));
      }
    }
    updateTooltip(drawPlot(canvas, plot, highlighted));
  };
  if (select) {
    for (const line of plot.series) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "finding-agent-button";
      button.textContent = line.name;
      button.setAttribute("aria-label", `Highlight ${line.name}`);
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-controls", canvas.id);
      line.row.cells[0].replaceChildren(button);
      line.button = button;
      line.row.classList.add("finding-search-row");
      line.row.addEventListener("click", () => {
        select.value = select.value === line.id ? "" : line.id;
        draw();
      });
    }
    select.parentElement.hidden = false;
    select.addEventListener("change", draw);
  }
  new ResizeObserver(draw).observe(canvas);
}

export function initializeFindingCharts() {
  const searchTable = document.getElementById("search-budget-data");
  const searchKey = document.getElementById("search-depth-key");
  const markerPaths = new Map(Array.from(searchKey.querySelectorAll("svg[data-depth]"), icon => [
    Number(icon.dataset.depth),
    new Path2D(icon.querySelector("path").getAttribute("d")),
  ]));
  searchKey.hidden = false;
  watchPlot(document.getElementById("search-efficiency-plot"), {
    series: readSearchSeries(searchTable),
    xDomain: [0, 255],
    yDomain: [78, 96.5],
    top: 42,
    yLabelInset: 14,
    yLabelY: 22,
    markerPaths,
    xLabel: "Cumulative API cost (USD)",
    yLabel: "Assisted success (%)",
    xTicks: width => (width < 465 ? [0, 10, 30, 100, 250] : [0, 5, 10, 20, 50, 100, 150, 250]).map(usd => [usd, `$${usd}`]),
    yTicks: [80, 85, 90, 95],
    scaleX: dollars => Math.asinh(dollars / 18),
  }, {
    select: document.getElementById("search-highlight"),
    tooltip: document.getElementById("search-plot-tooltip"),
    findTarget: findSearchTarget,
  });

  watchPlot(document.getElementById("policy-update-plot"), {
    series: [
      { color: "#86d9f8", rates: [61.0, 70.5, 73.5, 73.5, 74.0] },
      { color: "#f3b789", rates: [59.5, 70.5, 76.5, 72.0, 71.5] },
      { color: "#86d9f8", rates: [78.5, 86.5, 87.0, 89.0], stepEnd: 5 },
      { color: "#f3b789", rates: [78.5, 86.0, 89.5, 91.0], stepEnd: 5 },
    ].map(({ rates, ...line }) => ({
      ...line,
      points: rates.map((rate, index) => ({ x: index + 1, y: rate })),
    })),
    xDomain: [.9, 5.1],
    yDomain: [55, 95],
    xLabel: "Policy update round",
    yLabel: "Success rate (%)",
    xTicks: () => [1, 2, 3, 4, 5].map(round => [round, String(round)]),
    yTicks: [60, 70, 80, 90],
    scaleX: round => round,
  }, {
    tooltip: document.getElementById("policy-plot-tooltip"),
    findTarget: findPolicyTarget,
  });
}
