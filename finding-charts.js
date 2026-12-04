function readSeries(table, readPoint) {
  return Array.from(table.tBodies[0].rows, row => ({
    id: row.dataset.series,
    color: row.style.getPropertyValue("--series-color"),
    dashed: row.hasAttribute("data-assisted"),
    points: Array.from(row.cells).slice(1).map(readPoint).filter(point => Number.isFinite(point.y)),
  }));
}

function drawPlot(canvas, plot, selected) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;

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

  const active = selected ? plot.series.find(line => line.id === selected) : undefined;
  const lines = active ? [...plot.series.filter(line => line !== active), active] : plot.series;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const line of lines) {
    const muted = active && line !== active;
    ctx.globalAlpha = muted ? .19 : 1;
    ctx.strokeStyle = ctx.fillStyle = line.color.trim();
    ctx.lineWidth = line === active ? 2.75 : 1.9;
    ctx.setLineDash(line.dashed ? [5, 4] : []);
    ctx.beginPath();
    for (const [i, point] of line.points.entries()) {
      if (i === 0) ctx.moveTo(x(point.x), y(point.y));
      else ctx.lineTo(x(point.x), y(point.y));
    }
    ctx.stroke();
    for (const point of line.points) {
      ctx.beginPath();
      ctx.arc(x(point.x), y(point.y), muted ? 2 : 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function watchPlot(canvas, plot, select) {
  if (!canvas.getContext("2d")) return;
  canvas.hidden = false;
  const draw = () => drawPlot(canvas, plot, select?.value);
  new ResizeObserver(draw).observe(canvas);
  if (select) {
    select.parentElement.hidden = false;
    select.addEventListener("change", () => {
      for (const row of document.querySelectorAll("#search-budget-data tbody tr")) {
        row.toggleAttribute("data-highlighted", row.dataset.series === select.value);
      }
      draw();
    });
  }
}

export function initializeFindingCharts() {
  const searchTable = document.getElementById("search-budget-data");
  const search = readSeries(searchTable, cell => ({
    x: Number.parseFloat(cell.querySelector("small").textContent.slice(1)),
    y: Number.parseFloat(cell.querySelector("strong").textContent),
  }));
  watchPlot(document.getElementById("search-efficiency-plot"), {
    series: search,
    xDomain: [0, 255],
    yDomain: [78, 96.5],
    xLabel: "Cumulative API cost (USD)",
    yLabel: "Assisted success (%)",
    xTicks: width => (width < 465 ? [0, 10, 30, 100, 250] : [0, 5, 10, 20, 50, 100, 150, 250]).map(usd => [usd, `$${usd}`]),
    yTicks: [80, 85, 90, 95],
    scaleX: dollars => Math.asinh(dollars / 18),
  }, document.getElementById("search-highlight"));

  const rounds = readSeries(document.getElementById("policy-round-data"), (cell, i) => ({
    x: i + 1,
    y: Number.parseFloat(cell.textContent),
  }));
  watchPlot(document.getElementById("policy-update-plot"), {
    series: rounds,
    xDomain: [.9, 5.1],
    yDomain: [55, 95],
    xLabel: "Policy update round",
    yLabel: "Success rate (%)",
    xTicks: () => [1, 2, 3, 4, 5].map(round => [round, String(round)]),
    yTicks: [60, 70, 80, 90],
    scaleX: number => number,
  });
}
