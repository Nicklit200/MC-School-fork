// A keypad of the game's own for codes. The keyboard of the phone would push the page up, and on an iPhone it stays crooked afterwards.
// ask(code) gives { ok, line }: whether it was right, and one short line about it. lengths: so many digits a code has. With the last one
// it is asked by itself, a shorter one of several is sent with the tick. close(ok): it has gone again.
const SIGN = (path) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
const AWAY = SIGN("M6 6 18 18M18 6 6 18"), BACK = SIGN("M9.500 6h11v12h-11L4 12ZM12.500 9.500l5 5M17.500 9.500l-5 5"), TICK = SIGN("M5 12.500 10 17.500 19 7.500");

export function keypad({ root = document.body, title = "Введите код", ask, lengths = [8], close = () => {} }) {
  const most = Math.max(...lengths), group = most % 3 ? 4 : 3, pad = document.createElement("div");
  const key = (k, face, label) => '<button type="button" data-key="' + k + '"' + (label ? ' aria-label="' + label + '"' : "") + ">" + face + "</button>";
  pad.id = "keypad";
  pad.setAttribute("role", "dialog");
  pad.setAttribute("aria-label", title);
  pad.innerHTML = '<div class="code"><h2>' + title + '</h2><div class="cells">' + Array.from({ length: most }, (_, i) => (i % group ? "" : (i ? "</span>" : "") + "<span>") + "<i></i>").join("") + '</span></div><p role="status"></p></div>' +
    '<div class="keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => key(n, n)).join("") + key("ok", TICK, "Готово") + key(0, 0) + key("back", BACK, "Стереть") + "</div>" + key("away", AWAY, "Закрыть");
  const cells = [...pad.querySelectorAll("i")], line = pad.querySelector("p"), tick = pad.querySelector('[data-key="ok"]');
  let code = "", busy = false, gone = false;
  function show() {
    cells.forEach((e, i) => { e.textContent = code[i] || ""; e.className = i === code.length && !busy ? "on" : ""; });
    // Only where a shorter code is possible as well he has to say that it is finished.
    tick.style.visibility = lengths.length > 1 && lengths.includes(code.length) ? "" : "hidden";
    pad.classList.toggle("busy", busy);
  }
  function shut(ok = false) {
    if (gone) return;
    gone = true;
    removeEventListener("keydown", typed, true);
    pad.remove();
    close(ok);
  }
  async function send() {
    busy = true;
    line.textContent = "";
    pad.classList.remove("wrong");
    show();
    let said;
    try { said = await ask(code); } catch { said = null; }
    if (gone) return;
    line.textContent = said?.line || (said?.ok ? "" : "Не получилось. Попробуйте ещё раз");
    if (said?.ok) { pad.classList.add("right"); return void setTimeout(shut, 900, true); }
    busy = false;
    code = "";
    show();
    pad.classList.add("wrong");
  }
  function press(k) {
    if (k === "away") return shut();
    if (busy) return;
    if (k === "ok") return lengths.includes(code.length) ? void send() : undefined;
    if (k === "back") code = code.slice(0, -1);
    else if (code.length < most) { code += k; line.textContent = ""; pad.classList.remove("wrong"); }
    show();
    if (code.length === most && k !== "back") send();
  }
  // At once with the finger, not when it is lifted: who types fast loses nothing.
  pad.addEventListener("pointerdown", (e) => { const b = e.target.closest?.("[data-key]"); e.preventDefault(); if (b) press(b.dataset.key); });
  // Whoever gets to a key without a finger.
  pad.addEventListener("click", (e) => { const b = e.target.closest?.("[data-key]"); if (b && !e.detail) press(b.dataset.key); });
  pad.addEventListener("touchend", (e) => e.cancelable && e.preventDefault(), { passive: false });
  function typed(e) {
    const k = /^\d$/.test(e.key) ? e.key : { Backspace: "back", Enter: "ok", Escape: "away" }[e.key];
    e.stopPropagation();
    if (!k) return;
    e.preventDefault();
    press(k);
  }
  addEventListener("keydown", typed, true);
  root.append(pad);
  show();
  return shut;
}

// One button in the settings for every code there is. Whoever understands one of so many digits stands here with his ask(code); while
// nobody does there is no button.
export const takers = new Map();
export const enter = (close) => keypad({ lengths: [...takers.keys()], ask: (code) => takers.get(code.length)(code), close });
