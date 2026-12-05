export function initializeSectionNavigation() {
  const sections = [...document.querySelectorAll("main > section")];
  const slides = sections.filter(section => section.hasAttribute("data-slide"));
  const links = [...document.querySelectorAll(".masthead nav a")];
  const root = document.documentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const controls = "input, select, textarea, [contenteditable], video";
  let activeSlide;
  let shownHash;
  let scrollFrame = 0;
  let animation;
  const wheel = { distance: 0, direction: 0, time: -Infinity, switched: false };
  let touchStart;

  function markSection() {
    scrollFrame = 0;
    const readingLine = Math.min(innerHeight * .37, 290);
    const current = activeSlide ?? sections.find(section => {
      const box = section.getBoundingClientRect();
      return box.top <= readingLine && box.bottom > readingLine;
    });
    if (!current) return;
    for (const link of links) {
      if (link.hash === "#" + current.id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  function show(target, { animate = false, focus = false, savedScroll } = {}) {
    const section = target.closest("main > section");
    const slide = section.hasAttribute("data-slide") ? section : null;
    const switched = activeSlide !== slide;
    if (switched) {
      for (const item of sections) item.hidden = slide ? item !== slide : slides.includes(item);
      root.toggleAttribute("data-slides", Boolean(slide));
      activeSlide = slide;
      animation?.cancel();
    }

    if (Number.isFinite(savedScroll)) {
      window.scrollTo({ top: savedScroll, behavior: "instant" });
    } else if (target === slide) {
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      const behavior = switched || reducedMotion.matches ? "instant" : "smooth";
      target.scrollIntoView({ block: "start", behavior });
    }

    if (switched && animate && !reducedMotion.matches) {
      animation = section.animate([
        { opacity: .28, transform: "translateY(12px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 440, easing: "cubic-bezier(.2, .68, .27, 1)" });
    }
    if (focus) {
      const heading = document.getElementById(target.getAttribute("aria-labelledby")) ?? target;
      if (heading.tabIndex < 0) heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
    shownHash = location.hash;
    markSection();
  }

  function navigate(target, focus = false) {
    const hash = "#" + target.id;
    if (hash !== location.hash) {
      history.replaceState({ ...history.state, sectionScroll: scrollY }, "");
      history.pushState({}, "", hash);
    }
    show(target, { animate: true, focus });
  }

  function showLocation() {
    if (shownHash === location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    show(target?.closest("main > section") ? target : slides[0], {
      animate: shownHash !== undefined,
      savedScroll: history.state?.sectionScroll,
    });
  }

  function adjacent(direction) {
    const scroller = document.scrollingElement;
    const bottom = scroller.scrollHeight - scroller.clientHeight;
    if (direction < 0 && scrollY > 2) return null;
    if (direction > 0 && scrollY < bottom - 2) return null;
    if (!activeSlide) return direction < 0 ? slides.at(-1) : null;
    return sections[sections.indexOf(activeSlide) + direction];
  }

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.("a[href^='#']");
    if (!link) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target?.closest("main > section")) return;
    event.preventDefault();
    navigate(target, event.detail === 0);
  });

  window.addEventListener("wheel", event => {
    if (event.ctrlKey || event.shiftKey || event.target.closest?.(controls)) return;
    // Trackpad momentum keeps the gesture active until wheel events pause.
    if (event.timeStamp - wheel.time > 200) {
      wheel.distance = 0;
      wheel.switched = false;
    }
    wheel.time = event.timeStamp;
    if (!event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (wheel.switched) {
      event.preventDefault();
      return;
    }
    const direction = Math.sign(event.deltaY);
    const target = adjacent(direction);
    if (!target) {
      wheel.distance = 0;
      return;
    }
    event.preventDefault();
    if (wheel.direction !== direction) wheel.distance = 0;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    wheel.distance += Math.abs(event.deltaY) * unit;
    wheel.direction = direction;
    if (wheel.distance < 72) return;
    wheel.switched = true;
    navigate(target);
  }, { passive: false });

  window.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.target.closest?.(controls)) return;
    const direction = { PageDown: 1, PageUp: -1 }[event.key];
    const target = direction && adjacent(direction);
    if (!target) return;
    event.preventDefault();
    navigate(target, true);
  });

  window.addEventListener("touchstart", event => {
    const touch = event.touches[0];
    touchStart = event.touches.length === 1 && !event.target.closest?.(controls)
      ? { x: touch.clientX, y: touch.clientY, scroll: scrollY }
      : null;
  }, { passive: true });
  window.addEventListener("touchend", event => {
    const start = touchStart;
    touchStart = null;
    if (!start || event.touches.length || Math.abs(start.scroll - scrollY) > 2) return;
    const touch = event.changedTouches[0];
    const distance = start.y - touch.clientY;
    if (Math.abs(distance) < 74 || Math.abs(touch.clientX - start.x) > Math.abs(distance) * .55) return;
    const target = adjacent(Math.sign(distance));
    if (target) navigate(target);
  }, { passive: true });
  window.addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });

  function onScroll() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(markSection);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("popstate", showLocation);
  window.addEventListener("hashchange", showLocation);
  history.scrollRestoration = "manual";
  showLocation();
}
