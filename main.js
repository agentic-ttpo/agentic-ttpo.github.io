import { startTransfer } from "./transfer.js";

startTransfer(document.getElementById("transfer-canvas"));

document.documentElement.classList.add("enhanced");
const reveal = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add("revealed");
    reveal.unobserve(entry.target);
  }
}, { threshold: .085 });
document.querySelectorAll("[data-reveal]").forEach((element) => reveal.observe(element));

const sections = Array.from(document.querySelectorAll("main > section"));
const links = Array.from(document.querySelectorAll(".masthead nav a"));
let scrollUpdate = 0;
let activeSection = "";
function markSection() {
  scrollUpdate = 0;
  const readingLine = Math.min(innerHeight * .37, 290);
  const section = sections.find((element) => {
    const bounds = element.getBoundingClientRect();
    return bounds.top <= readingLine && bounds.bottom > readingLine;
  });
  if (!section || section.id === activeSection) return;
  activeSection = section.id;
  for (const link of links) {
    if (link.hash === "#" + activeSection) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
function onScroll() {
  if (!scrollUpdate) scrollUpdate = requestAnimationFrame(markSection);
}
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
markSection();

const sample = document.getElementById("trial-grid");
for (const [outcome, count] of [["base", 4], ["gain", 16], ["none", 10]]) {
  for (let i = 0; i < count; i++) {
    const cell = document.createElement("span");
    cell.className = "trial-cell";
    cell.dataset.outcome = outcome;
    sample.append(cell);
  }
}

const clips = Array.from(document.querySelectorAll(".video-card video"));
for (const clip of clips) {
  clip.addEventListener("play", () => {
    for (const other of clips) {
      if (other !== clip && !other.paused) other.pause();
    }
    clip.dataset.open = "";
  });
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
