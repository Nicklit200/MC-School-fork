// A code is typed in on keys of our own: the keyboard of the phone breaks the height of the page on an iPhone, and digits are all there is
// to type. root: what it is drawn into, title: what the code is for, lengths: how many digits it may have, ask: looks what it is good for
// and answers { ok, line }, close: it is gone again.
const GLYPH = { back: "M9 5h12v14H9l-7-7Zm3.200 3.400-1.400 1.400L13 12l-2.200 2.200 1.400 1.400 2.200-2.200 2.200 2.200 1.400-1.400L15.800 12 18 9.800l-1.400-1.400-2.200 2.200Z", ok: "M4 12.500 6 10.500l4 4 8-8 2 2-10 10Z", close: "M5 3.500 12 10.500l7-7L20.500 5l-7 7 7 7-1.500 1.500-7-7-7 7L3.500 19l7-7-7-7Z" };
const sign = (k) => '<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="' + GLYPH[k] + '"/></svg>';

export function keypad({ root, title, ask, lengths, close }) {
  const most = Math.max(...lengths), by = most % 3 ? 4 : 3, keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "back", "0", "ok"];
  let code = "", busy = false, gone = false;
  root.innerHTML = '<div class="keypad"><section><h2></h2><p class="digits" role="status"></p><p class="said" role="status"></p></section><div class="keys">' +
    keys.map((k) => '<button type="button" data-key="' + k + '"' + (k === "back" ? ' aria-label="Стереть"' : k === "ok" ? ' aria-label="Готово"' : "") + ">" + (GLYPH[k] ? sign(k) : k) + "</button>").join("") + '</div><button type="button" class="shut" data-key="close" aria-label="Закрыть">' + sign("close") + "</button></div>";
  const all = root.firstChild, said = all.querySelector(".said"), place = all.querySelector(".digits"), ok = all.querySelector('[data-key="ok"]');
  all.querySelector("h2").textContent = title;
  const draw = () => {
    place.innerHTML = Array.from({ length: most / by }, (_, g) => "<span>" + Array.from({ length: by }, (_, i) => { const n = g * by + i; return "<b" + (n === code.length ? ' class="next"' : "") + ">" + (code[n] || "") + "</b>"; }).join("") + "</span>").join("");
    ok.disabled = busy || !lengths.includes(code.length);
    // As long as one length is all there is, nobody has to say that he is ready.
    ok.style.visibility = lengths.length > 1 ? "" : "hidden";
    all.classList.toggle("busy", busy);
  };
  const say = (text, good) => { said.textContent = text; said.classList.toggle("bad", !good); };
  function leave() {
    if (gone) return;
    gone = true;
    window.removeEventListener("keydown", typed, true);
    root.innerHTML = "";
    close?.();
  }
  async function send() {
    busy = true;
    say("Ищу…", true);
    draw();
    let r = null;
    try { r = await ask(code); } catch { /* As good as no answer. */ }
    if (gone) return;
    busy = false;
    say(r?.line || "", r?.ok);
    if (r?.ok) { all.classList.add("found"); return void setTimeout(leave, r.line ? 900 : 250); }
    // Wrong: he begins again, and sees it.
    code = "";
    place.classList.remove("wrong");
    void place.offsetWidth;
    place.classList.add("wrong");
    draw();
  }
  function press(k) {
    if (k === "close") return leave();
    if (busy || all.classList.contains("found")) return;
    if (k === "ok") return lengths.includes(code.length) ? send() : undefined;
    if (k === "back") code = code.slice(0, -1); else if (code.length < most) code += k; else return;
    place.classList.remove("wrong");
    say("", true);
    draw();
    if (code.length === most) send();
  }
  // A digit counts as soon as the finger is down: two thumbs are quicker than any click.
  all.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("[data-key]");
    if (!b || b.disabled || (e.pointerType === "mouse" && e.button)) return;
    e.preventDefault();
    if (b.dataset.key === "close") return;
    b.classList.add("down");
    setTimeout(() => b.classList.remove("down"), 130);
    press(b.dataset.key);
  });
  // What closes it waits for the click, so that the same finger does not press what lies below.
  all.addEventListener("click", (e) => { const b = e.target.closest("[data-key]"); if (b && (b.dataset.key === "close" || !e.detail)) press(b.dataset.key); });
  // At a computer he types on his own keys. The game does not hear them.
  function typed(e) {
    const k = /^\d$/.test(e.key) ? e.key : { Backspace: "back", Enter: "ok", Escape: "close" }[e.key];
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopImmediatePropagation();
    if (!k) return;
    e.preventDefault();
    press(k);
  }
  window.addEventListener("keydown", typed, true);
  draw();
}
