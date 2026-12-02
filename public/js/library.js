// Library keyboard: j/k move focus between visible cartridges. Enter works because each is a real link.
export function nextIndex(current, count, step) {
  if (count <= 0) return -1;
  if (current < 0) return step > 0 ? 0 : count - 1;
  return Math.min(count - 1, Math.max(0, current + step));
}

export function isTypingTarget(el) {
  if (!el) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable === true;
}

if (typeof document !== "undefined") {
  document.addEventListener("keydown", (e) => {
    const step = { j: 1, k: -1 }[e.key];
    if (!step || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(document.activeElement)) return;
    const carts = [...document.querySelectorAll(".cart")].filter((a) => a.checkVisibility());
    const i = nextIndex(carts.indexOf(document.activeElement), carts.length, step);
    if (i >= 0) { e.preventDefault(); carts[i].focus(); }
  });
}
