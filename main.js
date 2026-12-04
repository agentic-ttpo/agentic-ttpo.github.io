import { startTransfer } from "./transfer.js?v=2";
import { initializeMethodFigure } from "./method-figure.js?v=11";
import { initializeRollouts } from "./rollout-gallery.js?v=5";
import { initializeSectionNavigation } from "./section-navigation.js?v=2";
import { initializeFindingCharts } from "./finding-charts.js?v=11";

initializeSectionNavigation();
startTransfer(document.getElementById("transfer-canvas"));
initializeMethodFigure();
initializeRollouts();
initializeFindingCharts();

document.documentElement.classList.add("enhanced");
const reveal = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add("revealed");
    reveal.unobserve(entry.target);
  }
}, { threshold: .085 });
document.querySelectorAll("[data-reveal]").forEach((element) => reveal.observe(element));

const sample = document.getElementById("trial-grid");
for (const [outcome, count] of [["base", 4], ["gain", 16], ["none", 10]]) {
  for (let i = 0; i < count; i++) {
    const cell = document.createElement("span");
    cell.className = "trial-cell";
    cell.dataset.outcome = outcome;
    sample.append(cell);
  }
}

const interactive = document.getElementById("demo");
const loadDemo = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  loadDemo.disconnect();
  import("./demo.js?v=2").then(({ initializeDemo }) => initializeDemo()).catch((error) => {
    const status = document.getElementById("original-status");
    status.textContent = "Simulation unavailable";
    status.dataset.state = "failed";
    console.error(error);
  });
}, { rootMargin: "440px 0px" });
loadDemo.observe(interactive);
