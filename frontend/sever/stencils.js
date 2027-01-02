// Words as the army paints them: through a sheet of tin, white here and in any colour on the wall. And a few signs without
// words. They are painted when the pictures of the big places are loaded, and lie in a picture of their own, see batch.js.
export const SHEET = [1024, 576];
const ROW = 58, WORD = {
  gateway: "ШЛЮЗ", guard: "КАРАУЛ", showers: "ДУШЕВЫЕ", diesel: "ДИЗЕЛЬНАЯ", pumps: "НАСОСНАЯ", hoist: "ПОДЪЁМНИК", store: "СКЛАД",
  quarters: "ЖИЛОЙ УРОВЕНЬ", canteen: "СТОЛОВАЯ", rations: "ПРОДСКЛАД", barracks: "КАЗАРМА", sickbay: "МЕДПУНКТ", laundry2: "ПРАЧЕЧНАЯ", cinema: "КИНОЗАЛ", armoury: "ОРУЖЕЙНАЯ",
  command: "КОМАНДНЫЙ ПУНКТ", signals: "СВЯЗЬ", servers: "СЕРВЕРНАЯ", labor: "ЛАБОРАТОРИЯ", vault: "ХРАНИЛИЩЕ", office: "КОМЕНДАНТ", hoist2: "ЛИФТ", object12: "ОБЪЕКТ 12", mines: "МИНЫ", halt: "СТОЙ", relief: "СМЕНА", level1: "-1", level2: "-2", level3: "-3", out: "ВЫХОД",
};
// So wide a letter is, as a part of the height of its row.
const wide = (c) => (/[ШЖМЫЮФЩ]/.test(c) ? 0.78 : /[ -]/.test(c) ? 0.36 : /[1ГТ]/.test(c) ? 0.54 : 0.62);
export const STENCILS = {};
const lines = [];
{
  let x = 4, y = 4;
  for (const [name, text] of Object.entries(WORD)) {
    const w = Math.ceil([...text].reduce((a, c) => a + wide(c), 0) * (ROW - 12)) + 14;
    if (x + w > SHEET[0] - 4) { x = 4; y += ROW; }
    STENCILS[name] = [x, y, w, ROW - 8];
    lines.push([text, x, y, w]);
    x += w + 8;
  }
}
// Signs without words, each in a square of its own at the foot of the sheet.
const S = 92, { PI, sin, cos } = Math, star = (c, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * PI) / 5 - PI / 2, q = i % 2 ? r * 0.4 : r; c.lineTo(cos(a) * q, sin(a) * q); } c.fill(); };
const SIGNS = {
  trefoil(c) { c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); for (let i = 0; i < 3; i++) { const a = (i * 2 * PI) / 3 - PI / 2; c.beginPath(); c.arc(0, 0, 40, a - 0.52, a + 0.52); c.arc(0, 0, 13, a + 0.52, a - 0.52, true); c.fill(); } },
  bolt2(c) { c.beginPath(); for (const [x, y] of [[8, -42], [-22, 6], [-3, 6], [-10, 42], [22, -10], [3, -10]]) c.lineTo(x, y); c.fill(); },
  skull(c) { c.beginPath(); c.arc(0, -8, 30, 0, 7); c.fill(); c.fillRect(-17, 14, 34, 22); c.globalCompositeOperation = "destination-out"; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 12, -7, 8, 0, 7); c.fill(); c.fillRect(s * 6 - 1.5, 22, 3, 14); } c.beginPath(); c.moveTo(0, 2); c.lineTo(-5, 11); c.lineTo(5, 11); c.fill(); },
  star5(c) { star(c, 42); },
  arrow2(c) { c.fillRect(-9, -8, 18, 48); c.beginPath(); c.moveTo(0, -42); c.lineTo(30, -4); c.lineTo(-30, -4); c.fill(); },
  // A soft round light on the floor.
  glow(c) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 45); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(-45, -45, 90, 90); },
  puddle(c) { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * 2 * PI, r = 36 + 6 * sin(a * 3 + 1) + 4 * sin(a * 5); c.lineTo(cos(a) * r, sin(a) * r); } c.fill(); },
};
Object.keys(SIGNS).forEach((name, i) => { STENCILS[name] = [4 + i * (S + 6), SHEET[1] - S - 4, S, S]; });
export function letter(c) {
  // Not quite nothing: where the edges are soft the white has to go on.
  c.fillStyle = "rgba(255,255,255,.012)";
  c.fillRect(0, 0, ...SHEET);
  c.textBaseline = "middle";
  c.textAlign = "center";
  c.font = "900 " + (ROW - 14) + "px 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif";
  for (const [text, x, y, w] of lines) {
    let at = x + 7;
    for (const l of text) {
      const q = wide(l) * (ROW - 12), mid = at + q / 2;
      c.fillStyle = "#fff";
      if (l !== " ") c.fillText(l, mid, y + (ROW - 8) / 2 + 2, q * 0.94);
      // Bridges hold the inside of the letters, as in every sheet of tin.
      if (/[ОСАДРВБЯЮФЗЭЬЪЁЕ2368]/.test(l)) { c.save(); c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000"; c.fillRect(mid - 1.6, y, 3.2, ROW - 8); c.restore(); }
      at += q;
    }
  }
  for (const [name, draw] of Object.entries(SIGNS)) {
    const [x, y, w, h] = STENCILS[name];
    c.save(); c.translate(x + w / 2, y + h / 2); c.fillStyle = "#fff"; draw(c); c.restore();
  }
}
