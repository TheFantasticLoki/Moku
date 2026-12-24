const HOVER_DELAY_MS = 1000;
const PX_PER_SECOND = 60;

// Scrolls a cut-off title into view while it's hovered; off when motion is reduced.
export function marquee(node: HTMLElement) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let animation: Animation | null = null;

  function start() {
    const move = node.scrollWidth - node.clientWidth;
    if (move <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    node.style.textOverflow = "clip";
    animation = node.animate(
      [{ textIndent: "0" }, { textIndent: `-${move}px` }],
      { duration: Math.max(6, move / PX_PER_SECOND) * 1000, iterations: Infinity, direction: "alternate", easing: "linear" },
    );
  }

  function stop() {
    if (timer) clearTimeout(timer);
    timer = null;
    animation?.cancel();
    animation = null;
    node.style.textOverflow = "";
  }

  function enter() {
    stop();
    timer = setTimeout(start, HOVER_DELAY_MS);
  }

  node.addEventListener("mouseenter", enter);
  node.addEventListener("mouseleave", stop);
  return {
    destroy() {
      stop();
      node.removeEventListener("mouseenter", enter);
      node.removeEventListener("mouseleave", stop);
    },
  };
}
