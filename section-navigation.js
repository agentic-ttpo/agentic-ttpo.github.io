export function initializeSectionNavigation() {
  const sections = [...document.querySelectorAll("main > section")];
  const links = [...document.querySelectorAll(".masthead nav a")];
  let activeSection;
  let scrollFrame = 0;

  function markSection() {
    scrollFrame = 0;
    const readingLine = Math.min(innerHeight * .37, 290);
    const current = sections.find(section => {
      const bounds = section.getBoundingClientRect();
      return bounds.top <= readingLine && bounds.bottom > readingLine;
    });
    if (current === activeSection) return;
    activeSection = current;

    const hash = current ? `#${current.id}` : "";
    for (const link of links) {
      if (link.hash === hash) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  function scheduleUpdate() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(markSection);
  }

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  window.addEventListener("pageshow", scheduleUpdate);
  markSection();
}
