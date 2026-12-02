// Cabinet coin slot: title -> (coin) -> player select. Links are real, so Enter works natively.
export function step(state, action, count) {
  if (!(count > 0)) return state;
  if (action === "coin") return state.screen === "title" ? { screen: "select", cursor: 0 } : state;
  if (action === "escape") return { screen: "title", cursor: 0 };
  if (state.screen !== "select") return state;
  if (action === "up") return { ...state, cursor: Math.max(0, state.cursor - 1) };
  if (action === "down") return { ...state, cursor: Math.min(count - 1, state.cursor + 1) };
  if (action === "enter") return { ...state, follow: state.cursor };
  return state;
}

if (typeof document !== "undefined") {
  const frame = document.querySelector(".cabinet-frame");
  const btn = document.getElementById("coin-btn");
  if (frame && btn) {
    const title = document.getElementById("screen-title");
    const select = document.getElementById("screen-select");
    const cursor = document.getElementById("screen-cursor");
    const coin = document.getElementById("coin");
    const links = [...select.querySelectorAll("a")];
    const d = frame.dataset;
    let state = { screen: "title", cursor: 0 };

    const render = () => {
      const on = state.screen === "select";
      title.toggleAttribute("hidden", on);
      select.toggleAttribute("hidden", !on);
      btn.toggleAttribute("hidden", on);
      if (on) {
        cursor.setAttribute("y", links[state.cursor].firstElementChild.getAttribute("y"));
        links[state.cursor].focus();
      } else btn.focus();
    };
    const act = (action) => {
      const next = step(state, action, links.length);
      if (next === state) return false;
      state = next;
      if (state.follow !== undefined) links[state.follow].dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      else render();
      return true;
    };

    btn.hidden = false;
    btn.addEventListener("click", () => {
      btn.disabled = true;
      const done = () => {
        btn.disabled = false;
        if (coin) coin.setAttribute("visibility", "hidden");
        act("coin");
      };
      if (!coin || matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
      const dx = ((d.dropEndX - d.dropStartX) / 100) * d.viewW;
      const dy = ((d.dropEndY - d.dropStartY) / 100) * d.viewH;
      coin.setAttribute("visibility", "visible");
      coin.animate([{ transform: "translate(0,0)" }, { transform: `translate(${dx}px,${dy}px)` }], { duration: +d.dropMs, easing: "ease-in" }).finished.then(done, done);
    });

    const keys = { ArrowUp: "up", ArrowDown: "down", Escape: "escape", Enter: "enter" };
    select.addEventListener("keydown", (e) => {
      const i = links.indexOf(document.activeElement);
      if (i >= 0) state = { ...state, cursor: i };
      const action = keys[e.key];
      if (action && !e.ctrlKey && !e.metaKey && !e.altKey && act(action)) e.preventDefault();
    });
    const sync = (e) => {
      const i = links.indexOf(e.target.closest("a"));
      if (i >= 0) { state = { ...state, cursor: i }; cursor.setAttribute("y", links[i].firstElementChild.getAttribute("y")); }
    };
    select.addEventListener("focusin", sync);
    select.addEventListener("mouseover", sync);
  }
}
