import { initializeDemo } from "./demo.js";

initializeDemo(document);

const videos = {
  real: [
    { id: "drawer", title: "Open the drawer" },
    { id: "box", title: "Close the square box" },
    { id: "cover", title: "Cover the circular opening" },
  ],
  libero: [
    { id: "mugs", title: "Place both mugs on the plate" },
    { id: "butter", title: "Put cream cheese and butter in the basket" },
    { id: "bowl", title: "Place the bowl on top of the cabinet" },
  ],
  robocasa: [
    { id: "microwave", title: "Close the microwave door" },
    { id: "coffee", title: "Position the mug under the coffee dispenser" },
    { id: "faucet", title: "Turn on the faucet" },
  ],
};

const gallery = document.querySelector("#gallery-panel");
const tabs = [...document.querySelectorAll("[data-gallery]")];
const dialog = document.querySelector("#video-dialog");
const comparison = document.querySelector("#comparison-video");
const videoLink = document.querySelector("#video-file");
let lastCard = null;

function openComparison(clip, card) {
  const url = "./assets/clips/" + clip.id + ".mp4";
  lastCard = card;
  document.querySelector("#video-title").textContent = clip.title;
  videoLink.href = url;
  comparison.src = url;
  dialog.showModal();
  comparison.play().catch(() => {});
}

function makeCard(clip) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "gallery-card";
  card.setAttribute("aria-label", "Play comparison: " + clip.title);
  const image = document.createElement("img");
  image.src = "./assets/posters/" + clip.id + ".webp";
  image.alt = "";
  image.loading = "lazy";
  image.width = 640;
  image.height = 276;
  const preview = document.createElement("div");
  preview.className = "video-preview";
  const icon = document.createElement("span");
  icon.className = "play-dot";
  icon.setAttribute("aria-hidden", "true");
  preview.append(image, icon);
  const label = document.createElement("span");
  label.className = "video-label";
  const arrow = document.createElement("span");
  arrow.className = "arrow-up-right";
  arrow.setAttribute("aria-hidden", "true");
  label.append(clip.title, arrow);
  card.append(preview, label);
  card.addEventListener("click", () => openComparison(clip, card));
  return card;
}

function showGallery(active) {
  for (const tab of tabs) {
    const selected = tab === active;
    tab.setAttribute("aria-selected", selected);
    tab.tabIndex = selected ? 0 : -1;
  }
  gallery.setAttribute("aria-labelledby", active.id);
  gallery.replaceChildren(...videos[active.dataset.gallery].map(makeCard));
  gallery.scrollLeft = 0;
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => showGallery(tab));
  tab.addEventListener("keydown", (event) => {
    const navigation = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!(event.key in navigation)) return;
    event.preventDefault();
    const next = tabs[navigation[event.key]];
    showGallery(next);
    next.focus();
  });
});

document.querySelector("#close-video").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const frame = dialog.getBoundingClientRect();
  if (event.clientX < frame.left || event.clientX > frame.right ||
      event.clientY < frame.top || event.clientY > frame.bottom) dialog.close();
});
dialog.addEventListener("close", () => {
  comparison.pause();
  comparison.removeAttribute("src");
  comparison.load();
  lastCard?.focus({ preventScroll: true });
});
showGallery(tabs[0]);

const sections = [...document.querySelectorAll("main > section")];
const navigation = [...document.querySelectorAll(".masthead nav a")];
let current = "";
let navigationQueued = false;

function updateNavigation() {
  navigationQueued = false;
  const reference = Math.min(310, innerHeight * .38);
  const visible = sections.find((section) => {
    const bounds = section.getBoundingClientRect();
    return bounds.top <= reference && bounds.bottom > reference;
  });
  if (!visible || current === visible.id) return;
  current = visible.id;
  for (const link of navigation) {
    if (link.hash === "#" + current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
function queueNavigation() {
  if (navigationQueued) return;
  navigationQueued = true;
  requestAnimationFrame(updateNavigation);
}
window.addEventListener("scroll", queueNavigation, { passive: true });
window.addEventListener("resize", queueNavigation);
queueNavigation();
