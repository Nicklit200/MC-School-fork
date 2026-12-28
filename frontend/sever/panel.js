import {
  notes,
  damage,
  durability,
  recipes,
  chapters,
  organize,
  syncSlots,
  move,
  split,
} from "./survival.js";

const images = [
  "axe",
  "pick",
  "spear",
  "armor",
  "tree",
  "stone",
  "scrap",
  "berry",
  "med",
  "cache",
  "bench",
  "radio",
  "floor",
  "wall",
  "bandage",
  "bag",
];
const art = (k) => {
  const n = images.indexOf(k);
  return (
    '<i class="art" style="background-position:' +
    ((n % 4) * 100) / 3 +
    "% " +
    (Math.floor(n / 4) * 100) / 3 +
    '%"></i>'
  );
};
const $ = (id) => document.getElementById(id);
const tabs = {
  bag: "Рюкзак",
  craft: "Крафт",
  build: "Стройка",
  journal: "Журнал",
  map: "Карта",
};
const action = (id, label, style = "", disabled = false) =>
  '<button data-do="' +
  id +
  '" class="' +
  style +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  label +
  "</button>";

export function createPanel({
  s,
  names,
  zones,
  has,
  level,
  max,
  save,
  refresh,
  close,
  pause,
  craft,
  travel,
  portrait,
  heal,
}) {
  let mode,
    selected = 0,
    blueprint,
    inspected = 0,
    moving = false;
  const panel = $("panel"),
    inv = s.inv;
  const cell = (content, label, op, on = false) =>
    '<button aria-label="' +
    label +
    '" class="cell ' +
    (on ? "chosen" : "") +
    '" data-do="' +
    op +
    '">' +
    content +
    "</button>";
  function durabilityBar(k) {
    return durability[k]
      ? '<em class="life"><i style="width:' +
          (100 * s.wear[k]) / durability[k] +
          '%"></i></em>'
      : "";
  }
  function gear(k) {
    return k === "armor" ? s.vest : s.hand === k;
  }
  function backpack() {
    syncSlots(s);
    const slots = s.slots,
      entry = slots[selected],
      k = entry?.k;
    const equipped = [
      [s.hand, "Оружие"],
      [s.vest ? "armor" : null, "Броня"],
      [inv.med ? "med" : null, "Лечение"],
    ];
    const gearSlots = equipped
      .map(
        ([t, label]) =>
          "<div>" +
          cell(
            t ? art(t) + durabilityBar(t) : "<span>＋</span>",
            label,
            "gear-" + (t || label),
          ) +
          "<small>" +
          label +
          "</small></div>",
      )
      .join("");
    const cells = slots
      .map((item, i) => {
        if (!item) return cell("", "Свободно", "slot-" + i);
        const { k, n } = item;
        return cell(
          art(k) +
            (gear(k) ? '<span class="equipped">✓</span>' : "") +
            (durability[k]
              ? durabilityBar(k)
              : damage[k] || k === "armor"
                ? ""
                : '<b class="qty">' + n + "</b>"),
          names[k] + " × " + n,
          "slot-" + i,
          i === selected,
        );
      })
      .join("");
    let detail = "";
    if (k) {
      let button = "";
      if (damage[k] || k === "armor")
        button = action(
          "equip",
          gear(k) ? "Снять" : k === "armor" ? "Надеть" : "Взять в руки",
          "cta",
        );
      else if (k === "med" || k === "berry")
        button = action(
          "use",
          k === "med" ? "Лечиться" : "Съесть",
          "cta",
          s.hp >= max(),
        );
      else button = action("make", "К рецептам", "cta");
      const stats = [
        damage[k] ? damage[k] + " урона" : "",
        durability[k] ? "Ресурс " + s.wear[k] + " / " + durability[k] : "",
        k === "armor" ? "Защита 50%" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      detail =
        '<div class="detail-title">' +
        art(k) +
        "<div><h2>" +
        names[k] +
        "</h2><small>" +
        (stats || "В рюкзаке × " + inv[k]) +
        "</small></div></div>" +
        "<p>" +
        (moving
          ? "Выберите ячейку для переноса или объедините две стопки."
          : notes[k]) +
        "</p>" +
        '<div class="actions">' +
        (moving
          ? action("move", "Отменить перенос", "cta")
          : button +
            '<div class="sub">' +
            action("move", "Перенести") +
            action(
              "split",
              "Разделить",
              "",
              entry.n < 2 || !slots.includes(null),
            ) +
            "</div>") +
        "</div>";
    }
    const stats =
      '<div class="fighter"><div class="row"><strong>УР. ' +
      level() +
      "</strong><span>♥ " +
      Math.ceil(s.hp) +
      " / " +
      max() +
      '</span></div><div class="model"></div><div class="combat"><span>Урон <b>' +
      (damage[s.hand] || 9) +
      "</b></span><span>Броня <b>" +
      (s.vest ? 50 : 0) +
      '%</b></span></div><div class="equipment">' +
      gearSlots +
      "</div></div>";
    return (
      '<div class="pack">' +
      stats +
      '<section class="storage"><header><strong>Содержимое · ' +
      slots.filter(Boolean).length +
      " / " +
      slots.length +
      "</strong>" +
      action("sort", "Собрать стопки", "thin") +
      '</header><div class="cells">' +
      cells +
      "</div><footer><span>Убито зомби · " +
      s.kills +
      "</span><span>Опыт · " +
      (s.xp % 60) +
      ' / 60</span></footer></section><aside class="detail">' +
      (detail ||
        "<h2>Выберите предмет</h2><p>Коснитесь значка, чтобы осмотреть вещь.</p>") +
      "</aside></div>"
    );
  }
  function blueprints() {
    const build = mode === "build";
    const list = build
      ? ["bench", "radio", "wall", "floor"]
      : ["pick", "spear", "armor", "med", "axe"];
    if (!list.includes(blueprint)) blueprint = list[0];
    const done = (t) =>
      !["med", "wall", "floor"].includes(t) && (inv[t] || has(t));
    const lock = (t) => ["armor", "radio"].includes(t) && !has("bench");
    const rows = list
      .map((t) =>
        action(
          "recipe-" + t,
          art(t) +
            "<span>" +
            names[t] +
            "</span><small>" +
            (done(t)
              ? "Готово"
              : lock(t)
                ? "Верстак"
                : Object.entries(recipes[t][0]).every(([k, n]) => n <= inv[k])
                  ? "Доступно"
                  : "") +
            "</small>",
          blueprint === t ? "active" : "",
        ),
      )
      .join("");
    const t = blueprint,
      [cost, note] = recipes[t];
    const mats = Object.entries(cost)
      .map(
        ([k, n]) =>
          '<div class="mat">' +
          art(k) +
          "<span>" +
          names[k] +
          '</span><strong class="' +
          (n > inv[k] ? "missing" : "") +
          '">' +
          inv[k] +
          " / " +
          n +
          "</strong></div>",
      )
      .join("");
    const inCamp = build && s.zone;
    return (
      '<div class="crafting"><section class="recipe-list">' +
      rows +
      '</section><section class="blueprint"><div class="recipe-top">' +
      art(t) +
      "<div><h2>" +
      names[t] +
      "</h2><p>" +
      note +
      '</p></div></div><div class="materials">' +
      mats +
      "</div>" +
      (inCamp
        ? action("tab-map", "Вернуться на базу через карту", "cta")
        : action(
            "create",
            done(t)
              ? "Уже есть"
              : lock(t)
                ? "Нужен верстак"
                : build
                  ? "Разместить"
                  : "Создать",
            "cta",
            done(t) || lock(t),
          )) +
      "</section></div>"
    );
  }
  function journal() {
    const all = chapters(s);
    let at = all.findIndex((ch) => ch.tasks.some((task) => !task.done));
    if (at < 0) at = all.length;
    const ch = all[inspected],
      current = ch.tasks.find((t) => !t.done);
    const list = all
      .map((c, i) =>
        action(
          "chapter-" + i,
          "<b>" +
            (c.tasks.every((t) => t.done) ? "✓" : "0" + (i + 1)) +
            "</b>" +
            c.title +
            (at === i ? "<small>Сейчас</small>" : ""),
          i === inspected ? "active" : "",
        ),
      )
      .join("");
    const desc =
      s.story.won && inspected === 4
        ? "«Бухта, слышим вас! Идём к берегу». Катер нашёл лагерь по сигналу. Выжившие в безопасности. Теперь можно свободно исследовать район."
        : ch.story;
    return (
      '<div class="crafting journal"><section class="recipe-list">' +
      list +
      '</section><section class="blueprint"><small>' +
      (s.story.won
        ? "КАМПАНИЯ ПРОЙДЕНА"
        : "ГЛАВА 0" + (inspected + 1) + " / 05") +
      "</small><h2>" +
      ch.title +
      "</h2><p>" +
      desc +
      '</p><div class="tasks">' +
      ch.tasks
        .map(
          (t) =>
            '<div class="' +
            (t.done ? "ok" : "") +
            '">' +
            (t.done ? "✓" : "◇") +
            "　" +
            t.text +
            "</div>",
        )
        .join("") +
      "</div>" +
      action(
        "next",
        current?.link === "map"
          ? "Открыть карту"
          : current?.link
            ? "К рецепту"
            : "Продолжить",
        "cta",
      ) +
      "</section></div>"
    );
  }
  function district() {
    const places = [
      ["База", "Костёр, палатка и верстак", "bag"],
      ["Легко", "Сосны и ягоды", "tree"],
      ["Средне", "Камень и железные жилы", "scrap"],
      ["Опасно", "Платы и Смотритель", "cache"],
    ];
    return (
      '<div class="district">' +
      places
        .map(([risk, desc, pic], i) =>
          action(
            "zone-" + i,
            "<small>" +
              risk +
              "</small>" +
              art(pic) +
              "<strong>" +
              zones[i] +
              "</strong><span>" +
              desc +
              "</span><b>" +
              (i === s.zone ? "Вы здесь" : "Перейти →") +
              "</b>",
            i === s.zone ? "here" : "",
          ),
        )
        .join("") +
      '</div><p class="map-note">' +
      (s.wave
        ? "Сначала защитите лагерь."
        : "Переход бесплатный. При возвращении ресурсы и зомби появятся снова. База сохранится.") +
      "</p>"
    );
  }
  function render() {
    panel.classList.add("console");
    const nav = Object.entries(tabs)
      .map(([id, title]) =>
        action("tab-" + id, title, id === mode ? "active" : ""),
      )
      .join("");
    panel.innerHTML =
      "<nav>" +
      nav +
      action("close", "✕", "exit") +
      '</nav><div class="pane">' +
      (mode === "bag"
        ? backpack()
        : mode === "journal"
          ? journal()
          : mode === "map"
            ? district()
            : blueprints()) +
      "</div>";
    if (mode === "bag") portrait(panel.querySelector(".model"));
    panel.onclick = handle;
    panel.scrollTop = 0;
  }
  function open(id, choice) {
    pause();
    $("overlay").hidden = false;
    mode = id;
    moving = false;
    if (id === "journal") {
      const all = chapters(s),
        i = all.findIndex((c) => c.tasks.some((t) => !t.done));
      inspected = i < 0 ? 4 : i;
    }
    if (id === "bag") {
      syncSlots(s);
      selected = s.slots.findIndex((o) => o?.k === s.hand && o);
      if (selected < 0) selected = s.slots.findIndex(Boolean);
    }
    blueprint = choice;
    render();
  }
  function handle(e) {
    const op = e.target.closest("[data-do]")?.dataset.do;
    if (!op) return;
    const [cmd, arg] = op.split("-");
    const k = s.slots[selected]?.k;
    if (cmd === "close") return close();
    if (cmd === "tab") return open(arg);
    if (cmd === "zone") return travel(Number(arg));
    if (cmd === "chapter") inspected = Number(arg);
    if (cmd === "next") {
      const link = chapters(s)[inspected].tasks.find((t) => !t.done)?.link;
      if (!link) return close();
      return link === "map"
        ? open("map")
        : open(["radio", "bench"].includes(link) ? "build" : "craft", link);
    }
    if (cmd === "recipe") blueprint = arg;
    if (cmd === "create") {
      if (!craft(blueprint)) return;
    }
    if (cmd === "gear") {
      if (arg === "Броня") return open("craft", "armor");
      if (arg === "Лечение") return open("craft", "med");
      if (arg === "Оружие") return open("craft", "spear");
      selected = s.slots.findIndex((o) => o?.k === arg);
      moving = false;
    }
    if (cmd === "move") moving = !moving;
    if (cmd === "sort") {
      organize(s);
      selected = 0;
      moving = false;
    }
    if (cmd === "slot") {
      const i = Number(arg);
      if (moving && k) move(s, selected, i);
      if (s.slots[i]) selected = i;
      moving = false;
    }
    if (cmd === "equip") {
      if (k === "armor") s.vest = !s.vest;
      else s.hand = s.hand === k ? null : k;
    }
    if (cmd === "use") {
      if (k === "berry" && inv.berry > 0 && s.hp < max()) {
        --inv.berry;
        s.hp = Math.min(max(), s.hp + 10);
      } else if (k === "med") heal();
    }
    if (cmd === "make") {
      const choice = Object.keys(recipes).find(
        (t) => recipes[t][0][k] && (!inv[t] || t === "med") && !has(t),
      );
      const build =
        ["bench", "radio", "floor", "wall"].includes(choice) || k === "cache";
      return open(build ? "build" : "craft", choice);
    }
    if (cmd === "split") split(s, selected);
    refresh();
    save();
    if (mode === "bag" && !s.slots[selected])
      selected = s.slots.findIndex(Boolean);
    render();
  }
  let drag;
  function endDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const { ghost, from } = drag;
    drag = null;
    if (!ghost) return;
    ghost.remove();
    if (event.type !== "pointerup") return;
    const drop = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest("[data-do]");
    const [where, arg] = drop?.dataset.do?.split("-") || [];
    const item = s.slots[from];
    if (!item || mode !== "bag") return;
    if (where === "slot") {
      move(s, from, Number(arg));
      selected = Number(arg);
    } else if (where === "gear") {
      if (damage[item.k]) s.hand = item.k;
      if (item.k === "armor") s.vest = true;
      selected = from;
    }
    moving = false;
    save();
    refresh();
    render();
  }
  panel.addEventListener("pointerdown", (e) => {
    if (mode !== "bag" || e.button !== 0 || drag || moving) return;
    const cell = e.target.closest(".cells .cell");
    if (!cell) return;
    const from = Number(cell.dataset.do.split("-")[1]);
    if (!s.slots[from]) return;
    cell.setPointerCapture(e.pointerId);
    drag = { from, id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  panel.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      const item = s.slots[drag.from];
      if (!item) return;
      drag.ghost = document.createElement("div");
      drag.ghost.className = "dragging";
      drag.ghost.innerHTML = art(item.k);
      panel.append(drag.ghost);
    }
    drag.ghost.style.left = e.clientX + "px";
    drag.ghost.style.top = e.clientY + "px";
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    panel.addEventListener(name, endDrag);
  return open;
}
