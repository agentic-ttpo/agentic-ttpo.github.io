function readSeries(table) {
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
    })),
  }));
}

function drawPlot(canvas, plot, highlighted) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return [];

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { xDomain, yDomain, xLabel, yLabel, xTicks, yTicks, scaleX } = plot;
  const left = 36;
  const right = width - 19;
  const top = 28;
  const bottom = height - 38;
  const xMin = scaleX(xDomain[0]);
  const xSpan = scaleX(xDomain[1]) - xMin;
  const x = value => left + (scaleX(value) - xMin) / xSpan * (right - left);
  const y = value => bottom - (value - yDomain[0]) / (yDomain[1] - yDomain[0]) * (bottom - top);

  ctx.font = "12px Arial, sans-serif";
  ctx.fillStyle = "#a8bccf";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(yLabel, left, 15);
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
  const targets = [];
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const line of lines) {
    const active = highlighted.has(line);
    const muted = highlighted.size > 0 && !active;
    ctx.globalAlpha = muted ? .19 : 1;
    ctx.strokeStyle = ctx.fillStyle = line.color.trim();
    ctx.lineWidth = active ? 2.75 : 1.9;
    ctx.beginPath();
    for (const [i, point] of line.points.entries()) {
      if (i === 0) ctx.moveTo(x(point.x), y(point.y));
      else ctx.lineTo(x(point.x), y(point.y));
    }
    ctx.stroke();
    for (const point of line.points) {
      const px = x(point.x);
      const py = y(point.y);
      ctx.beginPath();
      ctx.arc(px, py, muted ? 2 : 3.1, 0, Math.PI * 2);
      ctx.fill();
      targets.push({ x: px, y: py, point, line });
    }
  }
  return targets;
}

function attachPointTooltip(canvas, tooltip) {
  const frame = canvas.parentElement;
  const marker = frame.querySelector(".finding-plot-marker");
  const [name, budget, success, cost] = tooltip.querySelectorAll("[data-point-value]");
  let targets = [];
  let shown;

  function hide() {
    shown = undefined;
    tooltip.hidden = marker.hidden = true;
  }

  function inspect(event) {
    const bounds = canvas.getBoundingClientRect();
    const pointerX = event.clientX - bounds.left - canvas.clientLeft;
    const pointerY = event.clientY - bounds.top - canvas.clientTop;
    let nearest;
    let radius = event.pointerType === "touch" ? 22 : 12;
    for (const target of targets) {
      const distance = Math.hypot(target.x - pointerX, target.y - pointerY);
      if (distance <= radius) {
        nearest = target;
        radius = distance;
      }
    }
    if (!nearest) return hide();
    if (nearest === shown) return;
    shown = nearest;

    const { point, line } = nearest;
    name.textContent = line.name;
    budget.textContent = point.depth === 1 ? "1 attempt" : `${point.depth} attempts`;
    success.textContent = `${point.y.toFixed(1)}%`;
    cost.textContent = `$${point.x.toFixed(1)}`;
    tooltip.hidden = marker.hidden = false;

    const x = nearest.x + canvas.clientLeft;
    const y = nearest.y + canvas.clientTop;
    marker.style.left = `${x}px`;
    marker.style.top = `${y}px`;
    marker.style.setProperty("--point-color", line.color);
    const right = frame.clientWidth - tooltip.offsetWidth - 6;
    const bottom = frame.clientHeight - tooltip.offsetHeight - 6;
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
  return points => {
    targets = points;
    hide();
  };
}

function watchPlot(canvas, plot, select, tooltip) {
  if (!canvas.getContext("2d")) return;
  canvas.hidden = false;
  const updateTargets = attachPointTooltip(canvas, tooltip);
  const draw = () => {
    const selection = select.value;
    const highlighted = new Set(plot.series.filter(line => line.id === selection || line.provider === selection));
    for (const line of plot.series) {
      line.row.toggleAttribute("data-highlighted", highlighted.has(line));
    }
    updateTargets(drawPlot(canvas, plot, highlighted));
  };
  new ResizeObserver(draw).observe(canvas);
  select.parentElement.hidden = false;
  select.addEventListener("change", draw);
}

export function initializeFindingCharts() {
  const searchTable = document.getElementById("search-budget-data");
  watchPlot(document.getElementById("search-efficiency-plot"), {
    series: readSeries(searchTable),
    xDomain: [0, 255],
    yDomain: [78, 96.5],
    xLabel: "Cumulative API cost (USD)",
    yLabel: "Assisted success (%)",
    xTicks: width => (width < 465 ? [0, 10, 30, 100, 250] : [0, 5, 10, 20, 50, 100, 150, 250]).map(usd => [usd, `$${usd}`]),
    yTicks: [80, 85, 90, 95],
    scaleX: dollars => Math.asinh(dollars / 18),
  }, document.getElementById("search-highlight"), document.getElementById("search-plot-tooltip"));
}
