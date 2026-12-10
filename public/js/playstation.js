// PlayStation on the homepage: title (PRESS START) -> POWER -> main menu. The menu entries are
// real links, so Enter follows them natively. Without JavaScript the menu shows from the start.
export function step(state, action, count) {
  if (!(count > 0)) return state;
  if (action === "power") return state.screen === "title" ? { screen: "menu", cursor: 0 } : { screen: "title", cursor: 0 };
  if (action === "escape") return state.screen === "menu" ? { screen: "title", cursor: 0 } : state;
  if (state.screen !== "menu") return state;
  if (action === "up") return { ...state, cursor: Math.max(0, state.cursor - 1) };
  if (action === "down") return { ...state, cursor: Math.min(count - 1, state.cursor + 1) };
  return state;
}

if (typeof document !== "undefined") {
  const frame = document.querySelector(".tv-frame");
  const btn = document.getElementById("power-btn");
  if (frame && btn) {
    const title = document.getElementById("screen-title");
    const menu = document.getElementById("screen-menu");
    const cursor = document.getElementById("screen-cursor");
    const power = document.getElementById("ps-power");
    const led = document.querySelector("#ps-led .ps-led");
    const links = [...menu.querySelectorAll("a")];
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let state = { screen: "title", cursor: 0 };

    const point = (i) => cursor.setAttribute("y", links[i].querySelector("text").getAttribute("y"));
    const render = (focus) => {
      const on = state.screen === "menu";
      title.toggleAttribute("hidden", on);
      menu.toggleAttribute("hidden", !on);
      led?.toggleAttribute("data-on", on);
      btn.setAttribute("aria-pressed", String(on));
      if (on) point(state.cursor);
      if (focus) (on ? links[state.cursor] : btn).focus();
    };
    const act = (action, focus = true) => {
      const next = step(state, action, links.length);
      if (next === state) return false;
      state = next;
      render(focus);
      return true;
    };
    // The button travels down a few millimetres and springs back; dx/dy are viewBox units.
    const press = () => {
      if (!power || still.matches) return;
      const { pressDx: dx, pressDy: dy } = frame.dataset;
      power.animate([{ transform: "none" }, { transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 180, easing: "ease-out" });
    };

    btn.hidden = false;
    document.getElementById("tv-hint").hidden = false;
    render(false);
    btn.addEventListener("click", () => { press(); act("power"); });
    const keys = { ArrowUp: "up", ArrowDown: "down", Escape: "escape" };
    menu.addEventListener("keydown", (e) => {
      const i = links.indexOf(document.activeElement);
      if (i >= 0) state = { ...state, cursor: i };
      const action = keys[e.key];
      if (action && !e.ctrlKey && !e.metaKey && !e.altKey && act(action)) e.preventDefault();
    });
    const sync = (e) => {
      const i = links.indexOf(e.target.closest("a"));
      if (i >= 0) { state = { ...state, cursor: i }; point(i); }
    };
    menu.addEventListener("focusin", sync);
    menu.addEventListener("mouseover", sync);
  }
}
