import * as T from "three";
import { ITEMS, BUFFS, RECIPES, BUILDS, SKILLS, madeAt, makesAt, isTree, FOES, ZONES, NODES, CHAPTERS, STEPS, SHEET, FOLK, SPOT, HEAVY, SAFES, REGROW } from "./data.js";
import { restore, outdated, fresh, hasOne, equip, isCure, remedy, balmAt, give, count, take, missing, guard, buffed, feast, lasts, level, maxHp, cureOf, findTool, wearOut, progress, howFar, current, note, advance, afterDeath, put, slotCount, pour, make, sumOf, built, isFort, fortHp, rank, points, canLearn, effort, spend, errand, hereOf, errands, raise, KIN, staffed, nextLevel, gone, leaves, regrow, replaced, alone, voiced } from "./inventory.js";
import { survivor, human, FACES, infected, beast, pose, item, dispose, textures, sidle } from "./models.js";
import { createWorld, prepare, lootFor } from "./world.js";
import { createPanel } from "./panel.js";
import { createBase } from "./basewin.js";
import { createGrowth } from "./growth.js";
import { createScaffold } from "./scaffold.js";
import * as site from "./site.js";
import * as pins from "./pins.js";
import { PARTS, aimOf, erect, fence as palings, fix as mendOne, fixOf, homeOf, mendAll, next as nextOf, partOf, plant, riseOf, levelOf as rankOf } from "./estate.js";
import { createAlly, seasoned } from "./ally.js";
import { createMoment } from "./moment.js";
import { build, titleOf } from "./yard.js";
import { glyph, MARKS, sign } from "./icons.js";
import { arm, isArm } from "./gunparts.js";
import { shine } from "./gunmetal.js";
import { KITS } from "./kits.js";
import { gradeOf, rareOf } from "./rarity.js";
import { ROADS, RUN, cleared, firstLock, isRun, lockOf, opensWith, leg, trip } from "./roads.js";
import { BACK, NEWS, TIGHT, WHY, awaits, busyAt, came, carried, depart, grounded, isBeyond, isFar, lack, mount, mountOf, oiled, owed, takeOf } from "./cycle.js";
import { PAINTS, ROAR, TITLE as LOUD, chore, dents, hang, mend as steelIt, paint, runs, shape, towed } from "./grom.js";
import { LIE } from "./wheels.js";
import { SMALL } from "./nodes.js";
import { FROM } from "./data.js";
import { createParts } from "./parts.js";
import { lighten } from "./pack.js";
import { createDropped } from "./dropped.js";
import { createBackpack } from "./backpack.js";
import * as stray from "./fallen.js";
import { createWear, endOf, harm, ragged, soundOf, tear, toneOf } from "./wear.js";
import * as attire from "./sets.js";
import { PAUSE, bestGun, broke, calm, isGun, low, num, rateOf, roadSure, salvage, shotsOf, spareGun, sureOf, wanted } from "./guns.js";
import { bare as plainOf, isMod, jammed, lasts as jams, loadOf, looks, specOf } from "./gunmods.js";
import { LONG, createBeam, SEEN as GLARE } from "./gunbeam.js";
import "./gunsound.js";
import { cutFree, cuts } from "./knives.js";
import { createRunner } from "./runner.js";
import { loadArt } from "./batch.js";
import { wake, play, setVolume, setMood, setDanger } from "./sound.js";
import * as pit from "./campfire.js";
import { TALK, WORDS, calling, draw, shift, form, guest, heard, line, lives, met, nameOf, open as led, rested, signal as sounded, spotOf, waits } from "./people.js";
import { PLANS, chance as printIn, knows as drawn, learn, seek } from "./prints.js";
import { income, presents } from "./income.js";
import { CROPS } from "./field.js";
import { boxAt, haul } from "./mine.js";
import { label as mineLine, tale, until } from "./cart.js";
import { blow, createGlints } from "./titan.js";
import { BROUGHT, LEFT, card as verdict, fogged } from "./doom.js";
import { arrange, attempt, bounty, bring, grant, isLoot, knows, lacking, pack, produce, room, spoils, stow, tally, taught, times as fold, used as taken, where as stayed, wider, pluck } from "./stock.js";
import { createSpit } from "./flames.js";
import { createLife } from "./life.js";
import { createSettle } from "./settle.js";
import { createPlots } from "./plots.js";
import { ROLL, covered, pairs, somersault, upright } from "./roll.js";
import { leftOf, rollCost, spared, tire, weak } from "./inventory.js";
import * as skill from "./skills.js";
import { createPuffs } from "./puffs.js";
import { createViews } from "./manor.js";
import { createMapView } from "./mapview.js";
import { soil } from "./models.js";
import { createBubble, long } from "./bubble.js";
import { BRIEF, createDoing, shareOf } from "./doing.js";
import { createInvite } from "./invite.js";
import { said } from "./plans.js";
import { roomy } from "./estate.js";
import { flank, createSigns, heavy, leadOf, reach, stage, tempo, threaten, quick, windOf } from "./blows.js";
import * as quiet from "./stealth.js";
import { createWary } from "./wary.js";
import { createFerry } from "./ferry.js";
import { bladeIn, createPower, powered, handOver } from "./power.js";
import { EAR, createDen } from "./den.js";
import { createKnocks } from "./knocker.js";
import { told, needs } from "./knock.js";
import { createCombine } from "./combine.js";
import { createPatrol } from "./patrol.js";
import { lurk } from "./lurk.js";
import { hasTrunk, berthOf } from "./bay.js";
import { createWorkshop } from "./workshop.js";
import { createTable } from "./tabletop.js";
import { createGunshop } from "./gunshop.js";
import { canCare, gunAt as lying, guns as gunsOf, waiting } from "./gunwork.js";
import { counted, did, has as tabled, knownLine, mastered as knowsHow, readyLine, shotsFor, showOf, wearFor } from "./table.js";
import { createHandiwork } from "./handiwork.js";
import { createCrafts } from "./crafts.js";
import * as rig from "./rig.js";
import { createRig } from "./rigview.js";
import { createStands } from "./rigstand.js";
import { sheet as paperOf } from "./blueprint.js";
import { createFounding } from "./founding.js";
import { createOrders } from "./orders.js";
import { isBig as isHouse } from "./halls.js";
import { stir } from "./fittings.js";
import * as works from "./works.js";
import { ARRIVE, DOOR, RECOVER } from "./plot.js";
import * as labor from "./labor.js";
import { HIGH, createToil } from "./toil.js";
import { createKinds } from "./kinds.js";
import { armed, mouthOf, taken7, yields7 } from "./sentrybody.js";
import { createSiege } from "./siegers.js";
import { createCars, spot as beside2 } from "./cars.js";
import { createStrip } from "./stripview.js";
import { createSitting } from "./sitting.js";
import { createSaddle } from "./saddle.js";
import * as gear from "./outfit.js";
import { createTurntable, ridden } from "./turntable.js";
import { both as twoHanded, garment, hands as grasp, jolt, stand as relax } from "./people3d.js";
import { createGleam, createJolt, slam } from "./gleam.js";
import { createGrain } from "./grain.js";
import { sparely } from "./spare.js";
import { blowOf, fight, landed, landsAt, leave, lookOf, stopOf } from "./melee.js";
import { bleeds, falls, onFours, passes, reel, thrown } from "./reel.js";
import { armsSoft, keep, lookSoft, takeover, trunkSoft } from "./takeover.js";
import { living } from "./folk3d.js";
import { kitOut, reveal, wields } from "./gearup.js";
import { createGunplay, shows } from "./gunplay.js";
import { SETTLE, fillOf, his, magOf, shotsIn } from "./magazine.js";
import { HANDS, bladeOf, bladePlace, buttons, fights, fitted, front, freeFor, grips, gunOf, gunPlace, handFor, inHands, longGun } from "./inhand.js";
import { car, twin } from "./car.js";
import { follow } from "./parking.js";
import { createCircuits } from "./circuits.js";
import { WONDER, noted, carries, fallen } from "./haul.js";
import { isWild, placeOf as pointOf, setOut, titleOf as woodOf, wake as wakeWild } from "./wild.js";
import { KINDS as HAPPENED, createHappening } from "./events.js";
import { createRadio } from "./radio.js";

import { BEFORE, KEY, LAST, OLD, TRIP } from "./saves.js";
import { cloud } from "./cloud.js";
import { createCloudwin } from "./cloudwin.js";
import { PICTURES } from "./data.js";
import { isBlade } from "./blades.js";

const $ = (id) => document.getElementById(id);
const YAW = 0.62, COS = Math.cos(YAW), SIN = Math.sin(YAW);
let storage = true, s, anew = false;
// He asked to begin again: the game he had is kept beside the new one, and this happens only once. The new one has a name of its own:
// a page that is still open somewhere in the version before writes its game down every few seconds, and not over this one.
try {
  const mine = localStorage.getItem(KEY), raw = mine ?? localStorage.getItem(LAST);
  if (raw && !outdated(raw)) { if (mine === null) localStorage.setItem(KEY, raw); }
  else if (raw) {
    const clear = () => { for (const k of [KEY, LAST, OLD]) localStorage.removeItem(k); };
    // Without room for two of them it takes the place of the one that goes.
    try { localStorage.setItem(BEFORE, raw); } catch { clear(); try { localStorage.setItem(BEFORE, raw); } catch { /* No room at all. */ } }
    clear();
    // A trip the page was loaded again for belonged to the old game.
    sessionStorage.removeItem(TRIP);
    cloud.reset(raw);
    anew = true;
  }
} catch { /* Storage may be blocked. */ }
// The game as it was before its yard became one house is kept once, in case something of it is missed. Without room there is no copy.
try { const raw = localStorage.getItem(KEY); if (raw && !raw.includes('"estate":{') && !localStorage.getItem(KEY + ".yard")) localStorage.setItem(KEY + ".yard", raw); } catch { /* No room, or storage is blocked. */ }
// handed: it has come from the server, and the browser had no room for it, see cloud.js. began: the text this game begins with.
let began = null;
try { began = cloud.handed ?? localStorage.getItem(KEY); s = restore(began, localStorage.getItem(OLD)); } catch { storage = false; began = cloud.handed; s = began ? restore(began) : fresh(); }
// Who sits where: drawn once in every game, and written down with it.
s.cast = draw(s);
let wiped = false;
// The shelf that is open belongs to the save as well: the page may go away at any time.
let shelf = null;
function save() {
  if (wiped) return;
  if (shelf) world.place.remember(shelf.f, shelf.mine());
  storage = cloud.save(s);
}
setVolume(s.sound);

// Renderer, camera and light.
const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
document.body.prepend(R.domElement);
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
R.toneMapping = T.ACESFilmicToneMapping;
R.toneMappingExposure = 1.05;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 90), sun = new T.DirectionalLight(0xffffff, 3), sky = new T.HemisphereLight(0xffffff, 0x888888, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 70 });
sun.shadow.normalBias = 0.035;
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target, sky);
scene.fog = new T.Fog(0, 20, 40);
const grain = createGrain(devicePixelRatio, () => resize());
function resize() {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  R.setPixelRatio(grain.ratio);
  R.setSize(innerWidth, innerHeight);
}
window.addEventListener("resize", resize);
resize();

// Icons and portraits are rendered from the same models as the world.
const studio = new T.Scene(), studioCam = new T.PerspectiveCamera(24, 1, 0.1, 30), key = new T.DirectionalLight(0xfff0dc, 3.4), rimLight = new T.DirectionalLight(0x7fd6cc, 2.2);
key.position.set(-3, 4, 5);
rimLight.position.set(4, 2, -4);
const air = new T.HemisphereLight(0xdfe8f5, 0x6b6257, 1.7);
studio.add(key, rimLight, air);
function shoot(object, canvas, w, h, frame) {
  studio.add(object);
  studioCam.aspect = w / h;
  frame();
  studioCam.updateProjectionMatrix();
  const old = R.getPixelRatio(), H = innerHeight;
  // Large requests shrink to what the drawing buffer can hold.
  const k = Math.min(1, innerWidth * old / w, H * old / h), pw = Math.floor(w * k), ph = Math.floor(h * k);
  R.setViewport(0, 0, pw / old, ph / old);
  R.setScissor(0, 0, pw / old, ph / old);
  R.setScissorTest(true);
  R.setClearColor(0, 0);
  R.shadowMap.autoUpdate = false;
  R.clear();
  R.render(studio, studioCam);
  R.shadowMap.autoUpdate = true;
  canvas.width = pw;
  canvas.height = ph;
  canvas.getContext("2d").drawImage(R.domElement, 0, R.domElement.height - ph, pw, ph, 0, 0, pw, ph);
  R.setScissorTest(false);
  R.setViewport(0, 0, innerWidth, innerHeight);
  studio.remove(object);
}
// The house, the pump and the faces, see manor.js.
const views = createViews(shoot, studioCam);
// How the car would look with one thing more on it, or in another colour.
function dressed(how, k) {
  const o = shape(s);
  if (how === "tone") { const p = PAINTS[k]; return { ...o, hex: p.hex, ink: p.ink }; }
  return { ...o, kit: { ...o.kit, ...(k === "rack" ? { rack: true, lamps: true } : k === "turbo" ? { pipes: true } : { [k]: true }) } };
}
// Its pictures are taken anew as soon as something has been done to it, and that of the motorcycle as well.
const repose = () => { for (const k of Object.keys(iconCache)) if (/^(grom$|with-|tone-|moto$)/.test(k)) delete iconCache[k]; };
// What he makes at the table is shown as it lies there when it is ready, a little tilted: tools across the picture, clothes from
// the front, whatever something is in from above. icon: another turn for this one, or false: it keeps the picture it has.
const POSE = { roll: [0.3, -0.35, 0.62], sway: [0.1, -0.28, 0], turn: [-0.92, 0, 0.12] }, onTable = (k) => (KITS[k] && KITS[k].icon !== false && !SHEET.includes(k) && !isBlade(k) ? KITS[k] : null);
const iconCache = {}, TILT = { water: 0.3, fiber: 0.15 };
// look: what it is, and for a gun what is on it, see gunmods.js.
function icon(look) {
  if (iconCache[look]) return iconCache[look];
  const k = plainOf(look);
  // The pump of his well has the same name as the one for petrol.
  if (views[k] && !ITEMS[k]) return views[k]();
  // What he can do is shown by himself: in the middle of a somersault, for the page of the skills.
  if (k === "roll") {
    const { back, weapon, gun, knife, quick, ...gear } = s.gear, look = { ...s, gear }, r = survivor(look), holder = new T.Group();
    kitOut(r, look);
    pose(r, { idle: 1 });
    somersault(r, ROLL.time * 0.24, 1);
    holder.add(r.g);
    holder.rotation.x = 0.25;
    holder.updateMatrixWorld(true);
    return (iconCache[k] = framed(holder, 160, 160, 0.7));
  }
  // And what his hands can do is he himself, with both of them full and a third thing on him.
  if (k === "hands") {
    const holder = new T.Group(), own = { look: s.look || { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2 }, gear: { body: { k: "jacket" }, legs: { k: "jeans" }, feet: { k: "boots" }, weapon: { k: "pistol" }, gun: { k: "machete" }, quick: { k: "smg" } } }, r = survivor(own), w = item("pistol").mesh(r.hold);
    w.rotation.x = Math.PI;
    kitOut(r, own);
    pose(r, { idle: 1 });
    relax(r, 2, 1);
    for (const [i, x] of [[0, -0.5], [1, -0.95]]) { r.arms[i].up.rotation.x = x; r.arms[i].up.rotation.z = i ? 0.5 : -0.5; r.arms[i].low.rotation.x = -0.9; }
    reveal(r, "weapon", "gun", 0);
    r.g.rotation.y = 0.2;
    holder.add(r.g);
    holder.updateMatrixWorld(true);
    // From his belt upwards.
    const c = document.createElement("canvas");
    shoot(holder, c, 160, 160, () => { studioCam.position.set(0, 1.36, 2.9); studioCam.lookAt(0, 1.3, 0); });
    dispose(holder);
    return (iconCache[k] = c.toDataURL());
  }
  // What he wears is shown as he wears it. Only his cap is a picture of its own.
  const worn = k === "cap" ? null : garment(k);
  if (worn) return (iconCache[k] = framed(worn, 160, 160, 0.7));
  // The car in the window is the one that stands in the yard, with everything that has been done to it. "with-ram", "tone-2": the
  // same with what he could hang on it, or in another colour.
  const [how, one] = k.split("-"), auto = k === "grom" || how === "with" || how === "tone", own = k === "grom" && cars?.grom?.model, holder = new T.Group(), kit = onTable(k), m = own ? twin(own) : auto && k !== "grom" ? car(dressed(how, one)) : (k === "moto" ? ridden(gear.kitOf(s)) : kit ? arm(isMod(k) ? look : k) : item(look, true)).mesh(holder);
  if (auto && !m.parent) { m.position.set(0, 0, 0); m.scale.setScalar(1); holder.add(m); }
  holder.rotation.set(0.42, ["box", "smallbox", "chest", "crate", "plank", "birchplank", "oakplank", "mapleplank", "wardrobe", "cloth", "furnace", "saw", "gunbench", "loop", "gate"].includes(k) ? -0.6 : ["hide", "jeans", "jacket", "water"].includes(k) ? 0 : 0.5, -(TILT[k] ?? 0), "XYZ");
  if (["hide", "jacket", "jeans"].includes(k)) holder.rotation.x = 0.1;
  if (["meat", "roast"].includes(k)) holder.rotation.x = 0.95;
  // Guns lie on their side with the muzzle to the right.
  if (ITEMS[k]?.slot === "gun") { m.setRotationFromMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0), new T.Vector3(0, -1, 0))); holder.rotation.set(0.3, -0.35, 0.42); }
  if (k === "crossbow") holder.rotation.set(1.05, -0.1, 0.5);
  // What he strikes with lies across the picture, its head above at the right.
  if (isBlade(k)) { m.setRotationFromMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0), new T.Vector3(0, -1, 0))); holder.rotation.set(0.3, -0.35, 0.72); }
  // One sees all four tines. What is long and thin is drawn a little stouter, so that there is something to see of it.
  if (k === "fork") m.rotateY(Math.PI / 2);
  if (k === "fork" || k === "spear") m.scale.set(1.5, 1, 1.5);
  if (kit) { m.setRotationFromMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0), new T.Vector3(0, -1, 0))); m.position.set(0, 0, 0); holder.position.set(0, 0, 0); holder.rotation.set(...(kit.icon || POSE[kit.show])); }
  // The car in its best light, on a picture of its own shape.
  const [w, h] = auto ? [440, 260] : [160, 160];
  if (auto) { m.rotation.set(0, -0.86, 0); holder.rotation.set(0.4, 0, 0); }
  // The body of the car belongs to the one in the yard.
  return (iconCache[look] = framed(holder, w, h, auto ? 0.4 : 1, !own, (isArm(k) || ITEMS[k]?.slot === "gun" || isBlade(k)) && !kit || isMod(k)));
}
// Something as large as its picture allows. deep: how much of its depth lies before the camera. dark: a weapon is nearly black, and so is the cell in which it
// lies: for its picture the lamps are turned up, and it gets a thin pale edge.
function framed(holder, w, h, deep = 1, gone = true, dark = false) {
  const bounds = new T.Box3().setFromObject(holder, true), size = bounds.getSize(new T.Vector3()), mid = bounds.getCenter(new T.Vector3()), c = document.createElement("canvas");
  if (dark) shine(8.5, 12, 0.5, 1.6);
  shoot(holder, c, w, h, () => {
    studioCam.position.set(mid.x, mid.y, mid.z + (size.z / 2) * deep + (Math.max((size.x * h) / w, size.y) * 0.56) / Math.tan(0.21));
    studioCam.lookAt(mid);
  });
  if (gone) dispose(holder);
  if (!dark) return c.toDataURL();
  shine();
  const edged = document.createElement("canvas"), x = edged.getContext("2d");
  edged.width = c.width; edged.height = c.height;
  x.shadowColor = "rgba(206,224,226,.85)"; x.shadowBlur = c.width / 54;
  x.drawImage(c, 0, 0);
  // And once more as light on itself: black stays black, and what was hardly there is seen.
  x.shadowBlur = 0; x.shadowColor = "transparent"; x.globalCompositeOperation = "screen"; x.globalAlpha = 0.55;
  x.drawImage(c, 0, 0);
  return edged.toDataURL();
}
// The motorcycle in its window, turned with a finger, see turntable.js.
const turntable = createTurntable({ shoot, cam: studioCam, kit: () => gear.kitOf(s) });
// The map of the district, as long as its window is open.
let land = null;
let figure = null, turned = 0;
function setFigure(host, look) {
  if (figure) dispose(figure.rig.g);
  figure = null;
  if (!host) return;
  // Before the mirror he stands as he came: his skin and his hair are what is chosen there.
  const rig = survivor(look ? { look, gear: {} } : s), o = !look && s.gear[grips(s.gear).right], canvas = document.createElement("canvas");
  if (o) { const w = fitted(item(looks(o)).mesh(rig.hold), looks(o)); w.rotation.x = isGun(o.k) ? Math.PI : Math.PI / 2; }
  if (!look) kitOut(rig, s);
  host.append(canvas);
  figure = { rig, canvas, host, spin: !!look, t: 0 };
  // One finger turns him.
  let from = null;
  host.onpointerdown = (e) => { from = e.clientX; host.setPointerCapture?.(e.pointerId); };
  host.onpointermove = (e) => { if (from !== null) { turned += (e.clientX - from) * 0.013; from = e.clientX; } };
  host.onpointerup = host.onpointercancel = () => (from = null);
}
const ground = new T.Vector3();
function drawFigure(dt) {
  const f = figure, { fine } = f.rig, b = f.host.getBoundingClientRect(), d = Math.min(fine ? 3 : 2, devicePixelRatio || 1);
  if (b.width < 20 || b.height < 20) return;
  f.t += dt;
  pose(f.rig, { idle: f.t });
  f.rig.g.rotation.y = turned + (f.spin && fine ? 0.08 : 0.25 + Math.sin(f.t * 0.5) * (fine ? 0.12 : f.spin ? 0.9 : 0.35));
  // What lies in both of his hands: a tool on his shoulder, a pistol beside it, a long gun before his chest.
  const { right, left } = grips(s.gear), tool = (!f.spin && s.gear[right]?.k) || "";
  if (fine) relax(f.rig, f.t + 2, 1, { tool: isGun(tool) ? "" : tool, taken: !!powered(tool), gaze: -f.rig.g.rotation.y });
  else if (tool) { f.rig.arms[1].up.rotation.x = 0.1; f.rig.arms[1].low.rotation.x = -0.9; }
  if (!f.spin) { const other = reveal(f.rig, right, left, 1); if (fine && !shows(f.rig, tool, f.rig.hold.children.at(-1), dt)) grasp(f.rig, { tool, other, power: powered(tool) }); }
  if (powered(tool)) power.brace(f.rig, tool, f.rig.hold.children.at(-1), STILL);
  // What he carries may reach behind the slots on both sides: his picture is wider than its place, see .figure.wide.
  const wide = fine && !f.spin ? 1.5 : 1;
  f.host.classList.toggle("wide", wide > 1);
  shoot(f.rig.g, f.canvas, b.width * wide * d, b.height * d, () => {
    if (!fine) { studioCam.position.set(0, 1.25, 5.3); studioCam.lookAt(0, 0.93, 0); return; }
    // He fills his window from the soles to the top of his hair, and to its sides with what he carries. A strong lamp stands beside him and
    // draws every facet of that side, before him it is half dark: so he looks like cut out of wood, and not like plastic.
    const far = Math.max(4.75, (2.45 * b.height) / b.width);
    studioCam.position.set(0, 1.2, far); studioCam.lookAt(0, 0.93, 0);
    key.position.set(-0.6, 3.2, 5); key.intensity = 1.45; key.color.setHex(0xffe6c8); rimLight.position.set(5, 1.9, 0.4); rimLight.intensity = 3.3; rimLight.color.setHex(0xfff2d8); air.intensity = 1; air.color.setHex(0xb8b6a4); air.groundColor.setHex(0x4a3626);
  });
  if (fine) {
    key.position.set(-3, 4, 5); key.intensity = 3.4; key.color.setHex(0xfff0dc); rimLight.position.set(4, 2, -4); rimLight.intensity = 2.2; rimLight.color.setHex(0x7fd6cc); air.intensity = 1.7; air.color.setHex(0xdfe8f5); air.groundColor.setHex(0x6b6257);
    // The ring lies on the ground he stands on.
    const feet = ((1 - ground.set(0, 0, 0).project(studioCam).y) * 50).toFixed(1) + "%";
    if (f.feet !== feet) f.host.style.setProperty("--feet", (f.feet = feet));
  }
}

let hero, world, foes = [], corpses = [], held, beam = null, clock = 0, paused = false, placing = false, joy = { x: 0, z: 0 }, facing = 2.4, sneaking = false, crouch = 0, small = 0, auto = false, hitting = false, using = false;
let spun = 0, swing = 0, swingLen = 0.6, struck = true, swingAt = null, job = null, way = null, cd = 0, stepAt = 0, phase = 0, shake = 0, hurt = 0, combat = 0, atEdge = false, regen = 0, drain = 0, gunAt = 0, gunCd = 0, recoil = 0, slowed = 0, firing = false, combo = 0, shotAt = -9;
// Another storey is always far away.
const apart = (a, b) => ((a.l || 0) === (b.l || 0) ? 0 : 40), dist = (a, b = s) => Math.hypot(a.x - b.x, a.z - b.z) + apart(a, b), inv = () => slotCount(s), foot = (o) => world.floor(o.x, o.z, o.l || 0);
let floorY = 0, lens = 1, fixed = 0, going = [0, 0], tide = null, tideAt = 0, hunt = null, locks = [];

function dressHero() {
  const old = hero;
  hero = sparely(() => survivor(s));
  scene.add(hero.g);
  // In the middle of a fight he goes on where he was, whatever has just been torn off him.
  if (old) { hero.bout = old.bout; hero.over = old.over; scene.remove(old.g); dispose(old.g); }
  held = null;
  guns.fresh();
  kitOut(hero, s);
  guns.plan(0);
  hold(atRest());
}
// What his left hand holds right now. It lets go of it when both are needed: to aim, to work, to ride, or for something that is too heavy
// for one. Then it hangs on his belt or on his back until the hand is free again.
const TWO = ["pick", "titanpick", "sledge", "spear", "fork"];
// What he strikes with right now, and whether his left arm does it. Nothing: his fist.
// threat: so many seconds longer he stands ready, somebody is near.
let strikes = { o: null, left: false }, threat = 0;
function otherHand(toil) {
  kitOut(hero, s);
  const needs = taken2() || !!job || toil || !!hero.hold.children.length !== !!held?.m || powered(held?.k) || longGun(held?.k) || gunAt > 0 || (out && isGun(held?.k)) || ((swing > 0 || threat > 0) && !roll && !strikes.left && TWO.includes(held?.k));
  return reveal(hero, held?.p || held?.k, needs ? "" : grips(s.gear).left, hero.calm || 0);
}
// Is there something in it at this moment?
const full = () => !!hero.kit?.list.some((o) => o.hand?.visible);
// The first thing he fights with is in his right hand when nothing else is asked of it, see grips() in inhand.js.
const atRest = () => s.gear[grips(s.gear).right] || null;
// o: one of his own things, or only the name of one. p: the place it is from, there nothing of it hangs meanwhile. A gun is drawn with everything that is on
// it, see gunmods.js.
// how: in a hurry, and in how many seconds, see plan() in gunplay.js.
function hold(o = null, how = null) {
  const look = !o ? null : typeof o === "string" ? o : looks(o), k = look && plainOf(look), p = !o ? "" : Object.keys(s.gear).find((v) => (o.k ? s.gear[v] === o : s.gear[v]?.k === k)) || "";
  const own = o && typeof o === "object" ? o : null;
  if (held?.look === look && (!own || !held.o || held.o === own)) { guns.plan(null); return void (held.p = p); }
  if (how) guns.plan(how, false);
  const was = held;
  if (was?.m) beam?.off();
  held = { k, look, p, o: own, m: k ? guns.mesh(look, hero.hold, own) || fitted(item(look).mesh(hero.hold), look) : null };
  if (held.m && !isGun(k)) held.m.rotation.x = Math.PI / 2 - 0.25;
  // In a fight and at work he snatches it, otherwise one sees at leisure where it comes from, see sling.js.
  guns.change(was, held, swing <= 0 && !job && !roll && !taken2() && !powered(k));
}
// Whoever has nothing to do stands at ease, and the moment there is something he no longer does.
function atEase(dt, busy) {
  const calm = combat <= 0 && hero.move < 0.12 && crouch < 0.1 && swing <= 0 && gunAt <= 0 && !job && !busy && !roll && !taken2(), k = hero.calm || 0;
  hero.calm = Math.max(0, Math.min(1, k + (calm ? 2.6 : -7) * dt));
  jolt(hero, phase, hero.move);
  relax(hero, clock, hero.calm * hero.calm * (3 - 2 * hero.calm), { tool: isGun(held?.k) ? "" : held?.k, taken: !!powered(held?.k) });
}
// His hands lie on whatever he holds, rides or pushes, see people3d.js.
function handle(toil, dt) {
  const other = otherHand(toil);
  if (!hero.fine) return;
  // At a bench something else than his weapon is in his hand, see toil.js.
  const k = held?.m ? held.k : hero.hold.children.length ? "work" : "", on = saddle.way, sits = taken2(), free = isGun(k) && swing <= 0 && !job && !toil && !sits;
  // Who says how he stands now: a gun, a weapon, his work, a roll. One after the other, and none of them with a jerk, see takeover.js.
  takeover(hero, roll ? "roll" : sits ? "sits" : (free ? (gunAt > 0 ? "aims " : "gun ") + broken : toil ? "toil " : job && !job.o.node?.tool ? "job " : "") + (guns.puts ? "puts " : "") + (held?.look || k), dt, sits ? 0.001 : roll ? 0.1 : free && gunAt > 0 && !guns.draws ? 0.08 : undefined);
  if (roll) { guns.pose({}); guns.brings(); return leave(hero); }
  // A gun he holds as he holds a gun, see gunplay.js.
  const posed = guns.pose({ free, standing: 1 - Math.min(1, hero.move * 5), crouch, calm: hero.calm * hero.calm * (3 - 2 * hero.calm), busy: !!other, deep: small });
  // Without a gun in his hands he makes himself just as small behind something, see wield() in gunhold.js.
  if (!posed && small > 0.01) { hero.hips.position.y -= 0.2 * small; hero.hips.position.z -= 0.16 * small; hero.torso.rotation.x += 0.42 * small; hero.head.rotation.x -= 0.3 * small; for (const l of hero.legs) { l.up.rotation.x -= 0.34 * small; l.low.rotation.x += 0.5 * small; } }
  if (!posed) grasp(hero, { tool: k, pries: toil && job.sound === "pry" ? clock : 0, other, power: powered(k) || (toil && job.sound === "grind"), rides: !!on && on !== "fall", drives: !!cars.sat, pushes: !!cars.grip });
  strikeOut(k, posed && swing <= 0 ? "" : other, toil, dt, posed);
  if (!posed) trunkSoft(hero);
  if (!posed || !guns.draws) armsSoft(hero);
  lookSoft(hero);
  guns.brings();
  keep(hero);
}
// How he strikes, stands ready and carries what he strikes with, see melee.js: as long as his hands are free for it. With it comes what one sees and hears of a blow.
const gleam = createGleam(scene), nod = createJolt();
function strikeOut(k, other, toil, dt, posed) {
  const o = swingAt, node = o?.node, strikes1 = swing > 0, near = strikes1 || (combat > 0 && foes.some((f) => f.alert && !f.spec.timid && !hidden(f) && dist(f) < 9));
  threat = near ? 1.1 : threat - dt;
  const mine = fight(hero, dt, {
    tool: k, other, swing, long: swingLen, left: strikes.left, lands: landsAt(strikes.o?.k), gap: strikes1 && o ? dist(o) - (node ? 0.16 : o.spec.size * 0.25 - 0.25) : 0, work: node && !o.who ? (isTree(o.t) ? "tree" : "ore") : "", dark: !!sly && !node, high: strikes1 && !node && o ? highOf(o) : 0, near: threat > 0 && (k === "spear" || k === "fork") ? before() : 9, ready: threat > 0 && !job,
    calm: hero.calm || 0, move: hero.move, phase, crouch, x: s.x, z: s.z, dir: facing, off: posed || taken2() || toil || powered(k) || k === "work" || (!!job && !job.o.node?.tool) || (gunAt > 0 && !strikes1),
  }), b = hero.bout;
  if (!mine) return;
  hero.g.rotation.y = lookOf(hero, facing);
  const heavy = !!blowOf(hero)?.heavy;
  if (b.whoosh) play("swing", sly && !node ? 0.35 : node ? 0.7 : 1, heavy ? 1.7 : 1);
  if (b.flies && !sly) gleam.follow(hero, b, floorY);
  // It comes down on the ground and everything jumps.
  if (b.thud) { slam(b.down, floorY, puffs.add, burst); if (!s.steady) nod.hit(0.16); }
}
// So high above the feet of the hero a blow at him has to land, or nothing when that is as usual: for a dog, and for whoever stands higher or lower on the stairs.
const highOf = (f) => { const d = foot(f) - foot(s); return onFours(f) || Math.abs(d) > 0.15 ? Math.max(0.1, bleeds(f) + d) : 0; };
// How far away the nearest of them is that stands before him.
function before() {
  let to = 9;
  for (const f of foes) { const d = dist(f); if (d < to && f.hp > 0 && !f.sleep && !hidden(f) && Math.cos(Math.atan2(f.x - s.x, f.z - s.z) - facing) > 0.8) to = d; }
  return to;
}
// The blow carries him a hand's breadth nearer to whom he strikes at, but into nobody and through no wall.
function stepIn(dt) {
  const f = swingAt, u = 1 - swing / swingLen;
  if (struck || roll || sly || !f || f.node || u < 0.2 || hero.move > 0.1) return;
  const go = Math.min((0.13 * dt) / (0.28 * swingLen), dist(f) - 0.95 - f.spec.size * 0.25), x = s.x + Math.sin(facing) * go, z = s.z + Math.cos(facing) * go;
  if (go <= 0 || world.blocked(x, z, girth(), "hero", s.l || 0) || foes.some((o) => o.hp > 0 && !hidden(o) && dist(o) < 0.8)) return;
  s.x = x; s.z = z;
}
// His hands and feet belong to what he sits on or pushes.
const taken2 = () => cars.busy || saddle.busy || sitting.on;
// As long as his thumb stays on the button of what he strikes with he goes on holding that.
const clings = () => { const o = swing <= 0 && !roll && wants()?.own; return o && held?.m && s.gear[held.p] === o ? o : null; };
const inHand = () => (taken2() ? null : clings() || (guns.jams && ruined) || ((gunAt > 0 || out || fetch || loader.t !== null) && gunOf(s)) || atRest());
// The storehouse shows what lies there, whatever has changed it, see storeroom.js.
const restock = () => void world?.store?.sync();
let outfit = "";
function changed(force) {
  const now = JSON.stringify([s.look, s.gear.back?.k, ...["head", "body", "legs", "feet"].flatMap((k) => [s.gear[k]?.k, ragged(s.gear[k])])]);
  if (force || now !== outfit) { outfit = now; dressHero(); }
  kitOut(hero, s);
  guns.tidy(s.gear);
  if (swing <= 0) hold(inHand());
  s.hp = Math.min(s.hp, maxHp(s));
  restock();
  racks.sync();
  backpack.sync();
  hudAt = 0;
  quests();
  parts.tell();
  save();
}

// Small debris: chips, stone dust, leaves, blood.
const bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: 0.9 }), 110), bitData = [], bm = new T.Matrix4(), bq = new T.Quaternion(), be = new T.Euler(), bc = new T.Color();
bits.frustumCulled = false;
bits.count = 0;
bits.setColorAt(0, bc);
scene.add(bits);
function burst(x, y, z, colors, n = 8, power = 1, size = 0.09, way = null) {
  for (let i = 0; i < n; i++) {
    if (bitData.length > 105) bitData.shift();
    const a = Math.random() * 7, v = (0.6 + Math.random() * 1.6) * power;
    bitData.push({ x, y: y + floorY, z, g: floorY + 0.03, vx: Math.cos(a) * v + (way?.x || 0), vz: Math.sin(a) * v + (way?.z || 0), vy: 1.2 + Math.random() * 2.4 * power, r: a, c: colors[i % colors.length], s: size * (0.5 + Math.random()), t: 0.9 + Math.random() * 0.7 });
  }
}
function moveBits(dt) {
  for (let i = bitData.length - 1; i >= 0; i--) {
    const b = bitData[i];
    b.t -= dt;
    if (b.t <= 0) { bitData.splice(i, 1); continue; }
    b.vy -= 9 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < b.g) { b.y = b.g; b.vx *= 0.7; b.vz *= 0.7; b.vy = Math.abs(b.vy) * 0.25; }
  }
  bits.count = bitData.length;
  bitData.forEach((b, i) => {
    const k = b.s * Math.min(1, b.t * 3);
    bits.setMatrixAt(i, bm.compose(new T.Vector3(b.x, b.y, b.z), bq.setFromEuler(be.set(b.r + b.t * 5, b.r, b.t * 4)), new T.Vector3(k, k * 0.7, k)));
    bits.setColorAt(i, bc.setHex(b.c));
  });
  bits.instanceMatrix.needsUpdate = true;
  bits.instanceColor.needsUpdate = true;
}
function sprite(stops) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 64;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([p, v]) => g.addColorStop(p, v));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
const flameTex = sprite([[0, "#fff6c8"], [0.25, "#ffb545cc"], [0.6, "#ff5a1440"], [1, "#ff400000"]]), stain = sprite([[0, "#3d0606d0"], [0.6, "#320505a0"], [1, "#32050500"]]), blob = sprite([[0, "#000000a0"], [1, "#00000000"]]);
const flames = [], fireLight = new T.PointLight(0xff8a3a, 0, 9, 1.6);
scene.add(fireLight);
for (let i = 0; i < 12; i++) {
  const f = new T.Sprite(new T.SpriteMaterial({ map: flameTex, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  flames.push(f);
  scene.add(f);
}
const spit = createSpit(YAW), puffs = createPuffs(scene, sprite([[0, "#ffffffc0"], [0.45, "#ffffff70"], [1, "#ffffff00"]]));
// How he holds, shoots and loads his guns, and how they come from his back into his hands. out: he has drawn one, and as long as something is near it stays in his hands. ruined: the one
// that has just jammed, he still looks at it.
const guns = createGunplay({ scene, s, hero: () => hero, play: (...a) => play(...a), puff: (...a) => puffs.add(...a), floor: (x, z) => world.floor(x, z, s.l || 0), fits: fitted });
let out = false, calmed = 0, ruined = null;
// What is in the gun in front, and how he loads it by himself. fetch: it has to be in his hands for that.
const loader = his;
let fetch = false;
const signs = createSigns(scene), glints = createGlints(scene);
const den = createDen({ play, burst, puff: puffs.add, host: $("floats"), spot: (x, y, z) => { v3.set(x, y, z).project(cam); return [((v3.x + 1) * innerWidth) / 2, ((1 - v3.y) * innerHeight) / 2]; } });
let blaze = 0;
// Ground marks: ring around the target, facing arrow, enemy ring.
const flat = (geo, color, opacity) => {
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  m.visible = false;
  scene.add(m);
  return m;
};
const ring = flat(new T.RingGeometry(0.93, 1, 40), 0x55e0c8, 0.85), foeRing = flat(new T.RingGeometry(0.88, 1, 3), 0xff4a38, 0.9), arrow = flat(new T.ShapeGeometry(new T.Shape([[0, 0.3], [0.2, -0.12], [0, -0.02], [-0.2, -0.12]].map((p) => new T.Vector2(...p)))), 0xffffff, 0.85);
const shadow = flat(new T.PlaneGeometry(1.2, 1.2), 0xffffff, 0.55);
shadow.material.map = blob;
shadow.visible = true;
shadow.renderOrder = 0;

// Messages.
const floats = $("floats"), v3 = new T.Vector3();
function project(el, x, y, z) {
  v3.set(x, y, z).project(cam);
  el.style.transform = "translate(" + ((v3.x + 1) * innerWidth) / 2 + "px," + ((1 - v3.y) * innerHeight) / 2 + "px) translate(-50%,-50%)";
}
const live = [];
// Each of them is there for a moment.
function dwindle(dt) { for (let i = live.length - 1; i >= 0; i--) if ((live[i].t += dt) > 1.35) { live[i].el.remove(); live.splice(i, 1); } }
// k: the thing it is about, its small picture stands before the words.
function float(at, text, cls = "", k = "") {
  const el = document.createElement("span");
  el.className = cls;
  el.textContent = text;
  if (k) { el.classList.add("found"); if (gradeOf(k)) el.classList.add(gradeOf(k)); el.insertAdjacentHTML("afterbegin", panel.art(k)); }
  floats.append(el);
  const same = live.filter((l) => l.at === at && l.t < 0.45).length;
  live.push({ el, at, x: at.x, z: at.z, t: 0, y: (at.spec ? 2.1 * at.spec.size : at.high || 1.5) + same * 0.42 + (at === s ? 0 : foot(at)) });
}
let toastTimer;
function say(text, ms = 2300) {
  $("toast").textContent = text;
  $("toast").className = "on";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").className = ""), ms);
}
// Whatever is said over a head, and every question with its two buttons, see bubble.js. Nobody asks as long as somebody
// attacks.
const doing = createDoing($("hud"));
// A point over or under him, on the screen.
const beneath = (y) => { v3.set(s.x, floorY + y, s.z).project(cam); return [((v3.x + 1) * innerWidth) / 2, ((1 - v3.y) * innerHeight) / 2]; };
const boards = (o) => o?.t === "door" || o?.kind?.boards;
// What he does, in a word or two.
const wordOf = ({ o, word, sound, bite }) => word || { pry: boards(o) ? "Отрываю доски" : "Вскрываю ломом", grind: "Пилю решётку", dial: "Вскрываю сейф", rummage: "Обыскиваю" }[!bite && sound] || (o.who && WORDS[o.t][bite ? "saw" : "busy"].replace("...", "")) || "";
const bubble = createBubble({ s, play, own: $("speech"), spot: (x, y, z) => { v3.set(x, y, z).project(cam); return [((v3.x + 1) * innerWidth) / 2, ((1 - v3.y) * innerHeight) / 2]; }, foot: (o) => (o === s ? floorY : foot(o)), quiet: () => !placing && !job && !hunted(7) });
const speak = (text) => bubble.say(s, text, Math.max(3, long(text)), true);
let bannerTimer;
// So long a title stands, in seconds, and what comes a moment later: { t: in how many seconds, then: what }.
const TITLE = 3.4, later = [];
function banner(small, big) {
  $("banner").innerHTML = "<small>" + small + "</small><b>" + big + "</b>";
  $("banner").className = "on";
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => ($("banner").className = ""), TITLE * 1000);
}
const fail = (text) => { float(s, text, "warn"); play("full"); };

function gainXp(n) {
  const before = level(s).l;
  s.xp += n;
  if (level(s).l > before) {
    s.hp = maxHp(s);
    play("level");
    // In a fight a title would stand right over the hero and whoever strikes at him.
    if (combat > 0) float(s, "+1 очко навыка", "good"); else risen = 1;
  }
}
// The title of a new level waits until nobody says anything any more. risen: so long ago there was one, or 0.
let risen = 0;
function rise(dt) {
  if (!risen || panel.mode || $("banner").className === "on" || ((bubble.busy || den.speaks) && (risen += dt) < 9)) return;
  risen = 0;
  if (combat <= 0) banner("Новое очко навыка", "Уровень " + level(s).l); else float(s, "+1 очко навыка", "good");
}
let doneAt = -9, doneCount = 0, lastProgress = {};
function quests() {
  const step = current(s);
  if (!step) return;
  for (const task of step.tasks) {
    const p = progress(s, task), id = s.step + task.key;
    if (p >= task.n && lastProgress[id] !== undefined && lastProgress[id] < task.n && !s.count["done:" + id]) { s.count["done:" + id] = 1; doneAt = clock; doneCount++; play("task"); gainXp(10); }
    lastProgress[id] = p;
  }
  const chapter = step.chapter;
  if (!advance(s)) return;
  gainXp(15);
  const next = current(s);
  if (next) for (const task of next.tasks) lastProgress[s.step + task.key] = progress(s, task);
  if (next && next.chapter !== chapter) {
    const { title, part } = CHAPTERS[next.chapter], no = CHAPTERS.slice(0, next.chapter + 1).filter((c) => c.part).length;
    // With the dead at his own door it comes when they are gone.
    const tell = () => { if (siege.near(9)) return void later.push({ t: 0.6, then: tell }); play("chapter"); banner(part ? "Часть " + ["первая", "вторая", "третья"][no - 1] + ": " + part : "Глава " + (next.chapter + 1), title); };
    tell();
    // He has built it all alone: what that was. The card about his bicycle has the first word, see parts.js. If he rides off on it at
    // once, he reads it when he is at home again.
    if (next.tasks[0].key === "craft:crowbar") setTimeout(function tell() { if (panel.mode || runner || s.zone || s.riding || document.querySelector(".brought:not(.gone)")) return void setTimeout(tell, 2500); panel.brought(alone(s), false, [], [], "Сделано своими руками", ""); }, 12200);
  }
  // What he says is a plan: nothing to plan when it is done already.
  if (next?.say && next.tasks.some((task) => progress(s, task) < task.n)) setTimeout(() => speak(next.say), 900);
  save();
  quests();
}
const event = (k, n) => { note(s, k, n); quests(); hudAt = 0; };

// Travelling and spawning.
// Far out the mark leads through what the place itself is about, not straight home again because the story goes on there. At home it is
// with the story once more. A tap on the list changes it at any time.
function attend() {
  const e = hereOf(s);
  if (e && ["main", "wheels"].includes(s.track || "main")) { s.track = e.line; s.count.led = 1; }
  else if (!s.zone && s.count.led) { s.count.led = 0; if (current(s) && ["bunker", "city", "air"].includes(s.track)) s.track = "main"; }
}
// keep: only the house has changed, and the dead lie in the yard with what they carry.
function load(arrive, keep) {
  world?.clear();
  // From before the woods were different every time: he wakes up in a new one, where one comes in.
  if (wakeWild(s)) arrive = true;
  foes.forEach((f) => { scene.remove(f.g); dispose(f.g); });
  if (!keep) { corpses.forEach((c) => removeCorpse(c)); corpses = []; }
  foes = [];
  job = way = swingAt = null;
  ferry.end();
  swing = 0;
  power.stop();
  moment.stop();
  ally.leave();
  bubble.hush();
  founding.stop();
  getUp();
  workshop.rest();
  world = createWorld(scene, s, arrive);
  world.dread = (x, z, r, l) => circuit.mined({ x, z, l }, r + 0.7);
  cars.enter(world);
  saddle.enter();
  racks.sync();
  scaffold.enter();
  tide = hunt = null;
  tideAt = 0;
  locks = (world.place?.doors || []).filter((d) => d.lock && !(d.lock === "yard" && world.objects.some((o) => o.t === "shop" && !o.empty))).map((d) => { const along = Math.abs(Math.cos(d.turn)) > 0.5; return { t: "door", door: d, x: d.x, z: d.z, l: d.l, r: 0, hw: along ? d.w / 2 : 0.15, hd: along ? 0.15 : d.w / 2 }; });
  escort();
  const m = world.mood;
  sun.color.setHex(m.sun);
  sun.intensity = m.power;
  sky.color.setHex(m.sky);
  sky.groundColor.setHex(m.earth);
  sky.intensity = m.fill;
  scene.fog.color.setHex(m.fog);
  scene.fog.near = m.near;
  scene.fog.far = m.far;
  setMood(s.zone);
  for (const p of world.spawns) if (!s.dead.includes(p.id)) spawn(p.kind, p.x, p.z, p);
  quiet.muster(foes, s.zone ? world.start : [s.x, s.z]);
  stealth.clear();
  den.enter(world, s, foes);
  knocks.enter();
  patrol.enter();
  invite.enter();
  kinds.clear();
  circuit.enter();
  dropped.enter();
  backpack.enter();
  happening.enter();
  if (arrive) attend();
  floorY = world.floor(s.x, s.z, s.l || 0);
  siege.enter();
  sitting.drop();
  life.start();
  // Whoever sits on something stays where that is.
  if (!taken2()) unstick(s);
  // A new wall and what stands before it may have shut him in: then he stands before his door.
  if (!s.zone && !s.l && !taken2() && shutIn(s)) [s.x, s.z] = ARRIVE;
  save();
}
// Does no way lead from here to the door of the house? Only the end of a real way tells it: a gap may be as wide as he is.
function shutIn(o) {
  const [x, z] = ARRIVE, end = world.path({ x: o.x, z: o.z, l: 0 }, { x, z, l: 0 }, 30000, "hero").at(-1) || o;
  return Math.hypot(end.x - x, end.z - z) > 1.5;
}
function unstick(o) {
  // Nobody is pushed through a wall into another room.
  const l = o.l || 0, room = world.place?.roomAt(o.x, o.z, l), from = { x: o.x, z: o.z };
  // First where no fence and no wall lies between, for outside both sides of it are the same room. Then anywhere.
  for (const near of world.place ? [true, false] : [false]) for (let r = 0; r < (near ? 4 : 8) && world.blocked(o.x, o.z, 0.28, null, l); r += 0.4) for (let a = 0; a < 6.2; a += 0.5) {
    const x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
    if (!world.blocked(x, z, 0.3, null, l) && (!world.place || world.place.roomAt(x, z, l) === room) && !(near && world.place.parted(from, { x, z }, l))) { o.x = x; o.z = z; return; }
  }
}
const sharp = () => Math.max(innerWidth, innerHeight) * devicePixelRatio > 1500;
let away = false, renewed = false;
// The files of a place may be gone after a release, and some phones never ask again for a file that
// failed once. If the site answers, a new page helps.
async function renew(i, how = null, spot = null) {
  if (renewed) return false;
  try {
    if (!(await fetch(location.href, { cache: "no-store" })).ok) return false;
    save();
    sessionStorage.setItem(TRIP, JSON.stringify([i, how, spot]));
  } catch { return false; }
  location.reload();
  return true;
}
// A run on foot that is going on, instead of the usual picture.
let runner = null;
// What the hero has in his hands for the road: the gun and how often it still fires, the knife on his belt and what
// heals him. The backpack stays closed while he runs: what lies in there helps him only with quick hands. `spare`: a gun in it. One that has jammed is no gun for the road: `jam`.
const remedyOf = () => { const at = balmAt(s); return at && at[0][at[1]]; };
// A gun as the road has to know it, see runner.js. of: which one it is. A longer barrel has to be brought round to each of them.
const gunFor = (o) => { const it = specOf(o), look = looks(o); return { of: o, gun: look, art: panel.art(look), sound: it.sound || (it.spread ? "blast" : "shot"), quiet: !!it.quiet, beam: !!it.beam, jams: jams(o.k), punch: it.dmg, few: it.wear / 5, aim: (part) => roadSure(s, o, part), rate: rateOf(s, o, RUN.rate) * (it.lift ? 1.2 : 1), calm: calm(s, PAUSE) ? PAUSE : 0, broke: broke(o.k, { ...o, w: 0 }) }; };
export const hands = () => {
  const g = gunOf(s);
  return { gun: g?.k || null, look: g && looks(g), jam: !g && inHands(s).some(jammed), shots: g?.w || 0, few: low(g), sure: g ? sureOf(s, g) : 0, knife: cuts(s.gear.knife), balm: remedyOf(), hp: Math.ceil(s.hp), max: maxHp(s), armor: guard(s), spare: s.bag[spareGun(s)]?.k || null };
};
// The places a free road opens, in words.
const opened = (road) => {
  const list = opensWith(road).filter((i) => lockOf(s, i) === road).map((i) => ZONES[i].name);
  return list.length ? "Открылось: " + list.join(", ") : "";
};
// i: where he comes out, back: he starts at the far end.
// trial: only a try with things that are lent, nothing of it is kept.
// tour: the road is free, he only rides the last stretch of it.
// spot: which of the many woods or mines he is after, see atlas.js. It is handed on to where he arrives.
async function runRoad(i, road, { back = false, trial = null, tour = false, spot: goal2 = null } = {}) {
  const veil = $("fade");
  away = paused = true;
  veil.firstElementChild.textContent = "Сквозь туман";
  veil.className = "on";
  play("open");
  try { await Promise.all([Promise.race([loadArt(sharp()), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 60000))]), new Promise((go) => setTimeout(go, 420))]); } catch {
    if (await renew(i, trial && { road: road.id, trial }, goal2)) return;
    stray.leave(s);
    veil.className = "";
    away = paused = false;
    stays();
    return fail("Нет связи. Попробуйте ещё раз");
  }
  // On whatever he sits, and where that has broken down he goes on foot, also when he tries once more.
  const by = trial ? trial.by || "" : s.riding && !(s.riding === "grom" && s.grom.hp <= 0) ? s.riding : "foot", has = hands(), cure = trial ? trial.balm : remedyOf(), lent = trial?.gun ? gunFor({ k: trial.gun }) : null;
  let loads = trial ? trial.shots || 0 : 0, cures = cure?.n || 0;
  // The gun in front, and the one he has beside it. The road asks for them in every frame.
  const kept = new Map(), arms = () => (trial ? [lent].filter(Boolean) : inHands(s).filter((o) => isGun(o.k) && (o.w ?? 1) > 0).map((o) => { if (!kept.has(o)) kept.set(o, gunFor(o)); return kept.get(o); }));
  // Which of the lines on the map he runs along, and whether the backpack he has lost stands beside it, see fallen.js.
  const line = trial ? null : stray.lineOf(s, i, road, goal2);
  // Both pictures at once are too much for a phone: the place he leaves is put away.
  world.clear();
  $("tip").textContent = "";
  document.body.classList.add("running");
  runner = createRunner({
    R, s: trial ? {} : s, road, by, back, tour, figure: () => { const h = survivor(s); kitOut(h, s); return h; }, grade: by === "bike" && s.built.find((b) => b.t === "bike")?.grade || 0, mild: grain.coarse, steady: !!s.steady, hung: by !== "moto" ? null : trial ? trial.kit || {} : gear.kitOf(s),
    car: by !== "grom" ? null : trial ? { hp: 100, kit: trial.kit || {}, look: { ...shape(s), rust: 0, flat: false, gone: false, crack: false, drop: false, dent: false, door: 0, worn: 0, bay: { v8: true }, kit: { ram: !!trial.kit?.ram, plates: !!trial.kit?.plates, spikes: !!trial.kit?.spikes, rack: !!trial.kit?.rack, lamps: !!trial.kit?.rack, pipes: !!trial.kit?.turbo } } } : { hp: s.grom.hp, kit: s.grom.kit, look: shape(s) },
    // What the car has lost is lost at once.
    onDent(hp) { if (trial) return; dents(s, hp); save(); },
    // The arrival is written down together with the finish: the page may be gone before he taps on.
    keep: () => { if (!trial) { if (stray.passing(s, s.zone, i, goal2, road) === "then") stray.pickUp(s); bound(i, goal2); save(); } return !!trial || storage; },
    arms, shots: () => (trial ? loads : gunOf(s)?.w || 0), swap: skill.swap(s), nimble: !trial && skill.nimble(s),
    // One tap on the small button: the second gun comes to the front.
    onSwap() { const p = HANDS.find((v) => s.gear[v] === arms()[1]?.of); if (!p || !front(s, p)) return false; note(s, "swap"); save(); return true; },
    knife: trial ? trial.knife : has.knife, steel: (!trial && s.gear.knife?.k) || "knife",
    balm: cure ? { art: panel.art(cure.k), hp: cureOf(s, cure.k), long: skill.tend(s, ITEMS[cure.k].tend || RUN.salve), left: () => cures } : null,
    ...(trial ? { retry: true } : { hp: Math.ceil(s.hp), max: maxHp(s), armor: guard(s), rise: skill.rises(s) && !s.risen, quick: buffed(s, "swift") ? 1.25 : 1, smooth: by === "bike" ? oiled(s) : by === "foot" ? skill.fleet(s) : 1 }),
    names: { to: ZONES[back ? road.from : road.to].to, here: trial ? "Проба окончена" : ZONES[i].here, stuck: trial ? "" : i ? "«Гром» остался на дороге. " + FOLK.mechanic.name + " заберёт его, когда вы поедете домой." : FOLK.mechanic.name + " уже тащит «Гром» домой. Понадобится сталь.", opens: opened(road), advice: trial || back ? "" : by === "bike" || by === "moto" ? "Дорогу зачищают, сбивая зомби о преграды" : has.gun ? "" : has.spare ? "Зачищают выстрелами: возьмите огнестрел" : has.jam && built(s, "gunbench") ? "Зачищают выстрелами: почините оружие" : "Зачищают выстрелами: соберите самопал" },
    // A trained shooter saves some of them: then the gun is as good as before. True: this was such a one.
    onShot() { if (trial) return void loads--; const o = gunOf(s), had = o.w; if (spend(s) && !inHands(s).includes(o)) salvage(s, o.k, true); note(s, "shot"); save(); return o.w === had; },
    onHurt(hp, up) { if (trial) return; if (!up) bitten(s.hp - hp); s.hp = Math.max(1, hp); if (up) s.risen = true; save(); },
    // He is dead, and from this moment on that is so. how: how far it still was, and to where, see doom.js.
    onLost(how) { if (!trial) doom(fogged(how), perish(true, stray.stretch(runner.run, road, line)), () => runner?.end(false, "lost")); },
    onHeal(hp) { cures--; if (trial) return; s.hp = hp; const at = balmAt(s); if (at && !--at[0][at[1]].n) at[0][at[1]] = null; note(s, "heal"); save(); },
    // There is something in his backpack that would help him now, and he cannot get at it.
    packed: trial || cure ? "" : ITEMS[remedy(s)?.[0][remedy(s)[1]]?.k]?.name || "",
    onStab() { if (!trial) { cutFree(s); save(); } },
    onEnd(done, how) {
      // After a short ride its last picture stays until it is dark: the place he comes from is put away already.
      if (done && tour) { away = paused = true; veil.firstElementChild.textContent = "В пути: " + roadTo(i); veil.className = "on"; return void setTimeout(() => { runner = null; document.body.classList.remove("running"); last = performance.now(); arrive(i, goal2); }, 420); }
      runner = null;
      // Once more: dark at once, the place behind is put away.
      if (how === "again") { veil.style.transition = "none"; veil.className = "on"; void veil.offsetWidth; veil.style.transition = ""; }
      document.body.classList.remove("running");
      last = performance.now();
      if (how === "again") return void runRoad(i, road, { back, trial, spot: goal2 });
      if (how === "lost") return comeTo();
      if (done && !trial) { save(); return arrive(i, goal2); }
      if (tour) bound();
      // Back to where he started from. A trial leaves everything as it was.
      if (!trial && !s.zone) delete s.took;
      // He has turned round: at home on his feet, and what he rode is home as well. Out there it waits where it stood.
      if (!trial) { if (s.zone) s.riding = ""; else carried(s); }
      load(!trial);
      if (!trial) [s.x, s.z] = s.zone ? world.start : ARRIVE;
      unstick(s);
      // What he had picked up before he turned round has come back with him.
      if (!trial && s.fallen?.got) backpack.arrive(s.zone ? world.start : ARRIVE);
      beside();
      camAt.set(s.x, 0, s.z);
      atEdge = false;
      paused = away = false;
      changed(true);
    },
  });
  // Leather takes half of a fall from what he rides, and on foot he is as fast as what he wears lets him, see sets.js.
  if (!trial) { runner.run.soft = attire.cushion(s); if (by === "foot") runner.run.smooth *= attire.paceOf(s) * loadOf(s.gear); }
  const lies = trial || tour ? null : stray.beside(s, road, line);
  if (lies) runner.stray(lies, stray.lookOf(s.fallen), () => { stray.pickUp(s); save(); });
  // On a free road he is as good as there: also when the page is loaded again on the way.
  if (tour) { bound(i, goal2); save(); }
  away = false;
  last = performance.now();
  veil.className = "";
}
// What is written while he is on his way: a wood is called by its point on the map.
const roadTo = (i) => (isWild(i) && pointOf(s.bound)) || ZONES[i].name;
// Whoever he leads knows a path home around the fog, nobody has to run with him. All other trips have to wait.
// The same when the car has broken down on the way: the mechanic comes for both of them.
const journey = (i) => (mate && i !== s.zone ? { road: null, back: false, stop: i, free: 1, [i ? "wait" : "guide"]: mate.name } : towed(s) && !i ? { road: null, back: false, stop: 0, free: 1, tow: FOLK.mechanic.name } : trip(s, s.zone, i));
// Where he is on his way to, and to which of the many woods: also when the page is loaded again before he is there.
function bound(i, spot = null) { if (i === undefined) delete s.due; else s.due = i; if (spot) s.dueAt = spot; else delete s.dueAt; }
// spot: which wood or mine it is, a point of the map, see atlas.js.
function travel(i, spot = null) {
  if (away) return;
  const { road, back, stop, wait } = journey(i);
  if (wait) return say("Сначала вернитесь домой вдвоём");
  if (i !== s.zone && grounded(s, i)) return say(WHY[grounded(s, i)]);
  if (i && i !== s.zone && lockOf(s, i)) return say("Сначала очистите дорогу " + ZONES[lockOf(s, i).to].to.toLowerCase());
  if (isWild(i)) s.bound = spot || null;
  if (!s.zone && i) {
    // A new outing begins at his own door, also after a run that went wrong.
    s.risen = false;
    // In a strong house there is always water at hand.
    if (s.home.grade) s.water = 100;
    // Too heavy to run with: it stays on the shelves, however he sets out.
    lighten(s);
    pack(s);
  }
  // He leaves on what gets him there, wherever that stands, over a road that is not free with a canister in the tank.
  if (i !== s.zone) { sets(mountOf(s, i)); if (s.riding) event("once:rode"); mount(s, i, !!road); }
  // Where the way is free, or somebody leads him, he takes along what he has lost there without a run.
  if (stray.passing(s, s.zone, stop, stop === i ? spot : null, road) === "now") stray.pickUp(s);
  if (road) return void runRoad(stop, road, { back, spot: stop === i ? spot : null });
  // All of it is free. On the motorcycle or in the car he rides the last stretch, one tap takes him there at once.
  const lap = !mate && ["moto", "grom"].includes(s.riding) && i !== s.zone && leg(s, s.zone, i);
  if (lap) return void runRoad(i, lap.road, { back: lap.back, tour: true, spot });
  const veil = $("fade"), text = (t) => (veil.firstElementChild.textContent = t);
  away = paused = true;
  text("В пути: " + roadTo(i));
  veil.className = "on";
  play("open");
  const patience = setTimeout(() => text("Связь медленная, ещё немного"), 9000);
  const get = Promise.race([prepare(i, sharp()), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 60000))]);
  setTimeout(async () => {
    try { await get; } catch {
      clearTimeout(patience);
      if (await renew(i, null, spot)) return;
      stray.leave(s);
      veil.className = "";
      away = paused = false;
      stays();
      return fail("Нет связи. Попробуйте ещё раз");
    }
    clearTimeout(patience);
    arrive(i, spot);
  }, 420);
}
// What he sets out on he sits on from this moment, and what he sat on before stays where it is.
function sets(k) {
  if (k === s.riding) return;
  if (saddle.busy) saddle.leave();
  if (cars.sat) cars.leave();
  s.riding = k;
}
// He has not got away: he still stands where he stood.
const stays = () => { if (!saddle.on && !cars.sat) s.riding = ""; };
// For tests: whoever arrives gets off at once.
let lands = false;
// spot: which of the woods or mines it is, for wild.js.
function arrive(i, spot = null) {
  bound();
  away = false;
  const tow = !i && (towed(s) || (s.cycle.out === "grom" && s.grom.hp <= 0));
  depart(s, i);
  // What he comes in on. Until the place is laid out he is on his feet.
  const by = s.riding;
  s.riding = "";
  onward();
  parts.hide();
  // What the masters could do until now they have done with what was there: what he brings comes after that.
  mastered(works.work(s));
  happening.leave();
  // While he was away some of the dead have come to his house, see siege.js.
  siege.trip(i);
  s.zone = i;
  s.l = 0;
  s.open = {};
  s.trips++;
  s.dead = [];
  // Whoever has not been heard yet sits behind another door this time.
  shift(s);
  // Back home the outing is over. What he brought stays on him until he puts it away himself.
  if (!i) s.risen = false;
  // A storehouse that is built has its places before he puts anything away. Every other part waits for his eyes.
  if (!i && s.site?.id === "store" && site.due(s)) s.ready = site.finish(s);
  const parted = i ? "" : brings(), got = i || !s.count["open:chest"] ? null : { moved: [], lack: [], from: homeMade() };
  if (parted) { const [who, more] = rig.fitting(parted, rig.fitsNow(s)[parted]); got?.from.push({ who, things: [], more, lack: [], first: true }); stood = parted; stoodAt = clock; }
  const paid = i ? null : rig.swap(s);
  if (paid && got) got.from.push({ who: "За схему", things: Object.entries(paid), more: "", lack: [] });
  if (tow && got) got.from.unshift({ who: FOLK.mechanic.name, things: [], more: "притащил «Гром» на тросе, нужна сталь", lack: [] });
  if (!i && s.ready && got) got.from.unshift({ who: "Построено", things: [], more: site.titleOf(s.ready).toLowerCase(), lack: [], first: true });
  setOut(s, i, Math.random, needs(s, i)?.event);
  regrow(s, i);
  // What he has bought for the garden stands there when he looks.
  const garden = i ? [] : plant(s);
  load(true);
  survey();
  [s.x, s.z] = i ? world.start : ARRIVE;
  if (mate && !i) settle();
  // The last metres he rolls in on it.
  if (by === "grom") { repose(); cars.come(); } else if (by) saddle.come(by, [s.x, s.z], !i);
  if (by && lands) { cars.leave(); saddle.leave(); s.riding = ""; }
  if (!by || lands) unstick(s);
  lands = false;
  if (tow) repose();
  // The backpack he has picked up on the way lies beside him now.
  if (s.fallen?.got) backpack.arrive(!i ? ARRIVE : by === "grom" ? [s.x, s.z] : world.start, by === "grom" ? 2.2 : by ? 1.7 : undefined);
  beside();
  camAt.set(s.x, 0, s.z);
  floorY = 0;
  atEdge = false;
  $("fade").className = "";
  paused = false;
  // The card of what he brought says that he is home.
  if (got?.moved.length || got?.lack.length || got?.from.length) $("banner").className = "";
  else if (!siege.on) banner(ZONES[i].risk, woodOf(s, i));
  event("zone:" + i);
  // The pistol broke in the fog.
  // With the dead at his door he reads it when they are gone.
  const tell = () => (siege.near(9) ? later.push({ t: 0.6, then: tell }) : !s.zone && brought(got));
  if (got) tell();
  laden = i ? 0 : 0.45;
  if (garden.length) setTimeout(() => speak(BUILDS[garden[0]].name + ". Пусть стоит в саду."), 2600);
  if (!i && s.ready) { const v = s.ready; delete s.ready; gainXp(30 + v.to * 15); if (!got) setTimeout(() => speak(site.told(v) + "."), 2600); }
  if (s.count["once:gate"]) improvise();
  if (den.o?.node && !s.count[den.site.sign] && (!den.site.door || s.count[heard(den.o.t)])) setTimeout(smell, 3700);
  save();
}
// He comes home, and in his backpack or in the box of what he came on is something that fits: "moto" or "grom", or nothing.
function brings() {
  const with2 = [...s.bag, ...(s.built.find((b) => b.t === "moto")?.store || []), ...(s.built.find((b) => b.t === "bike")?.store || []), ...(runs(s) ? s.truck : [])], n = rig.fitsNow(s);
  return ["moto", "grom"].find((k) => n[k] && with2.some((o) => o && (rig.have(s, k, o.k) > 0 || Object.values(rig.BIG[k]).some((v) => v[o.k])))) || "";
}
// Once he notices that somebody is alive here, as soon as he is not saying anything else.
function smell() {
  if (!den.o?.node || s.count[den.site.sign]) return;
  // Who stands before it already need not be told any more.
  if (dist(den.o.sill) < 15 || job) return void (s.count[den.site.sign] = 1);
  if (bubble.busy || paused || combat > 0) return void setTimeout(smell, 900);
  s.count[den.site.sign] = 1;
  speak(WORDS[den.o.t].smell);
}
// What was made at home while he was away: [whose, things in words].
function homeMade() {
  const got = income(s), all = [];
  // One line for each of them, whatever he has made and why.
  const add = ({ who, things = [], more = "", lack = [] }) => {
    const e = all.find((v) => v.who === who) || all[all.push({ who, things: [], more: "", lack: [] }) - 1];
    for (const [k, n] of things) { const o = e.things.find((v) => v[0] === k); if (o) o[1] += n; else e.things.push([k, n]); }
    if (more) Object.assign(e, { more, lack });
  };
  for (const v of [...town.home(), ...orders.told(), ...presents(s).map(([who, k, n]) => ({ who: FOLK[who].name, things: [[k, n]] })), ...[["mine", "Шахта"], ["pump", "Насос"]].filter(([id]) => got[id]).map(([id, who]) => ({ who, things: Object.entries(got[id]) }))]) if (v) add(Array.isArray(v) ? { who: v[0], more: v[1] } : v);
  // With many of them on the card everybody has one line: the ore out of the mine is the miner's, and the harvest is hers.
  for (const [what, k] of [["Шахта", "smelter"], ["Урожай", "farmer"]]) { const i = all.findIndex((v) => v.who === what); if (all.length > 4 && i >= 0 && lives(s, k)) { const [v] = all.splice(i, 1); add({ ...v, who: FOLK[k].name }); } }
  return all;
}
// What came home with him, on a card that goes away by itself. first: the shelves are new to him.
function brought({ moved, lack, from = [] }, first) {
  if (moved.length || first || lack.length || from.length) panel.brought(moved, first, lack, from);
}
function spawn(kind, x, z, o = {}) {
  // as: he is not quite like the others of his kind, see den in eventprops.js.
  const spec = o.as ? { ...FOES[kind], ...o.as } : FOES[kind], r = spec.animal ? beast(kind) : sparely(() => infected(kind, o.v)), at = { x, z, l: o.l || 0 };
  unstick(at);
  scene.add(r.g);
  r.g.scale.setScalar(spec.size);
  r.g.position.set(at.x, world.floor(at.x, at.z, at.l), at.z);
  const f = { ...r, rig: r, kind, spec, ...at, home: { ...at }, hp: spec.hp, id: o.id, sleep: o.sleep || o.dormant, dormant: o.dormant, guard: o.guard, keeps: o.keeps || null, alert: !!o.alert, wait: 0.5, act: 0, phase: Math.random() * 6, idle: Math.random() * 20, dir: Math.random() * 6, think: Math.random() * 2, push: { x: 0, z: 0 }, crouch: 0, den: world.place?.roomAt(at.x, at.z, at.l) || null };
  // He keeps a post and looks where he always looks, see sentry.js.
  if (o.keeps?.dir !== undefined) f.dir = o.keeps.dir;
  if (kind === "sentry") armed(r);
  // He looks at something and at nothing else: screens, a film.
  if (o.gaze) Object.assign(f, { gaze: o.gaze, busy: true, dir: Math.atan2(o.gaze[0] - at.x, o.gaze[1] - at.z) });
  foes.push(f);
  return f;
}
const isBoss = (f) => f.kind === "boss" || !!f.spec.boss, isBig = (f) => f.kind === "heavy" || !!f.spec.big;
// Whoever sits behind a closed door is neither seen nor aimed at.
const hidden = (f) => !!f.den && !f.den.open;
// Noise wakes everybody who can come. Those behind closed doors only bang against them. Whoever beats against a door hears
// less of it. Runners have better ears than all the others: they also hear an axe, his steps and a fight from far away, and then they
// come running and do not give up on the way. r: so far everybody hears it, soft: as loud as that only for their ears.
const SCENT = 9;
function noise(r, at = s, soft = r) {
  // His own steps and blows: what he wears makes them louder or quieter, and iron everybody hears, see sets.js.
  if (!r && at === s) [r, soft] = attire.clatter(s, soft);
  if (r) kinds.heard(r, at);
  siege.heard(Math.max(r, soft), at);
  for (const f of foes) {
    const keen = f.spec.ear && !f.busy && !f.lured && !hidden(f) ? soft * f.spec.ear : 0, d = dist(f, at);
    if (f.sleep || f.alert || f.deaf || d > Math.max(keen, patrol.deaf(f) ? Math.min(r, 2.4) : f.busy ? r * EAR : r) || kinds.stays(f) || siege.blind(f)) continue;
    if (hidden(f)) { f.knock ||= 0.3 + Math.random() * 1.2; continue; }
    f.alert = true;
    f.calm = 0;
    if (keen && d > f.spec.sight * 0.7) { f.scent = SCENT; play("attack", Math.max(0.25, 1 - d / 34)); float(f, "!", "spot"); }
  }
}
// Survivors. A freed one walks with the hero and settles at home. As long as the real people are not there, one of balls and tubes.
const somebody = (o) => sparely(() => living(o)) || human(o);
let mate = null, homeAt = 0;
// laden: he has come home and has not looked yet at what he brought: so many seconds until he does. As soon as he stands at home he sees it in
// his backpack: one button puts it all away, or he closes it and keeps everything.
let laden = 0;
function unpack(dt) {
  if (s.zone) return void (laden = 0);
  // A room that is just growing is looked at first, and nobody is held up while he gets into his car.
  if (combat > 0 || job || placing || mate || panel.mode || s.riding || runner || bubble.busy || growth.busy || moment.on || workshop.busy || base.on || cars.busy || saddle.busy || siege.near(9)) return void (laden = 0.45);
  if ((laden -= dt) > 0) return;
  laden = 0;
  if (s.count["open:chest"] && spoils(s).length) panel.open("stock", { home: true, onClose: () => changed() });
}
function escort() {
  if (mate) { scene.remove(mate.g); dispose(mate.g); }
  mate = null;
  if (!s.follow) return;
  const r = somebody(FACES[s.follow.k]);
  scene.add(r.g);
  const { x, z } = s.follow, known = s.zone && Number.isFinite(x) && Number.isFinite(z);
  mate = { ...r, rig: r, t: "mate", k: s.follow.k, name: nameOf(s, s.follow.k), r: 0.3, size: 1, x: s.x, z: s.z, l: s.l || 0, dir: facing, phase: 0, move: 0, think: 0, still: 0 };
  // After a new start he goes on from where he had got to.
  if (!known) return beside();
  Object.assign(mate, { x, z, l: s.follow.l ?? (s.l || 0) });
  unstick(mate);
}
function beside() {
  if (!mate) return;
  mate.x = s.x - Math.sin(facing) * 0.9;
  mate.z = s.z - Math.cos(facing) * 0.9;
  mate.l = s.l || 0;
  mate.way = null;
  unstick(mate);
}
// Over the threshold and one step aside, see den.js.
function comeOut(m, dt) {
  m.idle = (m.idle || 0) + dt;
  if (den.step(m, dt)) m.then();
  ally.bear(m, dt, { crouch: den.site.bend?.(m.z - den.o.z) || 0 });
  m.g.position.set(m.x, m.high, m.z);
  m.g.rotation.y = m.dir;
}
// He has come home with the hero. Where he will sleep is told by the house, see homeOf() in estate.js.
function settle() {
  const { k } = s.follow;
  // raw: he has not been told yet where he may sleep. That is what he does next.
  s.folk[k] = { x: s.x, z: s.z, t: s.time, raw: 1 };
  if (!s.track || s.track === "main" || s.track === spotOf(s, k)) s.track = FOLK[k].line;
  s.follow = null;
  load();
}
// Whoever lives here, as he stands in the yard.
const resident = (k) => life.list.find((v) => v.k === k)?.o || world.objects.find((v) => v.folk === k);
// A guest stands in the yard. First he asks where he may sleep: in his own wing, or by the fire until it is built.
function meet(k) {
  const { bag, part, shed } = homeOf(s, k);
  bubble.ask(resident(k), TALK[k].tent, [bag ? "Пока у костра" : PARTS[part].name + (shed ? ": койка под навесом" : ": там комната"), () => housed(k)]);
}
// He knows where he sleeps: he gives away what he has fought with, and tells what he needs. Who has not said yet who he is says it
// first.
function housed(k) {
  const h = s.folk[k], t = TALK[k], words = met(s, k) ? [] : [t.who];
  if (!guest(s, k)) return;
  delete h.raw;
  const [x, z, rot] = homeOf(s, k).spot;
  Object.assign(h, { x, z, rot, t: s.time });
  if (!s.track || s.track === spotOf(s, k)) s.track = FOLK[k].line;
  for (const o of world.objects) if (o.folk === k) { if (o.rig) o.name = nameOf(s, k); else o.guest = false; }
  note(s, "housed");
  gainXp(60);
  play("chapter");
  banner(FOLK[k].name + ", " + FOLK[k].job, form(k, "Новый житель", "Новая жительница"));
  // What he has fought with is for the hero now, once.
  const [own] = FOLK[k].own, given = !s.count["own:" + k] && handOver(s, ...FOLK[k].own);
  s.count["own:" + k] = 1;
  bringOwn(k);
  changed(true);
  // First the title, then he speaks, and what he gives away goes over together with his words for it.
  if (given) { later.push({ t: TITLE + 0.2 + words.reduce((t, v) => t + long(v), 0), then: () => float(s, "+1 " + ITEMS[own].name, "good", own) }); words.push(t.gives); }
  words.push(t[line(s, k)?.id] || t.last);
  bubble.say(resident(k), words, 0, true);
}
// What only he has: without it his masterpiece could never be made again.
const owns = (k) => count({ ...s, zone: 0 }, k) > 0 || [...Object.values(s.gear), ...s.truck, ...s.gift, ...Object.values(s.rests).flat()].some((o) => o?.k === k);
function bringOwn(k) {
  for (const [t, n] of FOLK[k].brings || []) if (!owns(t) && !Object.keys(RECIPES).some((r) => RECIPES[r].cost[t] && owns(r))) { grant(s, t, n); return true; }
  return false;
}
// Somebody makes himself heard for the first time: a title, a word of the hero, and unless he is after somebody else's
// wishes already, that is what he follows now.
function call(p) {
  const [title, text] = WORDS[p].call;
  s.count[heard(p)] = 1;
  s.count.called = s.time;
  // The story is about him already: then it stays with the story.
  if (!voiced(s) && (s.track === "main" || errand(s)?.line !== s.track)) s.track = p;
  hudAt = 0;
  play("bell");
  banner("Где-то рядом живой человек", title);
  setTimeout(() => speak(text), 600);
  save();
}
// He is asked at home: what he has found, once, or what he needs next. A thing nobody is after yet can be followed from here.
const heardOf = {};
function chat(k) {
  if (guest(s, k)) return meet(k);
  const p = FOLK[k], t = TALK[k], e = line(s, k), o = resident(k), part = s.count["part:" + k], found = part !== undefined && s.time - part < 60 && heardOf[k] !== part, [given] = p.gifts[((s.count["parts:" + k] || 1) - 1) % p.gifts.length];
  if (bringOwn(k)) changed();
  if (found) { heardOf[k] = part; return bubble.say(o, t.gifts[given] || t.gifts[""], 3); }
  const text = t[e?.id === "saw" && !owns("engine") && owns("chainsaw") ? "old" : e?.id === "up3" && replaced(s, "gunbench") ? "forge" : e?.id] || t.last;
  if (!e || (sideways() && errand(s).line === e.line)) return bubble.say(o, text, 3);
  bubble.ask(o, text, ["Показать", () => { s.track = e.line; hudAt = 0; save(); }], null, { far: 3.5, last: 6 });
}
// ---------- getting somebody out ----------
// What the places look like, how many blows they take and who comes when it gets loud: den.js and the pictures it names.
function breakIn(o) {
  // Behind a locked door: that is opened like any other, see knocker.js.
  if (o.node && den.site?.door) return void knocks.use(o);
  // Against the door of the shop a shoulder will do.
  const tool = den.site?.lure ? findTool(s, "crowbar") || { k: "hands" } : o.node && findTool(s, o.node.tool);
  // The combine has to be won, then he opens it himself.
  if (den.siege || (den.site?.lure && patrol.early)) return fail(asks(o));
  if (foes.some((f) => !f.sleep && f.alert && !f.spec.timid && dist(f) < 9)) return fail("Сначала отбейтесь от зомби");
  // The way in is free since the last time, and he stands before it.
  if (led(s, o.who)) return invite.call();
  if (!tool) return fail(asks(o));
  // First he walks right before the door. A disc saw does not strike: it runs, and every bite of it counts.
  job = { o, t: s.open[o.t] || 0, long: 0, ...(tool.k === "cutter" || den.site.lure ? { long: 1e9, sound: den.site.lure ? (tool.k === "crowbar" ? "pry" : "shove") : "grind", bite: () => splinter(o, tool) } : {}) };
  way = { list: [], o: null, to: o.sill, age: 0 };
}
// What the hand button says before somebody who waits, or before a post that leads to him, if that is not the usual.
function asks(o) {
  const w = WORDS[o.leads || o.t], tool = o.node && findTool(s, o.node.tool);
  if (o.sill && den.siege) return den.note || (den.left ? w.need + den.left : w.wait);
  if (o.sill && den.site?.lure && o.node) return patrol.early ? w.early : findTool(s, "crowbar") ? w.open : w.bare;
  return o.leads ? w.post : !o.node ? "" : tool ? (tool.k === "cutter" && w.cut) || "" : (has("cutter") && w.disc) || w.need;
}
// He has nothing for it: once he says what he would need.
function lament(p) {
  const id = "once:" + p + ":tool";
  if (!WORDS[p].lack || s.count[id] || bubble.busy || combat > 0) return;
  s.count[id] = 1;
  speak(WORDS[p].lack);
}
// A blow at what shuts him in. Every one of them breaks something off, and what is off stays off, also after a new start.
function splinter(o, tool) {
  const { blows, force, crack, split, toll: dear, chips, spark = [9, 1, 0.075], loud, rush } = den.site, { door } = WORDS[o.t], was = s.open[o.t] || 0, n = (s.open[o.t] = Math.min(blows, was + (force?.(tool.k) || 1))), at = den.hit(was, n);
  shake = 0.09;
  for (const sound of [!powered(tool.k) && crack(tool.k), split?.(tool.k)]) if (sound) play(sound);
  burst(at.x, at.y, at.z, chips, ...spark);
  noise(loud);
  if (n < blows) { den.once(1, door[0]); if (was < blows / 2 && n >= blows / 2) { den.once(2, door[1]); rally(rush); } return save(); }
  job = null;
  doing.end();
  if (dear) toll(tool.k === "cutter" ? "saw" : "bar");
  unbar(o);
}
// Whoever has heard it comes running.
function rally(kinds) {
  play("groan", 1);
  lurk(world, s, kinds.length, { taken: foes }).forEach((p, i) => spawn(kinds[i], p.x, p.z, { id: "noise" + kinds.length + i + Math.floor(s.time), alert: true }));
}
// The way is free: it flies open, and he comes out.
function unbar(o) {
  const k = o.who;
  Object.assign(o, { empty: true, open: true, node: null });
  s.count["out:" + k] = 1;
  // met: they have talked, go: they are on their way.
  s.follow = { k, hp: 100, left: chaseOf(), met: 0, go: 0 };
  den.open();
  patrol.opened();
  escort();
  play("door");
  if (den.site.blows && !den.site.lure) {
    play("break");
    shake = 0.2;
    for (const f of foes) if (!f.sleep && !isBoss(f) && dist(f) < 13) f.alert = true;
  }
  // Whoever has held the combine for him has little left to dress his wounds with. There was something under the seat.
  if (o.t === "cab") { const rest = give(s, "bandage", 2); if (rest < 2) float(s, "+" + (2 - rest) + " " + ITEMS.bandage.name, "good", "bandage"); if (rest) dropped.lay([["bandage", rest]]); }
  // Out he comes, saves the hero, they talk, and then they fight their way out together.
  den.fetch(mate, () => moment.start(mate, () => converse(o.t, k)));
  changed();
}
const chaseOf = () => den.site.chase + (seasoned(s) ? 6 : 0);
// The talk after he is free, see invite.js. Nobody talks while one of them is upon them: first that is settled, so this is
// called again and again until he has begun.
function converse(p, k, dt) { invite.begin(mate, dt); }
// hard: a big one comes with them now and then.
function ambush(o, n, hard) {
  lurk(world, s, n, { by: o, taken: foes }).forEach(({ x, z }, i) => spawn(i % 3 === 1 ? "runner" : hard && !i && Math.random() < 0.35 ? "heavy" : "walker", x, z, { id: "noise" + i, alert: true }));
}
// What the people are after now. A step that is done is worth something, and a new voice waits for a quiet moment.
const lately = {};
function chores() {
  unroll();
  const quiet = !paused && combat <= 0 && !job && !placing && !s.zone && !mate && !siege.near(12);
  if (!quiet) homeAt = clock;
  // A guest wants to know where he may sleep. First the hero looks around.
  // Nobody asks him anything under a card or a title, or the plate with the buttons would lie below it or run away from his thumb.
  const read = quiet && $("banner").className !== "on" && !document.querySelector(".brought"), new1 = read && clock - homeAt > 1.4 && Object.keys(s.folk).find((k) => guest(s, k));
  if (new1) { if (!bubble.asks(resident(new1))) meet(new1); return; }
  if (read && s.step === STEPS.length && !s.count["told:end"] && !bubble.busy && clock - homeAt > 1.4) return ending();
  // Another voice, from under the ground: see circuit.js.
  if (quiet && circuit.calling(clock - homeAt) && !bubble.busy) return circuit.call();
  // And the little radio, which knows what has happened in the woods: see radio.js.
  if (read && !bubble.busy && radio.call(clock - homeAt)) return;
  for (const p of Object.keys(SPOT)) if (read && clock - homeAt > 0.5 && rested(s) && calling(s, p) && !s.count[heard(p)] && s.time - (s.count.called ?? -1e9) > 300) return call(p);
  for (const k of Object.keys(FOLK)) {
    const id = line(s, k)?.id || "", was = lately[k], done = "errand:" + (k === "gunsmith" ? "" : k + ":") + was;
    if (id === was) continue;
    if (was && was !== "lead" && was !== "tent" && id !== "lead" && !s.count[done]) { s.count[done] = 1; gainXp(25); play("task"); }
    lately[k] = id;
  }
}
// What the pump and the mine have brought lies on the shelves already. Who is near sees it.
let incomeAt = 1;
// What the masters of a settlement have made, wherever he is, see works.js.
function mastered(list) {
  if (!list.length) return void orders.done(list);
  // He learns half as much from it as from what he makes himself, and nothing from what they do without him.
  const his = list.filter((q) => !q.usual && !q.out);
  if (his.length) gainXp(Math.round(his.reduce((a, { k, n }) => a + taught(k, n), 0) / 2));
  orders.done(list);
  quests();
  changed();
}
function earned() {
  mastered(works.work(s));
  town.tick();
  const got = Object.entries(income(s));
  for (const [id, list] of got) {
    // That is read where the cart tips it out, see unloaded().
    if (id === "mine") continue;
    const o = world.objects.find((v) => v.t === (id === "pump" ? "well" : id));
    if (o && dist(o) < 12) Object.entries(list).forEach(([k, n], i) => float({ x: o.x, z: o.z + i * 0.5 }, "+" + n + " " + ITEMS[k].name + " на склад", "", k));
  }
  if (got.length) changed();
}
// What the cart of the mine tips out lies on the shelves already. Who stands near reads it there.
function unloaded(o, list) {
  if (!list || dist(o) > 12) return;
  if (!s.count["once:mine"]) { s.count["once:mine"] = 1; speak("Первая вагонетка пошла."); }
  const at = boxAt(o);
  burst(at.x, 0.4, at.z, [0x8b8790, 0x5a5660], 7, 0.6, 0.07);
  Object.entries(tally(list.map((k) => ({ k, n: 1 })))).forEach(([k, n], i) => float({ x: at.x, z: at.z + i * 0.5 }, "+" + n + " " + ITEMS[k].name + " на склад", "", k));
}

function removeCorpse(c) {
  c.lost = true;
  scene.remove(c.g);
  dispose(c.g);
  if (c.stain) { scene.remove(c.stain); c.stain.geometry.dispose(); c.stain.material.dispose(); }
}

// Fighting.
// What he strikes with: the first weapon in his hands. As long as he works by himself also the best one out of his backpack, before he goes for
// somebody with his fists.
const blade = () => bladeOf(s) || (auto ? s.bag[bladeIn(s)] : null) || null;
const weapon = (o = blade()) => (wields(o?.k) && ITEMS[o.k]) || { dmg: 3, rate: 0.5, reach: 1.45 };
// His left arm strikes with what it has in that hand, unless the thing is too heavy for one.
const inLeft = (o) => !!o && s.gear[grips(s.gear).left] === o && !TWO.includes(o.k);
// Through a slit goes a spear. Who hangs at the bars of his fence is reached with more than that.
const slit = (f, k) => k === "spear" || siege.through(f, k);
function closestFoe(range, k = blade()?.k) {
  let best = null, bd = range;
  for (const f of foes) {
    if (f.sleep || hidden(f) || f.hp <= 0) continue;
    const d = dist(f) - f.spec.size * 0.25 - (f === swingAt ? 0.4 : 0) + (f.spec.timid ? 0.8 : 0);
    // In rooms the nearest one is often behind a wall while another stands right here.
    if (d < bd && !(world.place && world.between(s, f, slit(f, k)))) { bd = d; best = f; }
  }
  return best;
}
// With the last drop of blood in him nobody stands up any more: what should fell him fells him, whatever the dice say.
const drop = (f) => { if (f.hp > 0 && f.hp < f.spec.hp * 0.08 && !isBoss(f)) f.hp = 0; };
// So soon after a blow of the hero he takes aim again, in seconds.
const ANGRY = 0.12;
// Whom he takes out of the dark with this blow, see stealth.js. In a car, on what he rides and with a running saw nobody is quiet.
let sly = null;
const stealth = quiet.createStealth({
  s, dist, hidden, project, foot, host: floats, button: $("hit"), get foes() { return foes; }, get sneaking() { return sneaking; }, get time() { return clock; }, get fights() { return combat > 0; },
  get busy() { return paused || placing || moment.on || taken2(); }, parted: (f) => !!world.between(s, f, slit(f, blade()?.k)), onScreen: (f) => onScreen(f),
  reach: () => (powered(blade()?.k) ? 0 : weapon().reach),
  hint(text, sec) { bubble.hint("sneak", text, sec); $("sneak").classList.add("glow"); setTimeout(() => $("sneak").classList.remove("glow"), 12000); },
});
// own: another weapon than the first one, if he has asked for it with its own button.
function attack(own = blade()) {
  if (taken2()) return;
  if (swing > 0 || paused || placing) return;
  // A tool with a motor runs as long as this is asked for.
  if (powered(own?.k)) { job = null; gunAt = 0; hold(own); return power.press(); }
  // Out of the dark he takes his knife, or else whatever he holds.
  const k = own?.k, w = weapon(own), f = (sly = stealth.prey()) || closestFoe(w.reach + 0.5, k);
  job = null;
  strikes = { o: own, left: inLeft(own) };
  // A heavy thing without the strength for it: he can hardly lift it, see exert() in skills.js.
  swing = swingLen = sly ? quiet.LONG : (w.rate / skill.tempo(s)) * (skill.limp(s, k) ? skill.LIMP.slow : 1);
  struck = false;
  swingAt = f;
  gunAt = 0;
  out = false;
  loader.breaks();
  hold((sly && s.gear.knife) || (strikes.left || !own ? atRest() : own), snatch(k));
  if (f) { facing = Math.atan2(f.x - s.x, f.z - s.z); eyed = f; eyedAt = 0.14; }
  // One hears it when it flies, see strikeOut().
  if (!hero.fine) play("swing", sly ? 0.35 : 1);
}
// What he strikes with is in his hand long before the blow lands: in so many seconds he has snatched it from where it hangs.
const snatch = (k) => Math.min(0.18, swingLen * landsAt(k) * 0.6);
function strike() {
  const own = strikes.o, k1 = own?.k, w = weapon(own), f = swingAt && foes.includes(swingAt) ? swingAt : closestFoe(w.reach, k1);
  if (!f || dist(f) > w.reach + f.spec.size * 0.45) return;
  // A spear fits through a slit, everything else stops at the wall.
  if (world.between(s, f, slit(f, k1))) return play("clang");
  // A master of close combat: every fourth blow of a held button is a heavy one.
  combo++;
  const mighty = skill.mighty(s) && combo > 0 && combo % 4 === 0, faint = skill.limp(s, k1);
  // Every blow of the sledge takes food and water out of him, and the two bars show it.
  if (w.toll) { if (skill.exert(s, k1)) strain("spent"); else tired(); hudAt = 0; }
  const dark = sly === f && !f.alert && !f.act, n = kinds.takes(f, dark ? quiet.takes(f, !wields(k1) && !s.gear.knife, isBoss(f)) : Math.round(w.dmg * skill.force(s) * (faint ? skill.LIMP.weak : 1) * (buffed(s, "fierce") ? 1.25 : 1) * (mighty ? 1.8 : 1) * (1 - (f.spec.armor || 0)) * (0.92 + Math.random() * 0.16)), k1, mighty);
  if (!n) return;
  f.hp -= n;
  drop(f);
  f.alert = true;
  f.calm = 0;
  f.flash = 0.16;
  siege.hit(f);
  // A blow hurts him, it does not hold him up: he comes on and strikes back all the same, and sooner than he would have. Whoever does
  // not want to be hit has to roll away. Only one out of the dark or with the whole weight throws him back.
  const full = (mighty || dark) && !isBoss(f) && !isBig(f), d = Math.max(0.2, dist(f)), k = isBoss(f) ? 0.8 : isBig(f) ? 1 : full ? 3.6 : 1;
  // He is thrown where the weapon goes: to the side as well, and as far as ever.
  const way = blowOf(hero), b = way ? turnedBy(f, way, d) : { x: (f.x - s.x) / d, z: (f.z - s.z) / d };
  f.push = { x: b.x * k, z: b.z * k };
  if (way && !f.spec.animal) { thrown(f, b.x, b.z, way.up, (isBoss(f) ? 0.25 : isBig(f) ? 0.5 : 1) * (dark ? 0.4 : way.heavy || mighty ? 1.25 : 0.8), stopOf(k1)); landed(hero, k1); }
  if (full && f.act) { f.act = 0; f.wait = 0.55; } else if (!f.spec.timid && !isBoss(f) && !isBig(f)) f.wait = Math.min(f.wait, ANGRY + leadOf(f));
  if (!isBoss(f) && ((skill.stuns(s) && Math.random() < 0.15) || (w.stun && !faint && combo > 0 && combo % w.stun === 0))) { f.stun = 1.4; f.act = 0; }
  // Whoever outlives it reels for a moment: time enough for one more, or to get away.
  if (dark && !isBoss(f)) f.stun = quiet.DAZED;
  f.quiet = dark && f.hp <= 0;
  play(dark ? "stab" : "hit");
  if (!dark) noise(0, s, 5);
  // In the picture that keeps still nothing of it shakes.
  if (!s.steady) { shake = mighty ? 0.26 : way?.heavy ? 0.08 : 0.13; if (way?.heavy) nod.hit(0.1); }
  if (!dark || f.hp > 0) combat = 6;
  burst(f.x, bleeds(f), f.z, [0x6b1010, 0x861a14, 0x450a0a], 6, 0.8, 0.075);
  float(f, dark ? (f.hp > 0 ? n + " скрытно" : "Тихо") : mighty ? n + " мощно" : String(n), dark || mighty ? "crit" : "hit");
  // A long one goes on into whoever stands behind him.
  const way1 = Math.atan2(f.x - s.x, f.z - s.z), next1 = w.through && !dark && foes.find((o) => o !== f && !o.sleep && !hidden(o) && !o.spec.timid && dist(o) > dist(f) && dist(o) < w.reach + 0.9 && Math.cos(Math.atan2(o.x - s.x, o.z - s.z) - way1) > 0.95 && !world.between(s, o));
  const n1 = next1 && kinds.takes(next1, Math.round(n * 0.85 * (1 - (next1.spec.armor || 0))), k1, mighty);
  if (n1) {
    next1.hp -= n1;
    Object.assign(next1, { alert: true, calm: 0, flash: 0.16, push: { x: f.push.x * 0.8, z: f.push.z * 0.8 } });
    burst(next1.x, bleeds(next1), next1.z, [0x6b1010, 0x861a14, 0x450a0a], 5, 0.8, 0.07);
    float(next1, String(n1), "hit");
  }
  // Out of the dark it costs the blade nothing, and only whoever stands right beside him notices.
  if (!dark && wearOut(s, own)) { play("break"); fail("Оружие сломалось" + (bladeOf(s) ? ". В руках " + ITEMS[bladeOf(s).k].name.toLowerCase() : "")); changed(); }
  for (const other of foes) if (!other.spec.animal && !hidden(other) && dist(other, f) < (dark ? quiet.NEAR : other.busy ? 2.2 : 5)) { if (dark && other !== f && !other.alert) float(other, "!", "spot"); other.alert = true; }
  if (n1 && next1.hp <= 0) kill(next1);
  if (f.hp <= 0) kill(f);
}
// Where a blow throws him: away from the hero and along with the weapon, one metre long.
function turnedBy(f, { side, ahead }, d) {
  const c = Math.cos(facing), n = Math.sin(facing), x = (f.x - s.x) / d + (side * c + ahead * n) * 1.1, z = (f.z - s.z) / d + (ahead * c - side * n) * 1.1, l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l };
}
// Nothing left in him for it: he is told so, but not at every blow.
let tiredAt = -99;
function tired() {
  strain("weak");
  if (clock - tiredAt > 6) { tiredAt = clock; float(s, s.water < s.food ? "Нет сил: попейте" : "Нет сил: поешьте", "warn"); }
}
// The chainsaw, see power.js.
const STILL = { run: 0, load: 0, fell: 0, sway: 0, pull: 0, step: 0, move: 0, crouch: 0 };
const power = createPower({
  s, burst, float, noise, kill, say, changed, play, hidden, isBoss, isBig, dist, chop, fail, takes: (...a) => kinds.takes(...a), gap: (o) => gap(o), reachOf: (o) => reachOf(o),
  get foes() { return foes; }, get world() { return world; }, get facing() { return facing; }, set facing(a) { facing = a; }, front: (p) => bringUp(p),
  lay: (list) => dropped.lay(list), puff: (x, y, z, hex, wide, long) => puffs.add(x, y + floorY, z, hex, wide, long), shake: (v) => (shake = Math.max(shake, v)), fight: () => (combat = 6), shove: (dx, dz) => slide(s, dx, dz, girth(), "hero"),
});
// Firearms. The gun in front has its own button, so the melee weapon stays at hand.
const gun = () => specOf(gunOf(s));
// The one his button stands for: one that has jammed only when no other one fires.
const pulled = () => gunOf(s) || inHands(s).find((o) => isGun(o.k)) || null;
const sparks = Array.from({ length: 6 }, () => { const m = new T.Mesh(new T.BoxGeometry(0.035, 0.035, 1), new T.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, depthWrite: false, fog: false, toneMapped: false })); m.visible = false; m.life = 0; scene.add(m); return m; });
const flash = new T.Sprite(new T.SpriteMaterial({ map: flameTex, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
flash.visible = false;
scene.add(flash);
// o: who shoots, and where he looks.
function tracer(x, z, o = s, dir = facing) {
  const from = o === s && guns.mouth(v3), m = sparks.reduce((a, b) => (b.life < a.life ? b : a)), ox = from ? from.x : o.x + Math.sin(dir) * 0.95, oz = from ? from.z : o.z + Math.cos(dir) * 0.95, l = Math.hypot(x - ox, z - oz);
  m.position.set((x + ox) / 2, from ? from.y * 0.7 + (1.2 + floorY) * 0.3 : 1.3 + floorY, (z + oz) / 2);
  m.rotation.set(0, Math.atan2(x - ox, z - oz), 0, "YXZ");
  m.scale.set(1, 1, l);
  m.life = 0.07;
  m.visible = true;
}
// The trace of a bullet of somebody else, from his barrel to where it ends. long: it has hit him, and that one stays a little longer.
function streak(f, x, y, z, long = false) {
  const a = mouthOf(f, v3), m = sparks.reduce((b, c) => (c.life < b.life ? c : b)), dx = x - a.x, dy = y - a.y, dz = z - a.z, l = Math.hypot(dx, dy, dz);
  m.position.set(a.x + dx / 2, a.y + dy / 2, a.z + dz / 2);
  m.rotation.set(-Math.asin(dy / (l || 1)), Math.atan2(dx, dz), 0, "YXZ");
  m.scale.set(1.5, 1.5, l);
  m.life = long ? 0.16 : 0.085;
  m.visible = true;
}
function muzzle(o, dir) { flash.position.set(o.x + Math.sin(dir), 1.32 + foot(o), o.z + Math.cos(dir)); flash.scale.setScalar(1); flash.life = 0.045; }
const URGENT = 4;
function aimAt(range) {
  let best = null, bd = range;
  for (const f of foes) {
    if (f.sleep || hidden(f) || f.hp <= 0 || (f.spec.timid && dist(f) > range * 0.8)) continue;
    const turn = Math.abs(Math.atan2(Math.sin(Math.atan2(f.x - s.x, f.z - s.z) - facing), Math.cos(Math.atan2(f.x - s.x, f.z - s.z) - facing)));
    // One who fires at him counts as so much nearer than he is. Behind his bags nothing gets at him.
    if (kinds.posts.shut(f)) continue;
    const d = dist(f), score = d + turn * 1.2 + (f.spec.animal ? 2 : 0) - (f.kind === "sentry" && f.alert ? URGENT : 0);
    if (d <= range && score < bd + 3 && (!best || score < bd) && !world.between(s, f, true)) { bd = score; best = f; }
  }
  return best;
}
// Whom his next shot would go to, however far he is: only while somebody fires from his post. Asked in every picture and looked at now and then.
let hunt7 = null, huntAt = -9;
function quarry() {
  if (!kinds.posts.some || !gunOf(s)) return null;
  if (clock - huntAt > 0.1 || clock < huntAt) { huntAt = clock; hunt7 = aimAt(gun().range); }
  return hunt7 && foes.includes(hunt7) ? hunt7 : null;
}
// Once he hears what to do with nothing to shoot and no workbench for guns.
function improvise() {
  if (s.count["once:zipgun"] || gunOf(s) || spareGun(s) >= 0 || built(s, "gunbench")) return;
  s.count["once:zipgun"] = 1;
  // Not under the card that tells him what he brought home, and not into his own words.
  setTimeout(() => speak("Соберу самопал: бревно, гвозди, болт, изолента."), document.querySelector(".brought") || s.zone ? 7000 : 1200);
}
// Something comes to the front: the second gun, or the saw. It takes him a moment until he can shoot with it, with quick hands hardly any.
function bringUp(p) {
  if (!front(s, p)) return false;
  gunAt = spun = 0;
  levels();
  // Whatever he takes stays in his hands for a while, and it takes as long as he needs until he can shoot.
  out = isGun(s.gear[gunPlace(s)]?.k); calmed = 0; guns.plan(gunCd);
  note(s, "swap");
  play("equip");
  changed();
  hudAt = 0;
  return true;
}
// So long the picture on the button grows to its full size: then he can shoot.
function levels() {
  const sec = skill.swap(s), b = $("fire");
  gunCd = Math.max(gunCd, sec);
  b.style.setProperty("--draw", sec + "s");
  b.classList.remove("draws"); void b.offsetWidth; b.classList.add("draws");
}
// Another gun that he has with him and that shoots. What lies in his other hand comes to the front by itself, see gunPlace() in inhand.js. Else one comes
// out of the backpack, at home from the shelves as well, and the one that was there lies where this one was. Nothing if there is none.
function another() {
  if (gunOf(s)) return true;
  const list = spareGun(s) < 0 && knows(s) ? s.chest : s.bag, i = bestGun(s, list);
  return i >= 0 && equip(s, list, i);
}
// The gun in front is used up: it has jammed, and only the one he has nailed together himself is gone, see gunmods.js. With another one in his hands he
// goes on with that at once, as long as his thumb stays down.
// The gun that has just broken stays on its button for a moment: the next tap of his thumb is still meant for it, and not
// for the ground behind.
let ruin = null, ails = false;
function snapped(o) {
  const { k } = o, gone = !inHands(s).includes(o), part = gone ? salvage(s, k, !!s.zone, (v) => dropped.lay([[v, 1]])) : null;
  due = false;
  if (!gunOf(s)) { firing = false; keys.delete("KeyQ"); }
  gunAt = 0;
  play(gone ? "snap" : "jam");
  const x = s.x + Math.sin(facing) * 0.7, z = s.z + Math.cos(facing) * 0.7;
  if (gone) burst(x, 1.25, z, [0x3c464c, 0x75838a, 0x7d5a3c], 12, 1.1, 0.08); else for (let i = 0; i < 3; i++) puffs.add(x, 1.3 + i * 0.07, z, 0x8a9094, 0.34, 0.7);
  // Another one comes at once. Without one he looks at it, hits it, and lets it hang.
  ruined = !gone && !gunOf(s) ? o : null;
  if (another()) { ruined = null; gunCd = 0; levels(); guns.plan(gunCd); out = true; float(s, broke(k, o) + ". В руках " + (gunOf(s).k !== k ? gun().name.toLowerCase() : gun().she ? "следующая" : "следующий"), "warn"); }
  else { float(s, wanted(s, k, o), "warn"); improvise(); if (gone) ruin = { k, at: clock }; else guns.jam(); }
  if (part) float(s, "+1 " + ITEMS[part].name, "good", part);
  changed();
}
// He pulls, and nothing happens. What he has found meanwhile helps him out, and without that one line says what would.
function stuck() {
  firing = due = false;
  if (gunCd > 0) return;
  gunCd = 0.6;
  if (another()) { play("equip"); say(ITEMS[gunOf(s).k].name + " в руках"); return changed(); }
  play("jam", 0.7);
  say(wanted(s, pulled().k, pulled()));
}
// due: he has pulled, and it goes off as soon as the barrel is up. lifting: so long that still takes.
let wideAt = -9, due = false, lifting = 0;
function fire() {
  const g = pulled(), it = specOf(g);
  // Just hit: for a moment he cannot aim.
  if (taken2() || kinds.posts.dazed) return;
  if (!g || gunCd > 0 || swing > 0 || paused || placing) return;
  if (jammed(g)) return stuck();
  // Nothing in it: he loads it, and as long as his thumb stays down he goes on with it then.
  if (front1(g).empty) { due = false; out = fetch = true; calmed = 0; return; }
  const f = aimAt(it.range);
  job = null;
  // Whoever he meant is out of sight before the barrel was up: then it is not kept for the next one.
  // As long as somebody who keeps a post is awake he waits with the barrel up, and it goes off as soon as one of them shows himself.
  if (!f && kinds.posts.on) {
    const waits = held?.look === looks(g) ? 0 : guns.quick(Object.keys(s.gear).find((p) => s.gear[p] === g));
    if (waits > 0) { lifting = Math.max(lifting, waits); guns.plan(waits, false); }
    gunAt = Math.max(gunAt, 1.9); due = false; out = true; calmed = 0;
    return hold(g);
  }
  if (!f) { due = false; if (!firing || (it.auto && clock - shotAt < 4)) return; firing = false; return say("Цели не видно" + (s.zone ? "" : ". Стреляйте через бойницу или окно")); }
  facing = Math.atan2(f.x - s.x, f.z - s.z);
  eyed = f; eyedAt = 0.14;
  if (it.spin) { gunAt = 2.5; hold(g); if (spun < it.spin) return; }
  // Before it goes off it has to be in his hands, and a long barrel has to be up.
  const at = Object.keys(s.gear).find((p) => s.gear[p] === g), waits = Math.max(gunAt <= 0 ? it.lift || 0 : 0, held?.look === looks(g) ? (due ? 0 : guns.hurry(at)) : guns.quick(at));
  if (waits > 0) lifting = Math.max(lifting, waits);
  if (lifting > 0) { gunAt = 2.5; due = out = true; return hold(g, lifting); }
  due = false;
  const sure = calm(s, clock - shotAt), fresh1 = sure ? 1.5 : 1, moves = Math.hypot(...going) > 0.1;
  shotAt = clock;
  if (loader.t !== null) broken++;
  const last = loader.fired();
  gunCd = last ? SETTLE : rateOf(s, g);
  gunAt = 2.5;
  out = true; calmed = 0;
  recoil = 1;
  shake = Math.max(shake, guns.jolt(g.k));
  guns.shot(gunCd, last);
  play(it.sound || (it.spread ? "blast" : "shot"));
  hold(g);
  if (!hero.fine) { flash.position.set(s.x + Math.sin(facing), 1.32 + floorY, s.z + Math.cos(facing)); flash.scale.setScalar(it.spread ? 1.5 : 1); flash.life = it.quiet ? 0 : it.auto ? 0.04 : 0.06; }
  // Everyone in line or in the cone gets a share. A bullet hits or goes past, in the cone everybody has his own luck.
  const lucky = (o) => sure || Math.random() * 100 < sureOf(s, g, dist(o) / it.range, moves, sneaking) * kinds.posts.half(o);
  const all = [f, ...foes.filter((o) => { if (o === f || o.sleep || hidden(o) || dist(o) > it.range || o.spec.timid) return false; const a = Math.atan2(o.x - s.x, o.z - s.z) - facing, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return off < (it.spread || (it.pierce ? 0.09 : 0)) && !world.between(s, o, true); }).sort((a, b) => dist(a) - dist(b))].slice(0, it.spread ? 4 : it.pierce || 1);
  const hits = it.spread ? all.filter(lucky) : lucky(f) ? all : [];
  kinds.posts.fired(!it.quiet);
  // What goes past somebody behind his bags goes into the bags, and no word is needed for it.
  if (!hits.length && !kinds.posts.graze(f)) wide(f, it);
  for (const o of hits) {
    const far = it.spread ? Math.max(0.35, 1 - dist(o) / (it.range * 1.35)) : 1, sly = it.quiet && !o.alert ? 2 : 1, n = kinds.takes(o, Math.round(it.dmg * far * fresh1 * sly * (it.pierce || sly > 1 ? 1 : 1 - (o.spec.armor || 0)) * (0.92 + Math.random() * 0.16)), g.k), d = Math.max(0.2, dist(o)), k = o.keeps ? 0 : it.auto ? 0.6 : isBoss(o) ? 0.5 : it.spread ? 5 : 1.6;
    tracer(o.x, o.z);
    if (!n) continue;
    o.hp -= n;
    drop(o);
    o.flash = 0.16;
    o.push = { x: ((o.x - s.x) / d) * k, z: ((o.z - s.z) / d) * k };
    burst(o.x, bleeds(o) + 0.05, o.z, [0x6b1010, 0x861a14, 0x450a0a], 6, 0.9, 0.07);
    float(o, sly > 1 ? n + " скрытно" : String(n), fresh1 > 1 || sly > 1 ? "crit" : "hit");
    if (it.quiet || o.busy) { o.alert = true; o.calm = 0; }
    if (o.hp <= 0) kill(o);
  }
  // Whoever is busy at the wall hears a shot from afar only when it is meant for him or for the one beside him.
  if (!it.quiet) for (const o of foes) if (o.busy && dist(o, f) < 2.2) { o.alert = true; o.calm = 0; }
  combat = 6;
  // The shot is heard far away.
  if (it.quiet) { for (const o of foes) if (!o.sleep && !hidden(o) && dist(o, f) < 2) { o.alert = true; o.calm = 0; } } else noise(14);
  note(s, "shot");
  const had = g.w;
  if (spend(s)) snapped(g); else if (g.w === had) shines($("fire"));
}
// A shot that has cost the gun nothing: its ring shines for a moment.
function shines(el) { el.classList.remove("free"); void el.offsetWidth; el.classList.add("free"); }
// A miss: the bullet goes past him and throws up some dust.
function wide(f, it) {
  const d = Math.max(0.5, dist(f)), side = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.3), nx = (f.x - s.x) / d, nz = (f.z - s.z) / d, x = f.x + nx * 1.8 - nz * side, z = f.z + nz * 1.8 + nx * side;
  tracer(x, z);
  burst(x, 0.1, z, [0x9a8a70, 0x7a6c56, 0xb5a78c], 7, 0.75, 0.085);
  if (clock - wideAt < (it.auto ? 0.5 : 0)) return;
  wideAt = clock;
  float(f, "Мимо", "miss");
  play("miss", 0.8);
}
// The ring around its button closes together with the line under his feet.
let ring7 = null;
function ringed(share) { if (share === ring7) return; const b = $("fire"); if (share === null || ring7 === null) b.classList.toggle("fills", share !== null); if (share !== null) b.style.setProperty("--fill", share.toFixed(3)); ring7 = share; }
// How often something has torn him away from loading: then his hands are somewhere else from one picture to the next, see handle().
let broken = 0;
// The gun in front, and so long he needs to load it.
const front1 = (g) => { loader.take(magOf(g) ? g : null, fillOf(s, g)); return loader; };
// He loads it by himself, also while he walks. A blow, a roll, work and everything else that takes his hands breaks it off, and he begins anew.
function loads(dt) {
  const g = gunOf(s);
  // Nothing he could load: whatever he was at is over.
  if (!g) { loader.take(null); fetch = false; guns.load(null); return ringed(null); }
  const what = front1(g).step(dt, swing <= 0 && !job && !roll && !placing && !powered(held?.k) && !taken2(), !hero.fine || guns.ready(looks(g)));
  if (what === "off") broken++;
  fetch = what === "wants" || (fetch && loader.empty && loader.t === null);
  if (what === "done") { doing.end(); guns.load(null); $("fire").classList.remove("filled"); void $("fire").offsetWidth; $("fire").classList.add("filled"); }
  guns.load(loader.share);
  ringed(loader.share);
  if (loader.t !== null || fetch) calmed = 0;
}
function gunTick(dt) {
  gunCd -= dt;
  const turning = gun()?.spin && (firing || keys.has("KeyQ"));
  spun = Math.max(0, Math.min(gun()?.spin || 0, spun + (turning ? dt : -dt * 1.5)));
  gunAt -= dt;
  recoil = Math.max(0, recoil - dt * 6);
  lifting -= dt;
  loads(dt);
  if (gunAt <= 0) due = false;
  if (firing || keys.has("KeyQ") || (due && lifting <= 0)) fire();
}
// The red light of a laser goes with the gun in his hand, see gunbeam.js. Nothing of it is there without one.
let stop = null, stopAt = 0;
function glare(dt) {
  const on = gunAt > 0 && swing <= 0 && !!gun()?.beam && held?.look === looks(gunOf(s)) && !!held.m && !guns.draws;
  if (!on) return void beam?.off(dt);
  beam ??= createBeam(scene, { thick: 1.7 });
  if ((stopAt -= dt) < 0) { stopAt = 0.1; stop = inWay(LONG + 1); }
  beam.shine(held.m, gunOf(s).k, dt, stop);
}
// Who or what stands right before his barrel, at most so far away: a place, or nothing.
function inWay(far) {
  const n = Math.sin(facing), c = Math.cos(facing), at = (d) => ({ x: s.x + n * d, z: s.z + c * d, l: s.l || 0 });
  let free = 0, to = far;
  for (const f of foes) {
    const x = f.x - s.x, z = f.z - s.z, d = x * n + z * c;
    if (d > 0 && d < to && Math.abs(x * c - z * n) < 0.3 * f.spec.size && !f.sleep && f.hp > 0 && !hidden(f) && !apart(f, s)) to = d;
  }
  if (!world.between(s, at(to), true)) return to < far ? at(to) : null;
  for (let i = 0; i < 5; i++) { const mid = (free + to) / 2; if (world.between(s, at(mid), true)) to = mid; else free = mid; }
  return at(to);
}
function kill(f) {
  if (kinds.last(f)) return;
  foes.splice(foes.indexOf(f), 1);
  s.dead.push(f.id);
  play(f.spec.animal ? "wolf" : "die", f.quiet ? 0.3 : 1);
  gainXp(quiet.xpOf(f));
  if (f.quiet) note(s, "quiet");
  if (!f.spec.animal) s.kills++;
  float(f, "+" + quiet.xpOf(f) + " опыта", "xp");
  scene.add(f.g);
  f.g.visible = true;
  const c = { t: "corpse", g: f.g, rig: f.rig, beast: f.spec.animal || f.spec.low, x: f.x, z: f.z, l: f.l || 0, y: foot(f), r: 0, fall: 0, ...(f.reel && falls(f, f.push.x, f.push.z)), name: f.spec.name, age: 0, store: { list: f.spec.animal ? skill.butcher(s, lootFor(f.spec.loot)) : f.spec.boss ? lootFor(f.spec.loot) : carries(s, f.spec, world.odd) }, size: f.spec.size };
  c.stain = new T.Mesh(new T.PlaneGeometry(1.7, 1.7), new T.MeshBasicMaterial({ map: stain, transparent: true, depthWrite: false, opacity: 0 }));
  c.stain.rotation.x = -Math.PI / 2;
  c.stain.position.set(f.x, c.y + 0.035, f.z);
  scene.add(c.stain);
  corpses.push(c);
  siege.fell(f, c);
  // What he has fired with stays in his hands, or it has had its day.
  if (f.kind === "sentry") yields7(f, c, kinds.posts.mild(f), helpers);
  // Whoever has nothing on him does not lie about for long.
  if (!c.store.list.some(Boolean)) { c.empty = true; c.age = 1e3 - 25; }
  if (corpses.length > (world.place ? 14 : 10)) removeCorpse(corpses.shift());
  if (!f.spec.animal) event("kill");
  if (!f.spec.animal) event("kill:" + s.zone);
  if (f.guard && !s.zone) event("kill:home");
  event("kill:" + f.kind);
  // Whoever rules a place has one with him.
  if (["boss", "zero", "commandant", "storekeeper", "tug"].includes(f.kind)) blueprint(9);
  if (f.kind === "boss" && s.zone === 3) banner("Депо свободно", "Смотритель повержен");
  if (f.kind === "zero") banner("Больница свободна", "Нулевой пациент повержен");
  kinds.gone(f);
  if (f.kind === "commandant") banner("Бункер свободен", "Комендант повержен");
  if (f.kind === "storekeeper") banner("Ключ от сейфа у вас", "Кладовщик повержен");
  if (f.kind === "tug") banner("Ключ от мастерской у вас", "Буксир повержен");
  save();
}
// What he wears where the blow has landed takes it, see wear.js: its sign under the map jumps, and when nothing is left of it it is gone,
// with one line and a sound of its own. A trained smith keeps his things so well that some blows do them no harm.
function rip(n, by) {
  const hit = tear(s, spared(s) ? 0 : harm(n, !by ? 0 : isBoss(by) ? 2 : +isBig(by)));
  if (!hit) return;
  if (hit.gone) {
    play(soundOf(hit.k));
    if (!runner) float(s, endOf(hit.k), "warn", hit.k);
    else { runner.run.armor = guard(s); onRoad(endOf(hit.k), hit.k); }
  }
  // From a third downwards one can see it on him, and in the end he stands there without it.
  if (!runner && (hit.gone || hit.rags)) changed();
  wear.flash(hit.slot);
}
// On the road a bite is a blow and a fall as well. lost: what it took from him, so what he wears has softened it already. Whom his
// motorcycle only brushes aside does not reach him.
function bitten(lost) {
  const n = lost / (1 - guard(s) / 100);
  if (lost > 0.5 && !(runner?.run.by === "moto" && n < 9)) rip(n, null);
}
// One line in the picture of the run, for something that happens to his things there.
function onRoad(text, k) {
  const el = document.createElement("span");
  el.className = "rent";
  el.textContent = text;
  el.insertAdjacentHTML("afterbegin", panel.art(k));
  document.getElementById("run")?.append(el);
  setTimeout(() => el.remove(), 2800);
}
// by: who it was, null for a thing or a fall, 0 for what only soaks through: acid, fire and gas do not tear anything.
function damage(n, from, by = null) {
  // He lies on the ground already, thrown out of his saddle: until he is up again nobody hits him once more.
  if (saddle.safe) return;
  // On the motorcycle its plates take half of every blow and every fall, and behind the ram nobody big gets at him.
  const kit = saddle.way === "ride" && saddle.on === "moto" ? gear.kitOf(s) : {};
  if (kit.plates) n *= 0.5;
  const d = Math.max(1, Math.round(n * (1 - guard(s) / 100)));
  s.hp -= d;
  hurt = 0.35;
  shake = 0.22;
  combat = 6;
  regen = 0;
  play("hurt");
  float(s, "−" + d, "hurt");
  burst(s.x, 1.2, s.z, [0x7a1512], 4, 0.6, 0.06);
  if (by !== 0) rip(n, by);
  // Whoever beats his hands against iron hurts himself. It never is his end.
  if (by?.spec && attire.thorns(s) && dist(by) < 2.4) { by.hp = Math.max(1, by.hp - attire.thorns(s)); by.flash = 0.16; burst(by.x, 1.2, by.z, [0xffd890, 0xffb050], 5, 1.1, 0.04); }
  if (by) note(s, "struck");
  if (job && !job.o.spec) job = null;
  sitting.hit();
  if (s.hp <= 0) return die(from);
  // Whoever is hit on a bicycle or a motorcycle does not sit on it any more.
  if (n >= 3 && saddle.way === "ride" && !(kit.ram && by && isBig(by))) saddle.fall(foes.filter((f) => f.alert && dist(f) < 3).sort((a, b) => dist(a) - dist(b))[0] || null);
}
function die(from) {
  if (skill.rises(s) && !s.risen) {
    // Once per outing the hero gets back up and shoves everyone away.
    s.risen = true;
    s.hp = Math.round(maxHp(s) / 2);
    s.food = Math.max(s.food, 15);
    s.water = Math.max(s.water, 15);
    for (const f of foes) if (!f.sleep && !hidden(f) && dist(f) < 4) { const d = Math.max(0.2, dist(f)); f.push = { x: ((f.x - s.x) / d) * 7, z: ((f.z - s.z) / d) * 7 }; f.act = 0; f.stun = 1.6; }
    play("level");
    return banner("Ещё не конец", "Вы поднялись на ноги");
  }
  s.hp = 0;
  auto = hitting = firing = false;
  gunAt = 0;
  beam?.off();
  paused = true;
  setDanger(false);
  play("death");
  const out = !!s.zone, foe = foes.filter((f) => f.alert && !hidden(f) && dist(f) < 3).sort((a, b) => dist(a) - dist(b))[0], end = perish(out), { who, home } = end;
  const left = who ? who.name + form(who.k, " отбился и ждёт вас там, где вы его нашли.", " отбилась и ждёт вас там, где вы её нашли.") : "";
  if (out) { topple(foe); return doom("Причина: " + from, { ...end, more: left.slice(0, -1) }, comeTo); }
  // At home he is not dead: he comes to in his house, and nothing is lost.
  const stuck = home?.lack.length ? " Склад полон, часть вещей осталась " + stayed(home.lack) + ". " + wider(s) + "." : "";
  panel.open("dialog", { title: "Вы потеряли сознание", text: "Причина: " + from + ". Вы очнётесь в доме, все вещи целы." + stuck + (left && " " + left), actions: [["Очнуться дома", comeTo]] });
}
// One rule for the fog and for every place out there: he is at home, what was in his backpack is gone, what he has in his hands and on
// himself is not, and what he has come on is home as well with all that lies in its box, on the shelves by now. It is written down in
// this very moment: when the page is loaded again nothing of it comes back. out: false when it has happened in his own yard, then he
// keeps everything. Returns what the card has to tell: lost, home: what has got to the shelves, who: whom he had at his side. at: where on a
// road he has fallen, see fallen.js: there his backpack stands from now on.
function perish(out, at = null) {
  const who = mate, lost = afterDeath(s, out, at);
  if (!out) saddle.forget();
  siege.faint();
  carried(s);
  bound();
  if (out) fallen(s);
  Object.assign(s, { zone: 0, risen: false, dead: [] });
  s.trips++;
  // What has come home in the box of what he rode waits for him there.
  const home = null;
  delete s.took;
  [s.x, s.z] = RECOVER;
  // Should the page go away before he has seen the card, he is told at the next start: nothing of his ever just vanishes.
  if (out) s.news = { ...s.news, died: true };
  save();
  return { lost, home, who };
}
// The card, over the picture that gets dark and red, see doom.js. then: what happens when he taps on.
let trunk = null;
function doom(why, { lost, home, more }, then) {
  trunk = home;
  document.body.classList.add("dead");
  panel.open("dialog", { look: "doom", title: BROUGHT, body: verdict({ why, lost, more, art: (k) => panel.art(k) }), actions: [["Домой", then]], onClose() { grave = null; document.body.classList.remove("dead"); } });
  // With a keyboard one key is enough as soon as the card is there, and not before: he may still be hammering on it.
  if (window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) setTimeout(() => document.querySelector("#overlay.doom .stack button")?.focus({ preventScroll: true }), 1500);
}
// He falls: away from the one who has got him, on his back or on his face. Everything else stands still. For the game he is at home
// already, so only where his figure stands counts here.
let grave = null;
function topple(foe) {
  const p = hero.g.position, a = foe ? Math.atan2(p.x - foe.x, p.z - foe.z) : facing + Math.PI, front = Math.cos(a - facing) < 0.2, off = saddle.way ? 0.9 : 0.35;
  grave = { t: 0, from: p.clone(), to: [p.x + Math.sin(a) * off, floorY + 0.14, p.z + Math.cos(a) * off], turn: hero.g.rotation.y, over: front ? -1.42 : 1.42, arms: hero.arms.map((v) => v.up.rotation.z), eye: cam.position.clone() };
  // What was drawn on the ground for him he needs no more.
  ring.visible = foeRing.visible = arrow.visible = false;
  signs.show([], foot);
}
function falling(dt) {
  const { from, to, turn, over, arms, eye } = grave, t = (grave.t += dt), ease = (v) => { v = Math.min(1, v); return v * v * (3 - 2 * v); }, u = ease(t / 0.5), near = ease(t / 1.5) * 0.16;
  hero.g.position.set(from.x + (to[0] - from.x) * u, from.y + (to[1] - from.y) * u + Math.sin(u * Math.PI) * 0.16, from.z + (to[2] - from.z) * u);
  hero.g.rotation.set(over * u, turn, 0, "YXZ");
  hero.fell = true;
  hero.arms.forEach((v, i) => { v.up.rotation.z = arms[i] + (i ? 1 : -1) * 0.9 * u; });
  saddle.tip(u);
  // The picture comes a little closer.
  cam.position.set(eye.x + (camAt.x - eye.x) * near, eye.y + (camAt.y + 0.7 - eye.y) * near, eye.z + (camAt.z - eye.z) * near);
  R.setClearColor(scene.fog.color, 1);
  R.render(scene, cam);
}
// He opens his eyes at home, wherever it was and whatever it was: out of the dark into his own house.
function comeTo() {
  const veil = $("fade"), home = trunk;
  veil.firstElementChild.textContent = "";
  veil.style.transition = "none";
  veil.className = "on";
  void veil.offsetWidth;
  veil.style.transition = "";
  trunk = null;
  if (s.news) { delete s.news.died; if (!Object.keys(s.news).length) delete s.news; }
  load();
  saddle.upright(hero);
  [s.x, s.z] = RECOVER;
  unstick(s);
  camAt.set(s.x, 0, s.z);
  floorY = 0;
  atEdge = paused = away = false;
  // What has come home in the box of what he rode is told of like everything he brings.
  if (home?.moved.length || home?.lack.length) brought(home);
  else banner("Дом", ZONES[0].name);
  laden = 0.45;
  // The first time he thinks of what he has left out there. Later he knows where to look for it.
  if (s.fallen && !s.count["told:stray"]) { s.count["told:stray"] = 1; setTimeout(() => speak(stray.lookOf(s.fallen) ? "Рюкзак остался там. Он отмечен на карте." : "Вещи остались там. Они отмечены на карте."), 3200); }
  changed(true);
  veil.className = "";
}
// The story is told, as far as it goes for now: that he reads once, at home and in peace. From here on the people, the voices in the radio and
// his own house lead him on, see errands() in inventory.js.
function ending() {
  s.count["told:end"] = 1;
  gainXp(150);
  save();
  play("chapter");
  const sums = [["people", "Жителей", Object.keys(s.folk).length], ["zombie", "Побеждено врагов", s.kills], ["boot", "Вылазок", s.trips]].map(([k, what, n]) => '<span aria-label="' + what + ": " + n + '">' + sign(k) + " " + n + "</span>");
  panel.open("dialog", { title: "Рубеж стоит", body: "<p>Была разбитая машина. Теперь крепость и люди.</p><p>" + sums.join("&emsp;") + "</p>", actions: [["Жить дальше", null]] });
}

// The last one who kept this post has fallen. It is told as soon as nobody else is after him. big: something to be proud of, more: what he learns by it.
function relieved(big, more) {
  let tries = 0;
  const tell = () => { if (paused || runner) return; if (chased(8) && tries++ < 12) return void later.push({ t: 0.5, then: tell }); banner(big || "Здесь больше никто не стреляет", "Пост снят"); play("task"); if (more) { gainXp(more); float(s, "+" + more + " опыта", "xp"); } };
  later.push({ t: 0.7, then: tell });
}

// Interacting. Boxes with loot count too, emptied ones and bare corpses do not.
const actionable = (o) => !o.empty && !o.hid && (o.deed ? circuit.on(o) : o.t === "car" || o.t === "saddle" || !!o.piece || (!!o.leads && !!den.o?.node) || o.t === "door" || o.who || o.t === "find" || o.node || o.store || o.loot || torn(o) || ["fire", "well", "bench", "loom", "corpse", "furnace", "saw", "gunbench", "print", "friend", "stove", "board", "mine", "garage", "carbay", "wreck", "pot", "patrol", "field", "coop", "site", "rig", ...works.HALLS].includes(o.t) || (o.t === "mate" && o.down));
// A piece of the fence that wants to be mended, or what is left of one.
// As long as the dead hang at it his hand is not asked to mend every scratch.
const torn = (o) => !!o.ruin || (isFort(o.built) && o.built.hp < fortHp(o.built, s) * siege.worn(o) - 0.5);
// In the garage his hand means the workbench, or he could not get at anything that stands in there.
const reachOf = (o) => o.desk ? reachOf(o.desk) : (o.ruin ? 1.7 : o.t === "fire" ? 2.2 : o.node && !o.node.tool && !o.loot && !o.sill ? 1.35 : (o.hw ? Math.max(o.hw, o.hd) : o.r * (o.size || 1)) + 1.15);
const gap = (o, at = s) => o.t === "saddle" ? o.gap : o.desk ? gap(o.desk, at) : (o.sill ? dist(o.sill, at) + Math.max(o.hw, o.hd) + 0.15 : apart(o, at)) + (o.sill ? 0 : o.hw ? Math.hypot(Math.max(0, Math.abs(at.x - o.x) - o.hw), Math.max(0, Math.abs(at.z - o.z) - o.hd)) + Math.max(o.hw, o.hd) : dist(o, at));
const things = () => (mate ? [...world.objects, ...corpses, mate] : [...world.objects, ...corpses]);
// Shelves and locks around the hero, but none behind a wall.
function around(far = 4.5) {
  const list = [...things(), ...knocks.hands, ...(s.zone ? [] : scaffold.hands)], p = world.place;
  if (!p) return list;
  // At home he does not reach through the walls of his house.
  if (!s.zone) return list.filter((o) => { const q = o.desk || o; return !(o.built || o.store || ["stove", "sofa", "board"].includes(o.t)) || Math.abs(q.x - s.x) > far + (q.hw || 0) || Math.abs(q.z - s.z) > far + (q.hd || 0) || !p.parted({ x: s.x, z: s.z }, { x: Math.max(q.x - (q.hw || 0) * 0.8, Math.min(q.x + (q.hw || 0) * 0.8, s.x)), z: Math.max(q.z - (q.hd || 0) * 0.8, Math.min(q.z + (q.hd || 0) * 0.8, s.z)) }, s.l || 0); });
  const R = p.roomAt(s.x, s.z, s.l || 0), near = (o) => (o.l || 0) === (s.l || 0) && Math.abs(o.x - s.x) < far && Math.abs(o.z - s.z) < far;
  for (const f of p.finds) if (near(f) && (f.R ? f.R.open && (f.R === R || R?.next.has(f.R) || (!R && f.R.bare)) : !R || R.bare)) list.push(f);
  for (const o of locks) if (!o.door.free && near(o) && (o.door.a === R || o.door.b === R || (!R && (!o.door.a || !o.door.b)))) list.push(o);
  return list;
}
function nearest() {
  // Whoever sits in a car or pushes one has no hand free. On a chair it means to get up.
  if (sitting.on) return sitting.nearest();
  if (taken2()) return null;
  // His hand means what he has gone to, whoever he looks at meanwhile.
  const bound = hero.faces ? headed : facing;
  let best = null, bd = 9;
  const wheels = [cars.hand(), saddle.hand()].filter(Boolean);
  for (const o of wheels.length ? [...around(), ...wheels] : around()) {
    // What a car is good for depends on where he stands: only that counts, see cars.js. The same for what he rides, see saddle.js.
    if ((o.car && o.t !== "car") || (["bike", "moto"].includes(o.t) && o.built)) continue;
    // Whoever stands beside a thing never takes the hand button away from it.
    if (o.t === "friend") continue;
    if (!actionable(o) || (o.t === "corpse" && o.fall < 1)) continue;
    const g = gap(o);
    if (g > reachOf(o)) continue;
    const ahead = Math.cos(Math.atan2((o.desk || o).x - s.x, (o.desk || o).z - s.z) - bound), d = g - reachOf(o) - ahead * 0.35 + (o.node?.tool && !findTool(s, o.node.tool) ? 1.2 : 0) + (o.t === "fire" ? (pit.most(s) ? 0.45 : 1.05) : 0) - (o.piece ? 0.8 : knocks.able(o) ? 1.6 : 0) - (o.t === "shop" && patrol.on ? 1.6 : 0) + (o.t === "car" ? { boot: 0.1, seat: 0.3, fix: 0.5, strip: 0.6, push: 1 }[o.what] : o.t === "saddle" ? (o.of.housed ? 0.25 : -0.15) : 0) + (isFort(o.built) || o.ruin || o.leads ? 1.1 : o.t === "corpse" ? (o.beast ? -0.45 : 0.25) : 0);
    if (d < bd) { bd = d; best = o; }
  }
  // At a bed where everything only grows he can talk to the one who hoes it.
  const plot = best && ["field", "coop"].includes(best.t) && !plots.due(best) && life.close();
  // A chair beside him, if nothing else is there for his hand and nobody stands nearer. By the fire he means the log as long as he
  // looks at it and is nearer to it, and at the common table the bench if he stands right before it.
  const pal = plot || best ? null : life.close(), by = ["fire", "pot"].includes(best?.t), seat = plot || (best && !by) ? null : sitting.nearest();
  const chair = seat && (by ? dist(seat) < (best.t === "pot" ? 0.8 : dist(best)) && Math.cos(Math.atan2(seat.x - s.x, seat.z - s.z) - bound) > 0.5 : !(pal && dist(pal) < dist(seat))) ? seat : null;
  return bubble.hand(best) ? bubble.who : plot || chair || best || pal;
}
// wish: he has pressed the hand button while his arm was still in a blow. It counts for a moment.
let wish = 0;
// own: he wants to look into the window of a station, not to go on with what he has begun there.
function use(o, own) {
  // While he works at a station the hand means its window.
  if (!o && job?.craft && !paused) { if (job.t < 0.5) return; const at = job.o; job = null; return use(at, true); }
  if (!o && swing > 0 && !paused && !placing && !job) wish = 0.7;
  if (paused || placing || job || swing > 0) return;
  wish = 0;
  // Beside somebody who asks the hand says yes.
  if (!o && bubble.hand(nearest())) return void bubble.yes();
  o ||= nearest();
  if (!o) return;
  if (o.t === "seat") { setAuto(false); return sitting.use(o); }
  facing = Math.atan2((o.desk || o).x - s.x, (o.desk || o).z - s.z);
  if (o.t === "car") return cars.use(o);
  if (o.t === "saddle") return saddle.use(o);
  if (o.deed) return circuit.use(o);
  if (o.t === "door") return void (knocks.use(o) || force(o));
  if (o.t === "patrol") return void (job = patrol.use() || null);
  // What he works at while one can see him goes on at once. Metal and boards wait in the window of their station, with the button to go on:
  // there he can also take it back, choose something else or give it to somebody.
  if (!own && !s.zone && labor.waits(s, o.t) && !labor.played(o.t, labor.mineOf(s, o.t).k)) return toilAt(o);
  const begun = !s.zone && labor.waits(s, o.t) ? labor.mineOf(s, o.t).k : null;
  if (o.piece) return void (job = { o, t: 0, long: 2.2, sound: "rummage", loud: 4, word: LIE[o.piece].busy, done: () => parts.lift(o) });
  if (o.t === "find") return search(o);
  if (o.fell) return dropped.take(o);
  if (o.stray) return backpack.open(auto);
  // A lid he has not lifted yet, and the pockets of a dead one: that takes him a moment. What he knows opens at once.
  if (!o.seen && !s.rests[o.id] && (o.t === "corpse" || o.loot)) return void (job = { o, t: 0, long: LID * (1 - skill.deft(s)), sound: "rummage", loud: 0, deep: o.t === "corpse", word: o.loot ? "Открываю" : "Обыскиваю", done: () => openStore(o) });
  if (o.t === "corpse" || o.store || o.loot) return openStore(o);
  if (torn(o)) return mendFence(o);
  if (o.sill) return void (o.empty || breakIn(o));
  if (o.node) {
    if (o.node.tool && !findTool(s, o.node.tool)) return fail(o.node.tool === "axe" ? "Нужен топор" : "Нужна кирка");
    job = { o, t: 0 };
    return;
  }
  if (o.t === "friend") return chat(o.folk);
  if (o.t === "mate") return void (job = { o, t: 0, long: 2, word: "Помогаю встать", done: () => { s.follow.hp = 60; say(mate.name + " снова на ногах"); play("bandage"); } });
  // He crouches down at it, looks and tries what is still good, and stands up again.
  // What waits for him there already he only takes.
  if (o.t === "wreck") return void (job = { o, t: 0, long: o.fill.wait ? 0.8 : 2.4, deep: true, sound: "scrap", loud: o.fill.wait ? 0 : 3, word: busyAt(o.fill), done: () => parts.strip(o) });
  if (o.leads) { s.track = o.leads; hudAt = 0; return speak(WORDS[o.leads].smell); }
  if (o.t === "mine") return panel.tell("Шахта", tale(s, panel.art));
  if (o.t === "rig") { bubble.quiet(s); return void rigs.open(o.k); }
  if (o.t === "fire") panel.open("fire");
  else if (o.t === "well") {
    if (cd > 0) return;
    cd = 0.9;
    if (s.water >= 99) return speak("Больше не хочется.");
    s.water = Math.min(100, s.water + 30);
    play("drink");
    float(s, "+30 воды", "good");
  } else if (o.t === "bench") panel.open("craft", { tab: "bench", recipe: aim.k && (RECIPES[aim.k] || BUILDS[aim.k]) && madeAt(aim.k) === "bench" && !partOf(aim.k) ? aim.k : "machete" });
  // The loom, and later the machine and the table that stand in its place. What the story or his pin asks for is chosen already.
  else if (o.t === "loom") panel.open("craft", { tab: "loom", ...(makesAt(aim.k, "loom") ? { recipe: aim.k, times: aim.n } : { recipe: "cloth" }) });
  else if (o.t === "stove") panel.open("craft", { tab: "stove", recipe: RECIPES[aim.k]?.at === "stove" ? aim.k : "skewer" });
  else if (o.t === "site") lend();
  else if (o.t === "board") base.open(nextOf(s, "house") ? "house" : undefined);
  else if (o.t === "pot") panel.open("pot");
  else if (o.t === "field" || o.t === "coop") { const busy = plots.use(o); if (busy) job = busy; }
  else if (o.t === "gunbench") panel.open("craft", { tab: "gunbench", recipe: waiting(s) || (RECIPES[aim.k]?.at === "gunbench" ? aim.k : raises(o.t) ? "up" : "pistol") });
  // The bench in the garage. What he has not got yet comes first: the box, the second bay, the motorcycle.
  else if (o.t === "garage") panel.open("craft", { tab: "garage", recipe: aim.k && (RECIPES[aim.k] || BUILDS[aim.k]) && madeAt(aim.k) === "garage" ? aim.k : raises(o.t) ? "up" : built(s, "bike") && !hasTrunk(s) ? "trunk" : "moto" });
  else if (works.isHall(o.t)) panel.open("craft", { tab: o.t, ...(o.t === "smithy" && waiting(s) ? { recipe: waiting(s) } : begun ? { recipe: begun } : works.placeOf(aim.k) === o.t ? { recipe: aim.k, times: aim.n } : raises(o.t) ? { recipe: "up" } : aim.k && BUILDS[aim.k] && madeAt(aim.k) === "bench" && o.t === "smithy" ? { recipe: aim.k } : {}) });
  // The furnace and the saw. What the story asks for is chosen already, and as much of it.
  else if (o.t === "carbay") panel.open("craft", { tab: "carbay", recipe: "grom" });
  else if (o.t === "furnace" || o.t === "saw") panel.open("craft", { tab: o.t, ...(begun ? { recipe: begun } : RECIPES[aim.k]?.at === o.t ? { recipe: aim.k, times: aim.n } : raises(o.t) ? { recipe: "up" } : { recipe: o.t === "saw" ? "plank" : "ingot" }) });
}
const raises = () => false;
// So many seconds he needs for a lid or a pocket.
const LID = 0.7;
// The fence again: hammer and nails, one piece after the other.
function mendFence(o) {
  if (hunted(6)) return fail("Сначала отбейтесь от зомби");
  const cost = o.ruin ? riseOf(rankOf(s, "fence"), s) : fixOf(o.built), lack = missing(s, cost);
  if (lack.length) return fail("Для починки нужно: " + lack.map(([k, n]) => ITEMS[k].name.toLowerCase() + ", " + n).join("; "));
  job = { o, t: 0, long: o.ruin ? 1.8 : 1.1, sound: "nail", loud: 3, word: o.ruin ? "Поднимаю забор" : "Чиню забор", done() {
    const b = o.ruin ? erect(s, o.ruin) : mendOne(s, o.built) && o.built;
    if (!b) return play("full");
    if (o.ruin) { world.remove(o); o.g.removeFromParent(); dispose(o.g); world.post(b); }
    world.wear();
    play("build");
    burst(b.x, 0.8, b.z, [0xe6cfae, 0xb8946c], 9, 1, 0.09);
    changed();
  } };
}
// ---------- breaking in and searching ----------
const has = (k) => (KIN[k] ? !!findTool(s, k) : [...inHands(s), ...s.bag.slice(0, inv())].some((o) => o?.k === k));
// Why a lock does not give way, or nothing.
function refusal(lock) {
  if (lock === "held" || lock === "yard") return "Завалено изнутри";
  if (circuit.owns(lock)) return circuit.why(lock);
  if (lock === "bar") return findTool(s, "crowbar") ? "" : "Заколочено: нужен лом";
  if (lock === "safe") return rank(s, "lock") < SAFES ? "Сейф: «Взломщик», ступень " + SAFES : "";
  if (!has("cutter")) return "Решётка: нужна дисковая пила";
  if (rank(s, "lock") < HEAVY) return "Решётка: «Взломщик», ступень " + HEAVY;
  return has("disc") ? "" : "Нужен отрезной диск";
}
const BREAK = { bar: ["pry", 3, 9], saw: ["grind", 7, 21], safe: ["dial", 6, 4] };
// Starts to work on a lock. Every blow is heard, a master hardly makes a sound.
function crack(o, lock, done) {
  const bad = refusal(lock);
  if (bad) { if (bad.includes("«")) note(s, "barred"); return fail(bad); }
  const [sound, long, loud] = BREAK[lock];
  job = { o, t: 0, long: long * (1 - skill.pick(s)), sound, loud: loud * (1 - skill.hush(s)), done };
}
// What a lock costs him: the crowbar wears, the saw takes a disc.
function toll(lock) {
  if (lock === "bar") { const t = findTool(s, "crowbar"); for (let i = 0; i < 4 && t; i++) if (wearOut(s, t)) { play("break"); fail("Лом сломался"); break; } }
  const p = HANDS.find((v) => s.gear[v]?.k === "disc");
  if (lock === "saw" && !take({ ...s, zone: 9 }, "disc", 1) && p && !--s.gear[p].n) s.gear[p] = null;
}
function used(lock) {
  toll(lock);
  gainXp({ bar: 15, saw: 60, safe: 45 }[lock]);
  event({ bar: "pry", saw: "saw", safe: "safe" }[lock]);
}
function force(o) {
  if (circuit.owns(o.door.lock)) return circuit.open(o, wakeRooms);
  const d = o.door, lock = d.lock;
  crack(o, lock, () => {
    const memory = (s.places[s.zone] ??= {});
    (memory.cut ??= {})[d.id] = { t: s.time, g: lock === "saw" ? 2 : 1 };
    const side = (s.x - d.x) * Math.sin(d.turn) + (s.z - d.z) * Math.cos(d.turn) > 0 ? 1 : -1;
    world.place.openDoor(d, side);
    s.open[d.id] = side;
    burst(o.x, 1, o.z, lock === "saw" ? [0x7a868a, 0xffb040, 0x4a5256] : [0xe6cfae, 0xb8946c, 0x8f6843], 16, 1.3, 0.12);
    play(lock === "saw" ? "clang" : "break");
    play("door", 0.8);
    used(lock);
    wakeRooms(d);
    changed();
  });
}
// Whoever was waiting behind the door comes out.
function wakeRooms(d) { for (const f of foes) if (f.den && (f.den === d.a || f.den === d.b || d.a?.next.has(f.den) || d.b?.next.has(f.den)) && !f.alert && dist(f) < 9) f.wait = Math.max(f.wait, 0.4); tideAt = 0; }
function search(f) {
  if (f.lock) return crack(f, f.lock, () => { const lock = f.lock; f.lock = null; used(lock); play(lock === "safe" ? "clang" : "break"); burst(f.x, 1, f.z, [0xe6cfae, 0x8f6843], 8, 1); inspect(f); });
  if (f.seen) return openFind(f);
  play("rummage");
  job = { o: f, t: 0, long: 0.65, sound: "rummage", loud: 0, done: () => inspect(f) };
}
// The blueprint of a weapon he cannot make yet lies among the things, see prints.js. He knows it from that moment on, and is told as soon
// as no window is open and nobody is after him.
const sheets = [];
// plan: it is this one for certain, as long as he does not know it yet.
function blueprint(worth, plan) {
  const k = plan && !drawn(s, plan) ? plan : printIn(s, s.zone, worth);
  if (!k || !learn(s, k)) return;
  sheets.push(k);
  save();
}
// A part he has never held before: a bright sound, and he wonders what it is good for, as soon as no window is open any more.
let wonder = "";
function unheard(k) {
  if (!WONDER[k] || s.count["get:" + k]) return;
  play("rare", 1, 0);
  wonder = k;
}
function unroll() {
  if (wonder && !paused && !panel.mode && combat <= 0 && !bubble.busy) { speak(WONDER[wonder]); wonder = ""; }
  if (!sheets.length || paused || panel.mode || combat > 0 || bubble.busy || document.querySelector(".brought:not(.gone)")) return;
  const k = sheets.shift();
  play("chapter");
  gainXp(60);
  panel.sheet(k);
  hudAt = 0;
}
// What a cupboard in a house is worth for that: nothing, unless somebody has locked it up or it is something special.
const secret = (f) => (f.kind?.lock === "safe" ? 2 : f.kind?.prize ? 1 : f.kind?.lock || f.barred ? 0.5 : 0);
const CHESTS = { crate: 0.5, cache: 1, pouch: 1 };
function inspect(f) {
  f.seen = true;
  // The best box of an aeroplane or of a column of the army says itself how good it is.
  if (!s.places[s.zone]?.loot?.[f.id]) blueprint(Math.max(secret(f), f.o.print || 0), f.o.plan);
  const list = world.place.fill(f);
  // Lids creak: whoever stands close comes to look.
  noise(sneaking ? 1.8 : 3.6);
  gainXp(2);
  if (!list.some(Boolean)) { float(s, "Пусто"); play("drop"); world.place.remember(f); world.place.redraw(f); event("search"); return save(); }
  world.place.remember(f);
  world.place.redraw(f);
  event("search");
  openFind(f);
}
// The first gun of the game: he takes it into his hand, and is told that it does not last for ever.
function firstGun() {
  const i = spareGun(s);
  if (gunOf(s) || i < 0 || !equip(s, s.bag, i)) return;
  play("equip");
  changed();
  setTimeout(() => gunOf(s) && say(gun().name + " в руках", 5000), 150);
}
function openFind(f) {
  const list = world.place.fill(f), before = tally(list), close = () => {
    world.place.remember(f, shelf?.mine());
    shelf = null;
    world.place.redraw(f);
    changed();
    if (f.once) firstGun();
  };
  // Does something of his own lie in it now?
  const kept = !!s.places[s.zone]?.loot?.[f.id]?.k;
  shelf = { f, mine: () => kept || Object.entries(tally(list)).some(([k, n]) => n > (before[k] || 0)) };
  if (auto) {
    const old = list.map((v) => v && { ...v }), all = pour(list, list.length, s.bag, inv());
    for (const [k, n] of Object.entries(tally(old))) { const got = n - (tally(list)[k] || 0); if (got) { gain(k, got); note(s, "get:" + k, got); } }
    play("pick");
    if (!all) stuffed();
    return close();
  }
  panel.open("store", { name: f.name, list, loot: true, find: true, onClose: close });
}
// Meat over the campfire: ready at once. For a moment the spit turns and the flames are high.
let glow = 0, spitted = 0;
function roast(times) {
  const n = pit.roast(s, times);
  if (n === "full") { play("full"); return say(nowhere()); }
  if (!n) return play("full");
  glow = 2.2;
  spitted = n;
  gainXp(3 * n);
  play("fire");
  // An open window tells it by itself.
  if (!panel.mode) say("Пожарено мяса: " + n);
  event("roast", n);
  save();
  return n;
}
// From the window of the campfire: he roasts it himself, through his own eyes, see crafts.js. What his hands know is there at once. Returns how many there are then, true as soon as he
// sits at the fire, and false where it has to be done as it was before there was a game for it: nobody sits down there while they are after him.
function grill(times) {
  if (s.zone && (peril() > 1 || chased())) { play("full"); say("Здесь пока опасно. Сначала отбейтесь"); return true; }
  if (knowsHow(s, "roast")) return roast(times);
  if (hunted(6)) return false;
  if (!pit.fits(s, Math.min(times, pit.most(s)))) { play("full"); say(nowhere()); return true; }
  from = panel.mode === "fire" ? { tab: "fire", times } : null;
  setAuto(false);
  panel.close();
  if (crafts.open("fire", times)) return true;
  const back = from;
  from = null;
  if (back) panel.open("fire", back);
  return false;
}
// In his own yard raw things out of a box or a pocket go on to the shelves at once. had: what he carried before.
function onwards(had) {
  if (!knows(s)) return;
  for (const [k, n] of Object.entries(tally(s.bag))) {
    const more = n - (had[k] || 0);
    if (more > 0 && isLoot(k)) take({ ...s, zone: 9 }, k, more - stow(s, k, more));
  }
}
function openStore(o) {
  const had = tally(s.bag), list = o.loot || (o.built ? o.built.store : typeof o.store === "string" ? s[o.store] : o.store.list), key = o.node ? "open:" + o.t : o.t === "corpse" ? null : "open:" + o.t;
  // Now he knows what is in the pockets of this one.
  if (o.t === "corpse") o.seen = true;
  if (o.loot && !o.seen) {
    o.seen = true;
    // One he had looked into before a run that was broken off, or before a new start, is no new chance.
    if (!s.rests[o.id]) { parts.look(o); blueprint(CHESTS[o.t] || 0); if (o.gift) { noted(s, o.gift); play("bell"); } }
    if (o.id) leaves(s, o.id, o.loot);
    // Lids creak: whoever stands close comes to look.
    for (const f of foes) if (!f.sleep && !f.alert && dist(f, o) < (sneaking ? 2.2 : 4.5)) f.alert = true;
  }
  if (auto && (o.loot || o.t === "corpse")) {
    // Auto mode empties pockets without opening a window.
    const before = list.map((v) => v && { ...v }), all = pour(list, list.length, s.bag, inv());
    before.forEach((v, i) => { const n = v ? v.n - (list[i]?.n || 0) : 0; if (n) { gain(v.k, n); note(s, "get:" + v.k, n); } });
    play("pick");
    onwards(had);
    if (!all) stuffed();
    else finish(o);
    if (key) event(key);
    changed();
    return;
  }
  if (o.store === "chest") {
    arrange(s);
    // The first look makes a storehouse of it: what he carries goes onto the shelves, and he is told so.
    return panel.open("stock", { tab: o.tab, onClose: () => { const first = !s.count["open:chest"]; event("open:chest"); if (first) brought({ moved: [], lack: [] }, true); changed(); } });
  }
  // Whose box it is stands over it as a picture as well, and what nobody expects in it glows.
  if (o.box) Object.assign(list, { art: "box-" + o.box, gift: o.gift });
  const grom = o.t === "truck" && runs(s);
  // At home he packs the box of what he rides: all he owns stands beside it, see pack.js. Whatever he puts there stays there.
  if (!s.zone && (grom || (["bike", "moto"].includes(o.t) && o.built))) return panel.open("boot", { box: grom ? "grom" : o.t, onClose: () => { event(key); changed(); } });
  panel.open("store", { ...(o.t === "bike" || o.t === "moto" ? { art: o.t } : grom ? { art: "grom" } : {}), name: o.t === "bike" ? "Багажник" : o.t === "moto" ? "Сумки мотоцикла" : grom ? "Багажник «Грома»" : o.t === "corpse" ? o.name : o.name || NODES[o.t]?.name || { crate: "Старый ящик", cache: "Красный ящик" }[o.t], list, loot: !!o.loot || o.t === "corpse", once: (o.t === "truck" && !grom) || o.t === "gift", onClose: () => {
    if ((o.loot || o.t === "corpse") && !list.some(Boolean)) finish(o);
    if (key) event(key);
    onwards(had);
    // The pistol behind the field is given once, here or at the farm.
    if (o.t === "gift" && !s.count["once:gate"] && !list.some((v) => v?.k === "pistol")) { event("once:gate"); firstGun(); }
    changed();
  } });
}
function finish(o) {
  if (o.t === "corpse") { o.empty = true; o.age = 1e3; return; }
  if (o.id) gone(s, o.id, !!o.node, o.node?.slow);
  o.gone = 0;
  world.remove(o);
  fading.push(o);
}
const fading = [];
const JUNK = { tuber: [0xe0b070, 0x5fa84c], kale: [0xc6e59a, 0x5fae86], titan: [0x8fc4e0, 0x6e7a88], lead: [0x6f7884, 0x525a66], maize: [0xe8b83c, 0x7a9a44], patch: [0xe07a22, 0x5f7f45], fruit: [0xb8342a, 0xc8842c], sulfur: [0xe6c93a, 0x8d8a80], copper: [0x3fae8c, 0x6e6a70], coal: [0x1c1d21, 0x44454c], tree: [0xc08a5a, 0x8c5f3c, 0x476a50], birch: [0xe8e2d2, 0xc9a24a, 0x2e2b28], oak: [0x8a6240, 0x5d4a34, 0x7a5a2a], maple: [0xb8562e, 0xd8903a, 0x8a7060], rock: [0xa9a4ad, 0x8b8790], ore: [0xc7622c, 0x6e6a70], stick: [0x9a6d4a], pebble: [0xb4adb2], grass: [0xb7993f, 0x8f8440], bush: [0x5f7f45, 0xc02428] };
function work(dt) {
  const { o } = job, n = o.node;
  job.t += dt;
  if (job.craft) return craftsman(dt);
  if (o.sill) facing = den.site.face ?? Math.PI;
  if (job.motor && power.work(o, job.motor)) job.t += dt;
  if (job.long) {
    if ((job.knock = (job.knock || 0) - dt) < 0) { job.knock = job.sound === "grind" ? 0.34 : job.sound === "dial" ? 0.8 : 0.55; if (job.sound) labour(); }
    // The last bite was the one that opened it.
    if (!job) return;
    if (job.t < job.long) return;
    const { done } = job;
    job = null;
    doing.end();
    return done();
  }
  if (!n.tool) {
    if (job.t < 0.42 * (1 - skill.deft(s))) return;
    job = null;
    const got = reap(o);
    if (got) collect(o, got);
    return;
  }
  if (swing > 0) return;
  const tool = findTool(s, n.tool);
  if (!tool) return (job = null);
  hold(tool, 0.18);
  strikes = { o: tool, left: false };
  if (powered(tool.k)) return void power.work(o, tool);
  swing = swingLen = 0.58 * (1 - skill.deft(s));
  struck = false;
  swingAt = o;
  if (!hero.fine) play("swing");
}
// One stroke of the crowbar, the saw or the hand on the dial.
function labour() {
  const { o, sound, loud } = job, k = 0.45 / Math.max(0.2, dist(o));
  play(sound);
  if (loud) noise(loud);
  if (job.bite) return void job.bite();
  if (sound === "pry") burst(o.x + (s.x - o.x) * k, 1.1, o.z + (s.z - o.z) * k, [0xe6cfae, 0xb8946c], 3, 0.7, 0.06);
  if (sound === "grind") { burst(o.x + (s.x - o.x) * k, 1.05, o.z + (s.z - o.z) * k, [0xffd060, 0xff9030, 0xfff0b0], 7, 1.5, 0.035); shake = 0.05; }
}
const yieldOf = ({ gives: [, n, more = 0] }) => n + (Math.random() < more + (buffed(s, "keen") ? 0.35 : 0) ? 1 : 0);
// The same with all the luck he can have, and one on top for his skill, see reap().
const fullOf = ({ gives: [, n, more] }) => n + (more || buffed(s, "keen") ? 1 : 0) + (skill.second(s) > 0 ? 1 : 0);
// What it gives goes into the backpack, at home onto the shelves. Nothing when there is no room for any of it.
function reap({ node }) {
  // more: one on top, because he knows how to do it.
  const [k] = node.gives, more = skill.lucky(s) ? 1 : 0, n = yieldOf(node) + more, had = sumOf(s.bag, k), got = n - pluck(s, k, n);
  if (got) return { n: got, home: sumOf(s.bag, k) === had, more: more && got === n };
  stuffed(nowhere());
  return null;
}
const nowhere = () => (knows(s) ? "Склад и рюкзак полны. " + wider(s) : "Ваш инвентарь полон");
// No room for all of it. When he works by himself that is the end, unless what he has come on stands here with its box: then he sees to that, see
// advanceAuto().
function stuffed(text = "Ваш инвентарь полон") {
  if (auto && ferry.box()) return;
  setAuto(false);
  fail(text);
}
function chop(o) {
  const n = o.node, tool = findTool(s, n.tool);
  if (!tool || !world.objects.includes(o)) return;
  if (o.who) return splinter(o, tool);
  // The saw makes its own noise and its own chips, and its cuts are counted elsewhere.
  const motor = powered(tool.k);
  o.left = (o.left ?? skill.hitsOf(s, n)) - ((!motor && ITEMS[tool.k].bite) || 1);
  if (!motor) {
    o.shake = 0.3;
    if (!s.steady) shake = 0.06;
    landed(hero, tool.k);
    play(isTree(o.t) ? "chop" : "mine");
    noise(0, s, isTree(o.t) ? 6 : 8);
    burst(o.x + (s.x - o.x) * 0.3, 0.9, o.z + (s.z - o.z) * 0.3, JUNK[o.t], 7, 0.9);
  }
  if (o.left > 0) return;
  job = null;
  const got = reap(o);
  if (!got) { o.left = 1; return false; }
  if (isTree(o.t)) { play("fall"); o.fell = Math.atan2(o.x - s.x, o.z - s.z); } else { play("crumble"); burst(o.x, 0.5, o.z, JUNK[o.t], 16, 1.3, 0.17); }
  event("cut:" + o.t);
  collect(o, got);
  if (motor) return true;
  if (!skill.unbroken(s) && wearOut(s, tool)) { play("break"); fail(ITEMS[tool.k].name + (ITEMS[tool.k].she ? " сломалась" : " сломался")); changed(); }
}
// Something has come into his hands. If it is for what he has pinned the number stands beside it, and now and then he says so.
let gladAt = -99;
function gain(k, n, more = "") {
  const of = pins.tally(s, k, n);
  float(s, "+" + n + " " + ITEMS[k].name + more + of, of ? "wished" : "", k);
  unheard(k);
  if (rareOf(k) > 3) play("rare", 1, rareOf(k) > 4 ? 1 : 0);
  if (of && clock - gladAt > 50 && !mate) { gladAt = clock; speak(["О, это мне нужно!", "Вот это пригодится.", "Как раз то, что искал."][Math.floor(Math.random() * 3)]); }
}
function collect(o, { n: amount, home, more }) {
  const [k] = o.node.gives;
  if (!o.node.tool) { play("pick"); burst(o.x, 0.35, o.z, JUNK[o.t], 5, 0.6, 0.06); }
  gain(k, amount - (more ? 1 : 0), home ? " на склад" : "");
  // One more in gold above that line: his skill has brought it.
  if (more) float({ x: s.x, z: s.z, l: s.l, high: 2.25 }, "+1 сверху", "top");
  gainXp(o.node.xp);
  // An apple tree stays where it is, only its apples are gone.
  if (o.t === "fruit") { s.taken[o.id] = s.time; o.empty = true; world.restyle(o); } else finish(o);
  event("get:" + k, amount);
  // The shelves show it.
  changed();
}
function consume(list, i) {
  const o = list[i], it = ITEMS[o.k];
  if (it.quick && s.hp >= maxHp(s)) return say("Здоровье полное");
  if (it.water && !it.food && s.water > 98) return say("Пить не хочется");
  if (it.food && !it.buff && s.food > 98 && s.hp >= maxHp(s) && !current(s)?.tasks.some((t) => t.key === "eat" && progress(s, t) < t.n)) return say("Есть не хочется");
  feast(s, o.k);
  const cure = cureOf(s, o.k);
  // At a table it does him more good.
  const more = sitting.taste;
  s.food = Math.min(100, s.food + (it.food || 0) * more);
  s.water = Math.min(100, s.water + (it.water || 0) * more);
  s.hp = Math.max(1, Math.min(maxHp(s), s.hp + cure * (cure > 0 && it.food ? more : 1)));
  if (!--o.n) list[i] = null;
  play(it.sound);
  if (it.hp > 0) float(s, "+" + Math.round(cure * (it.food ? more : 1)), "good");
  if (it.food && sitting.praise()) float({ x: s.x, z: s.z, l: s.l, high: 2.2 }, "За столом вкуснее", "good");
  if (it.quick) note(s, "heal");
  if (it.food) event("eat");
  if (it.buff) say(BUFFS[it.buff].name + ": " + it.long / 60 + " минут");
  changed();
}
// What heals him: in his hand, in the backpack, and at home also what lies on the shelves.
function cure() {
  const i = knows(s) ? s.chest.findIndex(isCure) : -1;
  return remedy(s) || (i < 0 ? null : [s.chest, i]);
}
// The button of something else he has at hand does what is to be done with it: another weapon strikes, a second gun and the saw come to the front,
// food he eats, with a second thing that heals he heals himself. which: the button, see buttons() in inhand.js. other: whose button he holds down.
let other = null;
function second(which = "off") {
  const p = buttons(s)[which], o = s.gear[p];
  if (!o || paused || placing) return;
  if (wields(o.k) && !powered(o.k)) { other = o; return attack(o); }
  if (cd > 0 || swing > 0) return;
  cd = 0.4;
  if (fights(o.k)) bringUp(p); else consume(s.gear, p);
}
// On his own he takes it from wherever it lies. His button knows only what he has at hand: out of the backpack he takes it himself, and that opens then.
function heal() {
  if (cd > 0) return;
  const at = auto ? cure() : balmAt(s);
  if (!at) return cure() ? OPEN.pack() : fail("Нет бинтов");
  cd = skill.swap(s, 0.7);
  consume(...at);
}
// ---------- his own work at a station, see labor.js ----------
// He goes on with what lies there. When he is too far away he walks there first.
function toilAt(o) {
  const q = labor.mineOf(s, o.t);
  if (!q) return;
  if (hunted(6)) return fail("Сначала отбейтесь от зомби");
  // He goes there first. then: what he does when he has got there, instead of only putting his hand to it.
  if (gap(o) > reachOf(o)) { setAuto(false); walkTo(o, o); if (way) way.then = toilAt; return; }
  const at = o.desk || o;
  facing = Math.atan2(at.x - s.x, at.z - s.z);
  // Metal and boards: through his own eyes, see crafts.js.
  if (labor.played(o.t, q.k)) { setAuto(false); return void crafts.open(o.t); }
  job = { o, t: 0, craft: true, k: q.k, word: labor.doing(o.t, q.k) };
}
// So long as he stands there. When it is done, or when there is no room for it, he stops.
function craftsman(dt) {
  const { o } = job, { got, end } = labor.toil(s, o.t, dt);
  for (const v of got) gained(o.t, o, v);
  if (!end) return;
  if (job?.o === o) job = null;
  if (end === "full") return play("full"), say(nowhere());
  if (end === "short") return fail("Материал кончился");
  doing.end();
  play("craft");
  changed();
}
// The fire of furnace and stove goes on alone, as long as he is at home.
function burn(dt) {
  for (const t of labor.fires(s)) {
    const o = standing(t), was = labor.mineOf(s, t).full, { got, end } = labor.toil(s, t, dt);
    if (o) o.hot = clock + 0.5;
    for (const v of got) gained(t, o, v);
    if (end === "full" && was === undefined) say(nowhere());
    if (end && end !== "full") changed();
  }
}
// One piece is ready. It flies up over the station, and an open window tells it by itself.
function gained(t, o, { k, n, home, top }) {
  if (panel.mode) panel.ready(k, n, home); else if (o && dist(o) < 14) { const at = o.desk || o; float({ x: at.x, z: at.z, high: (HIGH[o.t] || 1.9) + 0.75 }, "+" + n + " " + ITEMS[k].name, top ? "top" : "good", k); }
  // What came on top teaches nothing and is no work of his.
  if (top) return changed();
  if (!o || dist(o) < 14) play(labor.isFire(t) ? (t === "stove" ? "fire" : "smelt") : "pick", 0.8);
  gainXp(taught(k, n));
  event("craft:" + k, n);
  changed();
}
// from: the window he has gone to his work from, and how many he had chosen there.
let from = null;
// From the window of a station: so many more of it, or on with what lies there. Over the fire it burns before his eyes, with
// his hands he works outside, where one can see him.
function toil(t, k, n) {
  if (k && !labor.start(s, t, k, n)) return play("full");
  const o = standing(t), q = labor.mineOf(s, t);
  // What his hands know is there at once, and he stays where he is.
  if (labor.waits(s, t) && labor.played(t, q.k) && knowsHow(s, labor.knack(t, q.k))) return void crafts.open(t);
  if (!labor.waits(s, t)) { play(t === "stove" ? "fire" : "smelt"); return changed(); }
  from = panel.mode === "craft" && labor.played(t, q.k) ? { tab: t, times: n, down: document.querySelector("#overlay .list")?.scrollTop } : null;
  panel.close();
  changed();
  if (o) toilAt(o);
}
const toils = createToil({ s, play, burst, station: (t) => (t === "site" ? scaffold.plate : standing(t)), dist: (o) => dist(o), art: (k) => panel.art(k), floor: () => floorY, get facing() { return facing; }, panes: () => panes, top: () => ($("settle").hidden ? null : $("settle").getBoundingClientRect()), spot(x, y, z) { v3.set(x, y, z).project(cam); return [((v3.x + 1) * innerWidth) / 2, ((1 - v3.y) * innerHeight) / 2]; } });
// One piece is ready that takes no time at a station: made by hand, or put together on the table. times: how many of them.
function craft(k, times = 1, at = "") {
  const r = RECIPES[k];
  if (hasOne(s, k)) { play("full"); return say(ITEMS[k].name + (sumOf(s.bag, k) ? " у вас уже есть" : s.gear.knife?.k === k ? " уже на поясе" : " уже лежит на складе")); }
  const cast = labor.played(at || r.at, k), hand = labor.knack(at, k);
  // What his hands know from the table, the furnace or the saw they make without a mistake.
  const sure = (tabled(k) || cast) && knowsHow(s, hand), w = isGun(k) ? shotsOf(s, k) : ITEMS[k].wear, got = produce(s, k, times, sure && w ? (isGun(k) ? shotsFor(w, 0) : wearFor(k, 0)) : isGun(k) ? w : undefined);
  if (got === "full") { play("full"); return say(nowhere()); }
  if (!got) return play("full");
  const o = ["saw", "furnace"].includes(r.at) && standing(r.at);
  if (o) { o.hot = clock + 2.5; if (r.at === "saw") burst(o.x, 1, o.z, [0xe6cfae, 0xb8946c], 12, 0.9, 0.06); }
  play(r.at === "stove" ? "fire" : r.at === "furnace" ? "smelt" : "craft");
  if (!panel.mode) say((r.at === "stove" ? "Готово: " : "Создано: ") + ITEMS[k].name + (got.n > 1 ? ", " + got.n : "") + (got.hand && isGun(k) ? ", уже в руках" : ""));
  // It comes out as sound as his clean work, but not a piece more: that only comes out of work he does himself, at the table, the saw or the fire.
  let sum = got.n;
  // The loom gets more out of the same material, whoever weaves: that is what its button says, see sets.js.
  if (at === "loom") { const n = attire.more(s, k, got.n); if (n) sum += n - bring(s, k, n); }
  // That is one more he has made himself, and what lay half done on the table is done with it. The gunsmith learns from it as well.
  if (sure && cast) counted(s, hand); else if (sure && did(s, k) && lives(s, "gunsmith")) s.watched = k;
  for (const v of bounty(s, k, times)) { float(s, "+" + v.n + " " + ITEMS[v.k].name, "top", v.k); if (v.k === k) sum += v.n; }
  gainXp(taught(k, got.n));
  event("craft:" + k, got.n);
  save();
  return sum;
}

// The yard from above, see builder.js. t: what he chose in the window; without it he goes round what stands already.
// The next step on the way out of a cellar or down from a roof.
function upwards() {
  const l = s.l || 0, next = l < 0 ? l + 1 : l - 1, all = world.place?.stairs.filter((f) => (f.a === l && f.b === next) || (f.b === l && f.a === next)).map((f) => world.ends(f, l)[0]) || [];
  return circuit.exit() || (all.length ? { ...all.reduce((a, p) => (Math.hypot(p.x - s.x, p.z - s.z) < Math.hypot(a.x - s.x, a.z - s.z) ? p : a)), l } : undefined);
}
const chased = (far = 7) => foes.some((f) => f.alert && !f.sleep && !hidden(f) && !f.spec.timid && dist(f) < far);
const hunted = (far) => siege.near(far) || chased(far);
// How near they are to him while he sits at a fire out there: 2 he has to get up, the fast ones are with him sooner than the slow ones, and some need not come at all, 1 one of them is after
// him and on his way, and there is still time. Whoever has not seen him may come nearer.
const peril = () => foes.reduce((a, f) => { const d = f.sleep || hidden(f) || f.spec.timid || f.hp <= 0 ? 99 : dist(f); return Math.max(a, d < (f.alert ? Math.max(5, 1.3 + f.spec.speed * 1.9, 0.6 + kinds.afar(f)) : 4.5) ? 2 : f.alert && d < 15 ? 1 : 0); }, 0);
function place(t) {
  if (paused || away) return;
  if (s.zone) return fail("Строить можно только дома");
  if (hunted(10)) return fail("Сначала отбейтесь от зомби");
  if (t && rig.has(t)) { bubble.quiet(s); return rigs.open(t); }
  base.open(partOf(t));
}
// The last thing is on, see rigview.js: it is his, and stands in its place. Seen and told is it when he has closed the picture.
function assembled(t) {
  if (t === "grom") return;
  const b = build(world, s, { t });
  if (b) rig.finish(s, t);
  racks.sync();
}
function born(t) {
  if (t === "grom") return roars();
  const o = world.objects.find((v) => v.t === t && v.built);
  if (!o) return changed();
  // He stands beside it and looks at it.
  const at = [[-1.15, 0.2], [1.15, 0.2], [-1.15, -0.8], [1.15, -0.8], [0, 1.9]].map(([u, v]) => ({ x: o.x + u * Math.cos(o.rot) + v * Math.sin(o.rot), z: o.z + v * Math.cos(o.rot) - u * Math.sin(o.rot) })).find((q) => !world.blocked(q.x, q.z, 0.28, "hero"));
  if (at) { Object.assign(s, at); facing = Math.atan2(o.x - s.x, o.z - s.z); }
  gainXp(t === "moto" ? 120 : 40);
  workshop.assemble(o);
  setTimeout(() => t === "moto" ? resident("mechanic") ? bubble.say(resident("mechanic"), TALK.mechanic.last) : speak("Завёлся! Теперь и до фермы недалеко.") : say(BUILDS[t].name + (built(s, "garage") ? ": стоит в гараже" : ": стоит у дома")), 1300);
  changed();
}
const workshop = createWorkshop({
  scene, play, burst, puff: puffs.add, get world() { return world; },
  // The last piece is in its place.
  done(what) {
    if (what !== "new") play("chapter");
  },
});
// Whatever his hands and feet were doing stops.
function rest() { paused = true; joy = { x: 0, z: 0 }; keys.clear(); hitting = other = using = firing = false; job = way = null; doing.drop(); if (loader.breaks()) broken++; power.stop(); }
// What he had no room for out there lies on the ground, see dropped.js.
const dropped = createDropped({ s, play, fail, changed, gain, finish: (o) => finish(o), give: (k, n, w) => give(s, k, n, w), get facing() { return facing; }, get world() { return world; } });
// The backpack he has lost, see backpack.js.
const backpack = createBackpack({ s, play, changed, unstick: (p) => unstick(p), finish: (o) => finish(o), had: () => tally(s.bag), onwards: (had) => onwards(had), full() { stuffed(); }, smoke: (pack) => setTimeout(() => { if (backpack.mark() && !paused && combat <= 0 && dist(backpack.mark()) > 3) speak(pack ? "Красный дым. Там мой рюкзак." : "Красный дым. Там мои вещи."); }, 3000), get panel() { return panel; }, get world() { return world; } });
// The rare parts of the bicycle and the moment he finds one, see parts.js.
const parts = createParts({ s, play, speak, changed, bring, burst, fail, art: (k) => panel.art(k), float: (text, cls, k) => float(s, text, cls, k), gain, marks: () => cars.grom, task: () => current(s)?.tasks[0].key, busy: () => !!panel.mode || placing || away || !!runner, get world() { return world; } });
// The window of the base, and how a part of the house grows, see basewin.js and growth.js.
const freeze = (on, name) => { setAuto(false); rest(); placing = on; paused = on || away; hudAt = 0; if (name) document.body.classList.toggle(name, on); };
const base = createBase({
  s, R, cam, sun, scene, play, eye: () => camAt, icon: (k) => icon(k), art: (k) => panel.art(k), from: (k) => panel.from(k), follow: (line) => { s.track = line; changed(); }, face: (k) => views.face(k), shoot: (o, c, w, h, frame) => shoot(o, c, w, h, () => frame(studioCam)),
  get world() { return world; },
  still(on) { if (!growth.busy) freeze(on); document.body.classList.toggle("basing", on); },
  // They go on with what they do while he looks at his plans.
  frame: (dt) => life.update(dt),
  fix() { const n = mendAll(s); if (n) { for (const o of world.objects.filter((v) => v.ruin && !s.ruins.includes(v.ruin))) { world.remove(o); o.g.removeFromParent(); dispose(o.g); } for (const b of palings(s)) if (!world.objects.some((o) => o.built === b)) world.post(b); world.wear(); changed(); } return n; },
  build: (id) => raisePart(id),
  help: () => lend(),
  pin(id) { if (pins.toggle(s, id)) say(pins.said(pins.pinned(s).name)); play("click"); changed(); },
});
// He presses the button: it is paid, and the next moment he stands there with his tools, see site.js and handiwork.js.
function raisePart(id) {
  if (hunted(10)) { fail("Сначала отбейтесь от зомби"); return false; }
  if (!site.begin(s, id)) { play("full"); return false; }
  lend();
  return true;
}
// It is built. He looks at it as soon as he has a moment.
function stands() {
  // That it stands he sees at home, before his eyes.
  if (s.zone) return;
  if (combat > 0 || hunted(10) || job || mate || taken2() || growth.busy || base.on || moment.on || bubble.busy || workshop.busy || document.querySelector(".brought:not(.gone):not(.kept)")) return;
  const was = world.objects.filter((o) => o.built).map((o) => o.t + ":" + o.built.i), { id, to } = site.finish(s);
  gainXp(30 + to * 15);
  relay();
  // Whoever was at work by himself goes on with it afterwards.
  goesOn = auto;
  growth.start(id, to, was, roomy(id, to) ? "close" : "");
}
let goesOn = false;
// He builds it himself, see handiwork.js: with the last stroke it stands. Whoever goes away in the middle goes on another time. Should the
// scene not be there at all, it stands as well: nothing else would ever finish it. The building site lies in the yard only when he has left it.
function lend() {
  if (!s.site || handiwork.on) return;
  if (hunted(10)) return fail("Сначала отбейтесь от зомби");
  if (!site.mayHelp(s)) return speak(site.waits(s) + ".");
  const { id, to, hand } = s.site, done = (share) => { site.lend(s, share); if (!site.due(s) && !scaffold.on) relay(); hudAt = 0; save(); };
  if (!handiwork.open(id, to, { from: hand, done })) done(1);
}
// The yard is laid out anew while he looks at it: everybody and everything stays where it is.
function relay() {
  const { x, y, z } = camAt, at = cam.position.clone(), way = cam.quaternion.clone(), stood = new Map(life.list.map((p) => [p.k, [p.o.x, p.o.z, p.dir, p]]));
  load(false, true);
  // Whoever lies where a wall stands now lies beside it.
  for (const c of corpses) if (world.blocked(c.x, c.z, 0.2)) { unstick(c); for (const m of [c.g, c.stain]) if (m) Object.assign(m.position, { x: c.x, z: c.z }); }
  const free = (x, z) => !world.blocked(x, z, 0.2) && !shutIn({ x, z });
  // Everybody is still where he was, unless a wall stands there now.
  for (const p of life.list) { const q = stood.get(p.k); if (q && free(q[0], q[1])) { Object.assign(p.o, { x: q[0], z: q[1] }); Object.assign(p, { dir: q[2], at: null, way: null }); life.resume(p, q[3]); } }
  camAt.set(x, y, z);
  cam.position.copy(at);
  cam.quaternion.copy(way);
}
const BOAST = { tailor: ["farmer", "Хоть оденемся по-людски"], house: ["carpenter", "Вот теперь это дом"], workshop: ["gunsmith", "Здесь можно работать"], carpentry: ["carpenter", "Пахнет смолой. Красота"], smeltery: ["smelter", "Жар держит. Годится"], garage: ["mechanic", "Вот это мастерская. Неси железо"], kitchen: ["farmer", "К столу, пока горячее"], farm: ["farmer", "Земля хорошая. Уродит"], store: ["carpenter", "Мест теперь хватит"], fence: ["gunsmith", "Пусть попробуют"], mine: ["smelter", "Пойду копать"] };
const growth = createGrowth({
  cam, sun, scene, play, burst, puff: puffs.add, el: R.domElement, eye: () => camAt,
  get world() { return world; },
  still(on) { freeze(on, "growing"); if (!on && goesOn) { goesOn = false; setAuto(true); } },
  frame: (dt) => life.update(dt),
  folk: (at, look) => life.watch(at, look),
  title(id, level) { const p = PARTS[id].levels[level - 1], [k, word] = BOAST[id] || []; banner(k && s.folk[k] && !guest(s, k) ? FOLK[k].name + ": «" + word + "»" : id === "store" ? "Мест на складе: " + room(s) : p.gives[0]?.[1] || p.say, p.name); },
  done() { changed(); quests(); unstick(s); if (s.count["build:carbay"] === 1 && !s.count["once:carbay"]) { s.count["once:carbay"] = 1; speak("Места хватит. Осталось закатить сюда «Гром»."); } },
});

// What stands around a part of the house that is being built.
const scaffold = createScaffold({ s, scene, play, burst, puff: puffs.add, near: (at) => (s.zone ? 0 : Math.max(0, 1 - dist(at) / 16)), cost: (id, to) => PARTS[id].levels[to - 1].cost, get world() { return world; } });

// With the fifth inhabitant the yard becomes a settlement, see founding.js.
const founding = createFounding({
  s, cam, sun, scene, play, burst, puff: puffs.add, el: R.domElement, eye: () => camAt, save, get world() { return world; },
  quiet: () => !paused && !placing && combat <= 0 && !job && !mate && !bubble.busy && !bubble.asks() && !workshop.busy && $("banner").className !== "on" && !document.querySelector(".brought:not(.gone)") && !Object.keys(s.folk).some((k) => guest(s, k)),
  danger: () => hunted(14), crowd: (on) => life.council(on), there: () => life.there(), many: () => life.many(), folk: () => life.list.map((p) => p.o), say: (o, text, sec) => bubble.say(o, text, sec),
  still(on) { freeze(on, "building"); if (on) document.body.classList.add("raising"); },
  title() { banner("Теперь вас пятеро", "Посёлок"); },
  done() {
    setTimeout(() => document.body.classList.remove("raising"), 900);
    // From now on it is what he can follow, unless he is after something of his own.
    if (s.track === "main" || !errand(s) || errand(s).line !== s.track) s.track = "works";
    gainXp(80);
    changed();
    speak(works.PLAN);
  },
});
// Whoever is run into by something he drives himself, see bumper.js: what it takes from him, and how far he flies.
function ram(f, n, x, z, far, stun) {
  const d = n ? kinds.takes(f, n, null) : 0;
  Object.assign(f, { alert: !f.spec.timid || f.alert, calm: 0, act: 0, aim: 0, wait: Math.max(f.wait || 0, 0.6), stun: Math.max(f.stun || 0, stun), push: { x: x * far, z: z * far } });
  play(d > 25 ? "bonk" : "ram", 0.8);
  if (d) { f.hp -= d; f.flash = 0.16; combat = Math.max(combat, 4); burst(f.x, 1.1 * f.spec.size, f.z, [0x6b1010, 0x861a14, 0x450a0a], 7, 1.1, 0.075); float(f, String(d), "hit"); if (f.hp <= 0) kill(f); }
}
// What the bicycle, the motorcycle and the car need of the game when he drives them.
const driving = {
  get time() { return clock; }, going: (v) => (going = v), folk: () => [...life.list.filter((p) => !p.inside && !p.out).map((p) => p.o), ...(mate && !mate.out ? [mate] : [])], ram, pull: () => Math.hypot(...pull()),
  hush() { setAuto(false); job = way = swingAt = null; swing = gunAt = 0; hitting = firing = false; setSneak(false); hold(null); },
};
// Whoever has been freed fights beside the hero, see ally.js, and the moment he steps out, see moment.js.
// Every car is a thing, see cars.js.
const cars = createCars({
  going: driving.going, folk: driving.folk, ram, get time() { return clock; }, get strip() { return strips; },
  s, play, burst, say, fail, changed, save, unstick, slide, noise, get world() { return world; }, get foes() { return foes; }, get mate() { return mate; }, get facing() { return facing; }, set facing(a) { facing = a; },
  float: (text, cls, k) => float(s, text, cls, k), shake: (v) => (shake = Math.max(shake, v)), hurt: (n) => damage(n, "зомби"), pull: () => Math.hypot(...pull()), free: (f) => !f.sleep && !hidden(f) && !f.spec.timid && !f.busy, shut: (f) => hidden(f) && !f.sleep && !f.alert,
  hush() { setAuto(false); job = way = swingAt = null; swing = gunAt = 0; hitting = firing = false; setSneak(false); hold(null); },
  puff: puffs.add,
  // His hand at the car in its room: he puts in what he has, or he sees what is still missing.
  // As long as it does not run he puts it together in its own picture, see rigview.js.
  fix() { if (!runs(s)) { bubble.quiet(s); return rigs.open("grom"); } if (!chore(s).k) return panel.open("craft", { tab: "carbay", recipe: "grom" }); garage("mend"); },
  // He sits in it and wants to go.
  drive() { chooses(); },
  // Everybody can see how far the horn reaches, and who has heard it.
  rings: (c, r) => kinds.ring(c, foot(c), r, 0xffd257), heard: (f) => { if (!hidden(f) && dist(f) < 22) float(f, "!", "spot"); }, crowd: (c) => patrol.horn(c),
  ring: (at) => kinds.ring(at, floorY, 1, 0xff5a40, [0.5, 0.75]), nameOf: (o) => (isTree(o.t) ? "дерево" : o.wall ? "стена" : o.door ? "дверь" : (titleOf(o) || o.name || (o.car ? "машина" : "")).replace(/^[А-ЯЁ](?=[а-яё])/, (c) => c.toLowerCase()) ), known: () => hunted(10),
  // It stands in its room for the first time: the one thing he says about it.
  home() { shake = 0.1; speak("Вот теперь ты дома."); if (!s.count["once:grom"]) { s.count["once:grom"] = 1; gainXp(40); } changed(); },
  job: (j) => (job = j), busy: (c) => !!job && (job.o === c.hand || job.o === c.find), search: (f) => search(f), store: (o) => openStore(o), give: (k, n) => attempt(s, () => !give(s, k, n)),
  reaches: (c) => { const n = Math.sin(c.rot), k = Math.cos(c.rot), dx = s.x - c.x, dz = s.z - c.z, u = Math.max(-c.m.hw, Math.min(c.m.hw, dx * k - dz * n)) * 0.9, v = Math.max(-c.m.hd, Math.min(c.m.hd, dx * n + dz * k)) * 0.95; return !world.place.parted(s, { x: c.x + u * k + v * n, z: c.z + v * k - u * n }, s.l || 0); },
});
// The last part is in it and he has closed the picture: it stands in its room and runs. Heard has he it already.
function roars() {
  redress();
  arrange(s);
  gainXp(155);
  changed();
  cars.wake(() => {
    play("chapter");
    banner(FOLK.mechanic.name + ": «" + ROAR + "»", LOUD[0]);
    const he = resident("mechanic");
    if (he) bubble.say(he, ROAR, 2.6);
    later.push({ t: TITLE + 0.4, then: () => { speak("Вот теперь поедем."); } });
    changed();
  });
}
// What he has put in can be seen on the one in the yard as well, and on its pictures.
function redress() { repose(); cars.dress(); }
// Something is done to «Гром»: "kit:rack", "paint:2", "mend". First it is written down, then it can be seen, see fitting.js. How
// its parts get into it: rigview.js.
function garage(what) {
  const [cmd, k] = what.split(":"), ok = cmd === "kit" ? hang(s, k) : cmd === "paint" ? paint(s, +k) : steelIt(s);
  if (!ok) return void play("full");
  repose();
  arrange(s);
  if (cmd !== "mend") gainXp(cmd === "paint" ? 10 : 35);
  changed();
  cars.work(cmd === "kit" ? k : cmd, () => {
    repose();
    float(cars.grom || s, cmd === "mend" ? "«Гром»: " + s.grom.hp + " из 100" : "Готово", "good");
  });
}
// Something is hung on his motorcycle: first it is written down, then it can be seen, see outfit.js and hanging.js.
function hangOn(k) {
  if (!gear.hang(s, k)) return void play("full");
  repose();
  gainXp(35);
  changed();
  saddle.hang(k, () => float(world.objects.find((o) => o.t === "moto" && o.built) || s, "Готово", "good"));
}
const helpers = {
  // How much of a blow somebody feels: whoever strikes for the hero asks here as well, see kinds.js.
  takes: (...a) => kinds.takes(...a),
  // Somebody on another storey is not in the picture.
  seen: (o) => !world.place || world.place.seen(o.l || 0, s.l || 0, o),
  s, scene, bubble, play, float, burst, banner, say, speak, kill, noise, slide, unstick, foot, spawn, ambush, dist, hidden, isBoss, isBig, tracer, save, changed, gainXp, project, item, dispose, den: () => den,
  get world() { return world; }, get foes() { return foes; }, get mate() { return mate; }, get hero() { return hero; }, get cam() { return cam; }, get camAt() { return camAt; },
  get combat() { return combat; }, set combat(v) { combat = v; }, get facing() { return facing; }, set facing(a) { facing = a; }, shake: (v) => (shake = Math.max(shake, v)),
  get corpses() { return corpses; }, get motor() { return power.motor; }, host: floats, muzzle, fx: guns.fx, spot: (x, y, z) => { v3.set(x, y, z).project(cam); return [((v3.x + 1) * innerWidth) / 2, ((1 - v3.y) * innerHeight) / 2]; }, puff: (x, y, z, hex, wide, long) => puffs.add(x, y + floorY, z, hex, wide, long),
  // For a scene: the hero puts down whatever he was doing, and stands.
  still() { cars.leave(); saddle.leave(); rest(); getUp(); paused = false; swing = gunAt = 0; hold(inHand()); },
  stance(more) { pose(hero, { phase, move: (hero.move = 0), idle: clock, ...more }); if (hero.fine) relax(hero, clock, (hero.calm = 0)); power.brace(hero, held?.k, held?.m, STILL); hero.g.position.set(s.x, floorY, s.z); hero.g.rotation.y = facing; },
};
// The bicycle and the motorcycle: he sits on them and rides himself, see saddle.js.
const saddle = createSaddle(Object.setPrototypeOf({
  fail, hunted, whither: () => chooses(), puff: puffs.add, store: (o) => openStore(o), tune: () => panel.open("craft", { tab: "garage", recipe: "moto" }), note: (k) => event(k), hurt: (n, from) => damage(n * attire.cushion(s), from), get time() { return clock; }, going: driving.going, folk: driving.folk, ram, pull: driving.pull, hush: driving.hush,
}, helpers));
const ally = createAlly(helpers), moment = createMoment(helpers);
// With a wrench he takes apart the cars that stand out there, right where they stand, and everything around him goes on, see stripview.js.
const strips = createStrip(Object.setPrototypeOf({
  R, lamp: fireLight, hunted, fail, get cars() { return cars; }, panel: () => panel, art: (k) => panel.art(k), give: (k, n) => give(s, k, n), took(k, n) { unheard(k); event("get:" + k, n); }, lay: (...a) => dropped.lay(...a), hush: driving.hush, noted: (k) => event(k),
  live(dt) { update(dt); puffs.move(dt); moveBits(dt); kinds.show(dt); }, hide(on) { for (const o of [hero.g, shadow]) o.visible = !on; if (on) for (const o of [ring, foeRing, arrow]) o.visible = false; },
}, helpers));
// Somebody knocks at a locked door from inside, see knocker.js.
const knocks = createKnocks(Object.setPrototypeOf({
  fail, hunted, unbar, wake: wakeRooms, get job() { return job; }, set job(j) { way = null; job = j; }, tool: (k) => findTool(s, k), skill: () => 1 / (1 - skill.pick(s)) - 1, used: (lock) => (lock === "bar" ? used(lock) : gainXp(8)),
  float: (text, cls, k) => float(s, text, cls, k), lay: (list, at) => dropped.lay(list, at),
  // One beside the other, so that all three can be read.
  tuk: ({ x, z, l }) => { const n = live.filter((q) => q.el.className === "tuk" && q.t < 1).length - 0.6; float({ x: x + n * 0.85 * COS, z: z - n * 0.85 * SIN, l }, "тук", "tuk"); }, give: (k, n) => bring(s, k, n), busy: () => combat > 0 || moment.on || paused,
  mark: ({ spot, kind }) => say("Новая метка на карте: " + told(spot, kind), 4200), stumble() { setAuto(false); way = swingAt = null; swing = 0; },
  figure(face) { const r = somebody(face); scene.add(r.g); return { ...r, rig: r, t: "guest", name: face.female ? "Незнакомка" : "Незнакомец", r: 0.3, size: 1, x: 0, z: 0, l: 0, dir: 0, phase: 0, move: 0 }; }, leave(m) { bubble.drop?.(m); scene.remove(m.g); dispose(m.g); },
}, helpers));
den.join("cab", createCombine(helpers));
// What they say to each other when he is free, and where he waits when the hero does not want him yet, see invite.js.
const invite = createInvite({
  s, bubble, ally, den, slide, unstick, foot, gainXp, changed, get world() { return world; }, get foes() { return foes; }, set mate(m) { mate = m; }, hunted, chase: chaseOf, halt: () => setAuto(false),
  scene: () => moment.seen, seen: helpers.seen,
  figure(k) { const r = somebody(FACES[k]); scene.add(r.g); return { ...r, rig: r, t: "mate", k, name: nameOf(s, k), r: 0.3, size: 1, x: 0, z: 0, l: 0, dir: 0, phase: 0, move: 0, think: 0, still: 0 }; },
  leave(m) { scene.remove(m.g); dispose(m.g); },
});
// The crowd before the shop in the town, and the siren that leads it away, see patrol.js.
const patrol = createPatrol(Object.setPrototypeOf({
  den, host: $("floats"), fail, hunted, get pull() { return Math.hypot(...pull()); }, get job() { return job?.o; }, get sneaking() { return sneaking; }, get busy() { return placing || moment.on || !!panel.mode; },
  // Where a point is in the picture, or a place above in the middle when it is out of it: [x, y, whether it is].
  over(x, y, z) { v3.set(x, y, z).project(cam); const u = ((v3.x + 1) * innerWidth) / 2, v = ((1 - v3.y) * innerHeight) / 2, out = Math.abs(v3.x) > 0.66 || v3.y > 0.76 || v3.y < -0.45 || panes.some((b) => u + 60 > b.left && u - 60 < b.right && v + 16 > b.top && v - 16 < b.bottom); return out ? [innerWidth * 0.5, Math.max(46, innerHeight * 0.13), true] : [u, v, false]; },
}, helpers));
// Those who ask for another answer than a blow, see kinds.js.
const kinds = createKinds(Object.setPrototypeOf({
  // up: his thumb lies on the fire button and his gun can go off, so he shows himself to those who keep a post, or he sits on something and cannot make himself small. night: how dark it is there. See sentry.js.
  get up() { return taken2() || ((firing || keys.has("KeyQ")) && !!gunOf(s) && !loader.empty && loader.share === null && swing <= 0 && !roll); }, get night() { return world.mood.dark ? 1 : dark; },
  eyes: (f) => quiet.eyes(f, s, sneaking) * attire.seenOf(s) * (beam?.on ? GLARE : 1), streak, slow(sec) { slowed = Math.max(slowed, sec); }, halt(text) { if (auto) { setAuto(false); fail(text); } }, cleared: relieved,
  host: $("floats"), damage, hitWall, straight, isFort, hurtMate: (m, n) => ally.hurt(m, n), puff: puffs.add, project2: (x, y, z) => { v3.set(x, y, z).project(cam); return [((v3.x + 1) * innerWidth) / 2, ((1 - v3.y) * innerHeight) / 2]; },
  smoke: (...a) => circuit.smoke(...a), muster: () => circuit.muster(), meet: (f) => circuit.meet(f),
  get hides() { return cars.hides; }, dent(n) { cars.dent(n); }, tell12: (k) => circuit.tell12(k), fight: (t) => (combat = Math.max(combat, t)), dodged() { float(s, "Мимо", "dodge"); note(s, "dodge"); play("swing"); },
  // safe: he is in the middle of a roll. gone: he has fainted. busy: nothing new for him to read now.
  floor: () => floorY, get safe() { return !!roll && roll.t < ROLL.safe; }, get rolls() { return !!roll; }, get sneaking() { return sneaking; }, get gone() { return paused; }, get busy() { return placing || !!panel.mode; },
}, helpers));

// What works in the bunker and in the trading city, see circuits.js. land: a lift brings him somewhere else in the same place.
// What the radio at home tells of, see radio.js. can: a place he could go to now.
const radio = createRadio({ s, play, save, speak, say: (who, list, long) => bubble.say(who, list, long), can: (i) => !lockOf(s, i) && !grounded(s, i), after: (ms, fn) => setTimeout(() => { if (!s.zone && !paused) fn(); }, ms) });
// What has happened in this wood, see events.js.
const happening = createHappening({ s, get world() { return world; }, get foes() { return foes; }, speak, save, warm: () => pit.thought(s), busy: () => bubble.busy || paused || combat > 0 || $("banner").className === "on" });
const circuit = createCircuits(Object.setPrototypeOf({
  halo: sprite([[0, "#ffffffc0"], [0.45, "#ffffff70"], [1, "#ffffff00"]]), fail, event, noise, damage, follows: () => errand(s)?.line, hurtAround: (...a) => kinds.hurtAround(...a), later: (ms, fn) => setTimeout(fn, ms), job(j) { way = null; job = j; },
  float: (text, cls, k) => float(s, text, cls, k), get gone() { return paused; }, torch: fireLight, faces: views, window: (id) => panel.open(id), shut: () => !!panel.mode, note: (key, n) => note(s, key, n), say, get busyJob() { return !!job; }, pull: () => Math.hypot(...pull()),
  land({ x, z, l = 0 }) { Object.assign(s, { x, z, l }); unstick(s); beside(); floorY = foot(s); camAt.set(s.x, floorY, s.z); job = way = hunt = null; tideAt = 0; hudAt = 0; save(); },
  veil(fn) { const v = $("fade"); v.firstElementChild.textContent = ""; v.className = "on"; rest(); setTimeout(() => { fn(); v.className = ""; paused = away; }, 480); },
}, helpers));

// Nobody chats into a fight, or into something he has to read.
const quietly = () => combat <= 0 && !bubble.busy && !$("toast").className && !$("banner").className && !document.querySelector(".brought");
// The people at home live their own day, see life.js.
// He sits down on whatever is made for it, see sitting.js.
const sitting = createSitting({
  s, play, clock: () => clock, walk: (p) => walkTo(p), way: () => way, taken: (q) => life.seated(q), ready() { setSneak(false); job = way = null; ducking = 0; },
  get world() { return world; }, get facing() { return facing; }, set facing(a) { facing = a; },
});
const life = createLife({
  sat: () => (sitting.sits ? { q: sitting.seat, since: sitting.since, pack: sitting.pack } : null),
  s, scene, play, burst, get world() { return world; }, get foes() { return foes; }, clock: () => clock, called: () => bubble.speaker || way?.o, usable: actionable, take: (o) => plots.take(o),
  // The dead are in the yard: whoever does not fight hides. Behind a whole fence they go on with their work.
  danger: () => siege.alarm || foes.some((f) => f.alert && !f.sleep && !f.spec.timid && !f.siege),
  point: (x, y, z) => { v3.set(x, y, z).project(cam); return [((v3.x + 1) * innerWidth) / 2, ((1 - v3.y) * innerHeight) / 2]; },
  calm: () => quietly(),
  // What he has brought home lies on the shelves from now on, and whoever stands near sees what it is.
  lay(p) { works.lay(s, p.k); world.store?.hands(p.o); mastered(works.work(s)); },
});

// The dead at his own house, see siegers.js.
const siege = createSiege(Object.setPrototypeOf({
  damage, hitWall, gauge, people: () => life.list, get gone() { return paused; }, get rolls() { return !!roll; }, get hides() { return cars.hides; }, get front() { return cars.front; },
}, helpers));

// What the people of the settlement eat and how they feel about it, see village.js and settle.js.
// Orders in the big buildings, see orders.js.
// Somebody who lives here says it over his head, if the hero can hear him.
const tells = (k, text) => { const p = life.list.find((v) => v.k === k); if (!text || !p || p.inside || dist(p.o) > 9) return false; bubble.say(p.o, text, 0, true); return true; };
const orders = createOrders({
  s, views, play, say, get world() { return world; }, float: (at, text, k) => dist(at) < 14 && float(at, text, "", k), open: (id, o) => (id === "field" ? plots.open() : panel.open(id, o)), begin: () => mastered(works.work(s)), hurry: (k) => life.hurry(k), station: (t) => standing(t),
  tell: tells, where: (k) => life.list.find((p) => p.k === k && !p.gone)?.o || null, sees: (k) => { const p = life.list.find((v) => v.k === k); if (!p || p.inside || !quietly()) return false; v3.set(p.o.x, foot(p.o) + 1, p.o.z).project(cam); return Math.max(Math.abs(v3.x), Math.abs(v3.y)) < 0.9; },
});
const town = createSettle({ works: orders, s, views, changed, puff: (...a) => puffs.add(...a), restyle: (o) => world.restyle(o), people: () => life.list, tell: life.tell, waits: () => life.waits, table: life.table, open: (id, o) => (id === "field" ? plots.open() : panel.open(id, o)) });

// The beds and the hens, see plots.js.
const plots = createPlots({ s, play, burst, float, say, speak, fail, changed, event, gainXp, get world() { return world; }, get foes() { return foes; }, restyle: (o) => world.restyle(o), open: (id, o) => panel.open(id, o), close: () => panel.close() });

// He puts his weapons together himself, part by part, see tabletop.js.
const table = createTable({ R, scene, s, play, say, gainXp, save, changed, nowhere, resize, mild: () => grain.coarse, panel: () => panel, rest, resume() { paused = away; hudAt = 0; last = performance.now(); }, tell: (...a) => life.tell(...a), waits: () => life.waits });
// One of his guns, large on the bench: what he puts on it and how he mends it, see gunshop.js. workshop: the page of whatever he has not got for it.
const gunshop = createGunshop({ R, scene, s, play, say, gainXp, save, changed, resize, rest, resume() { paused = away; hudAt = 0; last = performance.now(); }, mild: () => grain.coarse, panel: () => panel, art: (k) => panel.art(k), workshop: (k) => (works.standOf(s, k) ? orders.go(works.standOf(s, k), { recipe: k }) : panel.open("craft", { tab: "items", recipe: k })) });
// He builds a room with his own hands, through his own eyes, see handiwork.js.
// Bicycle, motorcycle and car: the stands in the yard, and the picture in which he puts them together part by part, see rig.js.
const racks = createStands({ s, get world() { return world; }, free: () => unstick(s) });
const rigs = createRig({
  R, scene, s, play, say, save, changed, resize, rest, resume() { paused = away; hudAt = 0; last = performance.now(); }, mild: () => grain.coarse, panel: () => panel, art: (k) => panel.art(k), world: () => world,
  // What he learns from it: a lot from every part of the car, for the last one see roars().
  finish: assembled, born, learned: (k) => k === "grom" && !runs(s) && gainXp(35), left: (k) => k === "grom" && redress(), pin(id) { if (pins.toggle(s, id)) say(pins.said(pins.pinned(s).name)); play("click"); save(); },
  // The window in which this can be made: the bench, or the furnace for a bar of iron.
  workshop(p) { const t = madeAt(p), o = standing(t); if (o) panel.open("craft", { tab: o.t, recipe: p }); else fail("Сначала постройте: " + BUILDS[t].name.toLowerCase()); },
});
const handiwork = createHandiwork({ R, scene, s, play, resize, rest, resume() { paused = away; hudAt = 0; last = performance.now(); }, mild: () => grain.coarse, world: () => world });
// He smelts, saws, cooks and roasts himself, see crafts.js. An old fire and the masters go on afterwards for as long as he was busy.
let spilt = false, sore = 0, lame = false;
const crafts = createCrafts({
  R, scene, s, play, resize, resume() { paused = away || !!grave; hudAt = 0; last = performance.now(); }, mild: () => grain.coarse, world: () => world, fail, say, nowhere, keep: () => save(),
  // In a camp he sits among the trees, and everything around him goes on: he only stands where he stood. Hurt, dead, or called away, or his companion goes down: then he is there again at once.
  rest() { sore = hurt; lame = !!mate?.down; if (s.zone) helpers.still(); else rest(); }, peril, lay(k, n) { dropped.lay([[k, n]]); spilt = true; },
  live(dt) {
    dt = Math.min(dt, 0.05);
    update(dt);
    // What is in the air comes down meanwhile, or all of it would be there at once when he gets up.
    puffs.move(dt); moveBits(dt); dwindle(dt);
    for (const c of corpses) c.fall = Math.min(1, c.fall + dt * 1.7);
    const hit = hurt > sore || (!!mate?.down && !lame);
    sore = hurt; lame = !!mate?.down;
    return !hit && !paused && !moment.on && !panel.mode;
  },
  // Meat over the campfire counts as it did before there was a game for it, the story asks for it.
  made(k, n) { if (k === "roast") { gainXp(3 * n); note(s, k, n); } else { gainXp(taught(k, n)); note(s, "craft:" + k, n); } },
  // Whatever goes wrong with the picture: metal melts and a dish cooks by itself, at the saw he stands as before, and the meat turns on the spit.
  alone(t) { const q = labor.mineOf(s, t), o = standing(t); if (!q) return; if (labor.isFire(t)) { delete q.own; play(t === "stove" ? "fire" : "smelt"); changed(); } else if (o) job = { o, t: 0, craft: true, k: q.k, word: labor.doing(t, q.k) }; },
  after({ t, k, n, top, spent, end, sure, goes, line, lost }) {
    burn(spent);
    mastered(works.work(s));
    const o = standing(t), at = o && (o.desk || o);
    if (o && n) { o.hot = clock + 2.5; float({ x: at.x, z: at.z, high: (HIGH[o.t] || 1.9) + 0.75 }, "+" + n + " " + ITEMS[k].name, "good", k); if (top) float({ x: at.x, z: at.z, high: (HIGH[o.t] || 1.9) + 1.5 }, "+" + top + " сверху", "top"); }
    quests();
    changed();
    const back = from;
    from = null;
    // He has seen it often enough, and stands in the window again from which he came: one tap makes the next ones.
    if (back?.tab === t && n && !spilt && !showOf(s, labor.knack(t, k)) && !panel.mode && !(s.zone && peril())) return void panel.open(t === "fire" ? t : "craft", { ...back, recipe: k, made: { k, n: n + top, to: [knows(s) ? "chest" : "bag"], line: sure ? knownLine(k) : line ? (lost ? '<i class="lost">' + line + "</i>" : line) : readyLine(k, n + top) } });
    if (spilt) say("Рюкзак полон, остальное лежит рядом"); else if (sure) say(knownLine(k));
    spilt = false;
    if (end === "short") fail("Материал кончился");
    else if (n) sigh(t, k, goes);
  },
});
// After a few goes of his own he wishes that somebody else did it, and whoever lives here and could do it says so himself. Once each.
const WISHES = { smelter: ["Сюда бы того, кто умеет плавить.", "Отойди от печи. Скажи, сколько надо."], carpenter: ["Плотника бы сюда.", "Дай-ка пилу. Сколько досок нужно?"] };
function sigh(t, k, goes) {
  const who = works.masterOf(t), once = (key, said) => { if (!s.count["hint:" + key] && said()) s.count["hint:" + key] = 1; };
  if (!WISHES[who]) return;
  if (!lives(s, who)) return void (goes > 2 && once("no:" + who, () => (speak(WISHES[who][0]), true)));
  if (k === "titanbar") once("titan", () => tells(who, "Понял. Дальше титан за мной.")); else once("his:" + who, () => tells(who, WISHES[who][1]));
}

// The copy on the server: what he sees of it in the settings, and the code for another phone.
const copy = createCloudwin({ cloud, say, open: (o) => panel.open("dialog", o), live: () => (panel.mode === "settings" ? $("overlay") : null) });
const panel = createPanel({
  copy, get table() { return table; }, get gunshop() { return gunshop; }, tune: (k, id) => gunshop.open(k || null, id), rig: (k) => rigs.open(k),
  views, settle: town, plots, orders, garage: (what) => garage(what), hang: (k) => hangOn(k), get trade() { return circuit.trade; },
  // A big place starts to load as soon as it is picked on the map.
  warm: (i) => prepare(i, sharp()).catch(() => {}),
  s, icon, figure: setFigure, say, unheard, changed, consume, sheet: (k) => { const v = paperOf(k); return typeof v === "string" ? v : v?.toDataURL?.() || ""; }, begin() { banner("Часть первая", CHAPTERS[0].part); setTimeout(() => current(s)?.say && speak(current(s).say), 2600); }, craft, toil, roast, grill, place, travel,
  // The world stands still while a window is open. The fire and the masters go on, as long as nobody is after him. t: in whose window he is.
  flow(dt, t) {
    if (s.zone || combat > 0 || hunted(14)) return false;
    s.time += dt;
    if (t) works.detain(s, t);
    burn(dt);
    if ((incomeAt -= dt) < 0) { mastered(works.work(s)); incomeAt = 0.5; }
    return true;
  },
  // What stands at home gets better in the window of the base only.
  base: (id) => { panel.close(true); if (s.zone) return fail("Строить можно только дома"); base.open(id); },
  fitted() { const o = world.objects.find((v) => v.t === "bike"); if (o) { world.restyle(o); burst(o.x, 1, o.z, [0xe6cfae, 0xb8946c], 10, 0.9, 0.06); } play("craft"); gainXp(15); },
  saved: () => storage,
  // The motorcycle that turns in its page, see turntable.js.
  turns: turntable.show,
  // The landscape one sees when leaving, see mapview.js: it is drawn with the renderer of the game, and the shadows of the yard lend
  // it their place. The window opens and closes it.
  mapview: (chart) => { land = createMapView({ renderer: R, soil, shadow: () => sun.shadow.map, chart }); if (import.meta.env.DEV) window.land = land; return land; },
  // Where his task lies: it has its sign on the map.
  aim: () => goalZone(),
  // What can have happened in a wood or a mine: the card says it in the words of events.js.
  events: HAPPENED,
  pause() { if (base.on) base.close(); rest(); },
  resume() { paused = away; hudAt = 0; if (!s.look) panel.open("look"); },
  leave: () => { stash(); $("overlay").dispatchEvent(new Event("leave")); },
  reset() { save(); cloud.reset(); wiped = true; try { for (const k of [KEY, LAST, OLD]) localStorage.removeItem(k); } catch { /* Storage may be blocked. */ } location.reload(); },
  journey, hands,
  // What he needs for his task: the window before an outing reminds him of it.
  tools: () => goal().tools,
  // The road without a journey: for a quick look at it, with things that are lent.
  trial() {
    if (s.zone) return say("Пробный забег запускается дома");
    const go = (road, trial) => () => runRoad(road.to, road, { trial }), kit = (road) => () => panel.open("dialog", { title: ZONES[road.to].name, text: road.length + " метров сквозь туман. Ничего не сохраняется, вещи дают на время.", actions: [["Без всего", go(road, { gun: null, knife: false })], ["Пистолет, нож и аптечка", go(road, { gun: "pistol", shots: 20, knife: true, balm: { k: "med", n: 1 } })], ["Только нож", go(road, { gun: null, knife: true })], ...(road.by === "cycle" ? [["На мотоцикле, с пистолетом", go(road, { by: "moto", gun: "pistol", shots: 20, knife: false, balm: { k: "med", n: 1 } })], ["На «Громе», без обвеса", go(road, { by: "grom", gun: "pistol", shots: 20, knife: true, balm: { k: "med", n: 1 } })], ["На «Громе», полный обвес", go(road, { by: "grom", kit: { ram: 1, plates: 1, spikes: 1, rack: 1, turbo: 1 }, gun: "pistol", shots: 20, knife: true, balm: { k: "med", n: 1 } })]] : []), ["Отмена"]] });
    panel.open("dialog", { title: "Проба забега", text: "Какую дорогу посмотреть?", actions: [...Object.values(ROADS).filter(isRun).map((r) => [ZONES[r.to].name, kit(r)]), ["Отмена"]] });
  },
  async fullscreen() {
    try {
      if (document.fullscreenElement) return await document.exitFullscreen();
      await document.documentElement.requestFullscreen();
      await screen.orientation?.lock?.("landscape");
    } catch { if (!document.fullscreenElement) say("Полный экран недоступен в этом браузере"); }
  },
});
// Would it hurt to load the page anew right now? On the road he would begin again, in a fight he needs his hands, and at a fire or a car out there he has them full, though nothing stands still.
export const midway = () => !!runner || combat > 0 || !!panel.mode || crafts.on || strips.on;
export const onLeave = (fn) => $("overlay").addEventListener("leave", fn);
// What a spoken note of his takes along, see notesight.js: the game as it is kept, and what fills the glass right now.
export const now = () => ({ s, mode: panel.mode, run: runner?.run, scene: table.on ? "table" : gunshop.on ? "gunshop" : handiwork.on ? "hands" : crafts.on ? "crafts" : rigs.on ? "rig" : base.on ? "base" : "", what: (table.now || rigs.now)?.k || (base.on && base.id) || "", placing });

// Controls.
const keys = new Set(), stick = $("stick"), nub = $("nub");
let finger = null;
function drag(e) {
  if (e.pointerId !== finger) return;
  const b = stick.getBoundingClientRect(), R2 = b.width * 0.34, x = e.clientX - b.left - b.width / 2, z = e.clientY - b.top - b.height / 2, l = Math.max(R2, Math.hypot(x, z));
  joy = { x: x / l, z: z / l };
  if (Math.hypot(joy.x, joy.z) < 0.16) joy = { x: 0, z: 0 };
  nub.style.transform = "translate(" + (x / l) * R2 + "px," + (z / l) * R2 + "px)";
}
stick.onpointerdown = (e) => { finger = e.pointerId; stick.setPointerCapture(finger); drag(e); };
stick.onpointermove = drag;
stick.onlostpointercapture = () => { finger = null; joy = { x: 0, z: 0 }; nub.style.transform = ""; };
function press(id, down, up) {
  const b = $(id);
  b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); b.classList.add("down"); down(e); };
  b.onlostpointercapture = () => { b.classList.remove("down"); up?.(); };
}
function setAuto(on) {
  if (auto === on) return;
  // What he does by himself crouched he does not leave behind like that.
  if (!on && sneaking && way?.hunt) setSneak(false);
  auto = on;
  job = way = null;
  ferry.end();
  $("auto").classList.toggle("on", on);
  $("auto").setAttribute("aria-pressed", on);
}
function setSneak(on) {
  sneaking = on;
  $("sneak").classList.toggle("on", on);
  $("sneak").setAttribute("aria-pressed", on);
}
press("hit", () => { hitting = true; attack(); }, () => (hitting = false));
press("off", () => second("off"), () => (other = null));
press("more", () => second("more"), () => (other = null));
press("use", () => { using = true; use(); }, () => (using = false));
press("sneak", (e) => duck(e.timeStamp));
press("auto", () => { setAuto(!auto); play("click"); });
press("quick", () => { const p = buttons(s).quick; if (p && !isCure(s.gear[p])) second("quick"); else heal(); }, () => (other = null));
press("saw", () => power.swap());
press("fire", () => { firing = true; fire(); }, () => (firing = false));
// What the task wants out of his hands, or with the wall button: the window opens there, also as long as something for it is missing.
const asked = (at) => (sideways() ? [errand(s)] : current(s)?.tasks.filter((t) => progress(s, t) < t.n) || []).map((t) => (t?.goal || "").split(":")).filter(([a, k]) => (a === "craft" || a === "build") && (RECIPES[k] || (BUILDS[k] && !partOf(k)))).map((v) => v[1]).find((k) => madeAt(k) === at);
// The part of the house a task speaks of: the window opens there.
const meant = () => (sideways() ? [errand(s)] : current(s)?.tasks.filter((t) => progress(s, t) < t.n) || []).map((t) => aimOf(s, t?.goal || "")?.id).find(Boolean);
const openBuild = () => (s.zone ? fail("Строить можно только дома") : hunted(10) ? fail("Сначала отбейтесь от зомби") : base.open(aim.button === "build" ? aim.k : meant())), OPEN = { pack: () => panel.open("bag", { cure: ails || (!!cure() && !balmAt(s) && s.hp < maxHp(s)) }), craft: () => panel.open("craft", aim.button === "craft" ? { tab: "items", recipe: aim.k } : { tab: "items", ...(asked("items") ? { recipe: asked("items") } : {}) }), journal: () => panel.open("journal"), skills: () => panel.open("skills") };
$("dock").innerHTML = [["skills", "Навыки"], ["journal", "Журнал"], ["craft", "Крафт"], ["pack", "Рюкзак"]].map(([k, t]) => '<button data-k="' + k + '" aria-label="' + t + '">' + glyph(k) + "</button>").join("");
$("dock").onclick = (e) => OPEN[e.target.closest("[data-k]")?.dataset.k]?.();
// With two task lists a tap picks the one to follow, otherwise it opens the journal.
// What is pinned he can open: then the names stand there, and where to look.
let reads = false;
$("quest").onclick = (e) => {
  if (e.target.closest?.(".wish")) { reads = !reads; hudAt = 0; return void play("click"); }
  const lines = [...(current(s) ? ["main"] : []), ...errands(s).map((e) => e.line)];
  if (lines.length < 2 || s.follow) return OPEN.journal();
  s.track = lines[(Math.max(0, lines.indexOf(s.track)) + 1) % lines.length];
  onward();
  play("click");
};
// The small map: at home it is a way out as well, he need not walk around his own fences to the border first. Out there he gets home over the border
// only, or it would be a door out of every fight. Whoever stands at the fence keeps nobody from leaving, whoever is after him does.
$("map").onclick = () => {
  if (s.zone) return say("Чтобы уйти отсюда, перейдите зелёную границу");
  if (chased()) return say("Рядом зомби. Сначала отбейтесь");
  play("click");
  chooses();
};
$("gear").innerHTML = glyph("gear");
$("gear").onclick = () => panel.open("settings");
$("build").innerHTML = glyph("home");
$("build").onclick = openBuild;
// The browser makes no click while another finger is down. With the thumb on the joystick a second finger counts at once.
for (const id of ["dock", "quest", "map", "kit", "gear", "build"]) $(id).addEventListener("pointerdown", (e) => {
  if (e.isPrimary || e.pointerType === "mouse") return;
  e.preventDefault();
  (e.target.closest("button") || $(id)).click();
});
$("sneak").innerHTML = glyph("sneak");
$("auto").innerHTML = glyph("auto") + "<small>Авто</small>";
window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  const k = e.code;
  if (away || moment.on) return;
  wake();
  if (["Space", "ArrowUp", "ArrowDown"].includes(k)) e.preventDefault();
  if (placing) return base.on ? base.key(e) : undefined;
  if (!paused && !e.repeat && (cars.key(k) || saddle.key(k))) return;
  if (k === "Escape") return panel.mode ? panel.out() : undefined;
  const views = { KeyI: ["bag", OPEN.pack], Tab: ["bag", OPEN.pack], KeyC: ["craft", OPEN.craft], KeyJ: ["journal", OPEN.journal], KeyK: ["skills", OPEN.skills] }[k];
  if (views && !e.repeat && !["look", "dialog"].includes(panel.mode)) { e.preventDefault(); return panel.mode === views[0] ? panel.close() : views[1](); }
  if (paused || e.repeat || innerWidth <= innerHeight) return;
  // E is yes and Q is no, as long as somebody asks.
  if ((k === "KeyE" && bubble.yes()) || (k === "KeyQ" && bubble.no())) return;
  keys.add(k);
  if (k === "Space") attack();
  if (k === "KeyE") use();
  if (k === "KeyH") heal();
  if (k === "KeyG") { second(); other = null; }
  if (k === "KeyQ") { firing = true; fire(); firing = false; }
  if (k === "KeyB") openBuild();
  if (k === "KeyR" && !$("saw").hidden) power.swap();
  if (k === "KeyF") setAuto(!auto);
  if (k === "KeyX" || k === "ControlLeft") duck(e.timeStamp);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => { keys.clear(); hitting = other = using = false; save(); });
// Whoever is in the middle of his own scene when the page goes away keeps what he has done in it.
const stash = () => { if (handiwork.on && s.site) site.lend(s, handiwork.now?.share || 0); save(); cloud.flush(); };
window.addEventListener("pagehide", stash);
document.addEventListener("visibilitychange", () => { if (document.hidden) stash(); });
for (const t of ["pointerdown", "pointerup", "touchend"]) window.addEventListener(t, wake);
// A little slimmer where rooms are full, or corners would catch him.
const girth = () => (world.place ? 0.25 : 0.27);
// Snagged on a corner: step back to the middle of the free cell and look for the way again.
function unjam() {
  const { o, to, then, tries = 0 } = way, c = world.centre(s);
  if (tries > 3) { if (o && !o.spec) passBy(o); way = null; return; }
  walkTo(to, o);
  if (!way) return;
  Object.assign(way, { tries: tries + 1, then });
  if (!world.blocked(c.x, c.z, girth(), "hero", s.l || 0)) way.list.unshift(c);
}
// The way he takes by himself: out there never further over the border than he may go, and around the mines, see circuit.js.
const wayTo = (p) => world.path(s, p, undefined, s.zone && !s.l ? "wary" : "hero") || [];
function walkTo(p, o = null) {
  p = p.sill || p;
  const list = wayTo(p);
  // In automatic mode he does not walk over mines, not even for somebody who stands behind them.
  if (circuit.crosses(s, list)) { passBy(o, 20); return void (way = null); }
  way = { list, o, to: { x: p.x, z: p.z, l: p.l || 0 }, age: 0 };
}

// All that lies about on the whole map: in the big places also what is in the rooms he can walk into.
function everywhere() {
  const p = world.place;
  return s.zone && p ? [...things(), ...knocks.hands, ...p.finds.filter((f) => !f.R || f.R.open)] : around(14);
}
// What he does about the dead when he works by himself.
const wary = createWary({
  s, dist, hidden, walkTo, attack: () => attack(), setSneak, cure, heal, straight, yields: () => power.yields(), pressed: (f) => siege.pressed(f), prey: () => stealth.prey(), stop(text) { setAuto(false); fail(text); },
  blow: () => weapon().dmg * skill.force(s), beat: () => (powered(blade()?.k) ? 0.2 : weapon().rate / skill.tempo(s)), reach: () => weapon().reach,
  get foes() { return foes; }, get world() { return world; }, get mate() { return !!mate && !mate.down; }, get way() { return way; }, set way(v) { way = v; }, get sneaking() { return sneaking; }, get swings() { return swing > 0; }, get busy() { return !!job || swing > 0; }, get time() { return clock; },
});
// With a full backpack he goes to what he has come on and puts there what he has.
const ferry = createFerry({
  s, saddle, cars, play, say, changed, walkTo, wayTo, use, lift: () => circuit.lift(), shuns: (o) => wary.shuns(o), stop(text) { setAuto(false); fail(text); },
  get world() { return world; }, get way() { return way; }, set job(j) { job = j; }, set facing(a) { facing = a; },
});
// Is there room in such a backpack for what this gives him? more: for all of it, or what finds no place is lost. What lies in something he has not
// looked into he does not know: for that it takes a free place.
const kindOf = (o) => o.node?.gives?.[0] || o.piece || (o.t === "wreck" && o.fill.wait && o.fill.got) || "", fitsIn = (list, k, n = 1) => list.reduce((a, v) => a + (!v ? 99 : v.k === k ? (ITEMS[k].max || 1) - v.n : 0), 0) >= n;
function holds(bag, o, more) {
  const k = kindOf(o), list = (o.seen || s.rests[o.id]) && (o.loot || o.store?.list || o.list);
  return o.who || (k || !list ? fitsIn(bag, k, more && o.node?.gives ? fullOf(o.node) : 1) : list.some((v) => v && fitsIn(bag, v.k)));
}
// Would he get to it? A way of his own ends beside it.
function gets(o) {
  const list = wayTo(o);
  return !circuit.crosses(s, list) && gap(o, { ...(list.at(-1) || s), l: s.l }) <= reachOf(o) - 0.12;
}
// He could not get there. The second time he gives it up for good, or he would walk to and fro between two such things for ever.
const passBy = (o, sec = 25) => { if (o) { o.skip = clock + sec; o.vain = (o.vain || 0) + 1; } };
function advanceAuto() {
  // Danger first, see wary.js, then loot, then whatever the bag and tools allow.
  if (wary.step()) return;
  if (mate && s.follow.go) {
    if (job || swing > 0) return;
    if (mate.down && dist(mate) < 1.4) return use(mate);
    if (dist(mate) > (mate.down ? 1 : 2.4) && !(way?.age < 0.5)) walkTo(mate);
    return;
  }
  if (job || swing > 0 || way) return;
  if (s.hp < maxHp(s) * 0.35) { setAuto(false); return fail("Мало здоровья"); }
  // Under way with a full backpack, or on his way back from there.
  if (ferry.step()) return;
  const wanted = current(s)?.tasks.filter((t) => progress(s, t) < t.n).map((t) => t.goal.split(":")[0]) || [], bag = s.bag.slice(0, inv()), store = knows(s) ? s.chest : [];
  // trunk: what he has come on waits here with its box, light: his backpack as it would be when he comes back from there. So what has no room now
  // may have room then. For a single free place he does not go all the way and back to a box with all sorts of things, for what there is a lot of he
  // does. What he would have no room for even then he takes as far as it fits. Without a trunk he opens whatever he finds and takes what fits.
  const trunk = ferry.box(), light = trunk && ferry.light(), later = (o) => (trunk ? !!light && holds(light, o, true) && (!!kindOf(o) || light.filter((v) => !v).length > 1) : !kindOf(o)), now = (o) => holds(bag, o, light && later(o));
  // For many places he goes there at once. For two or three the way there and back counts as well: then he first fetches what still fits, or with a box
  // that is nearly full he would run to and fro.
  const won = light ? Math.max(1, light.filter((v) => !v).length - bag.filter((v) => !v).length) : 9, round = (o) => (won < 5 ? (dist(trunk) + dist(o, trunk) - dist(o)) / won : 0);
  // The nearest first, but on the whole map: he goes on as long as there is a tool for something and room for it.
  let best = null, bd = 1e9, left = false;
  for (const o of everywhere()) {
    if (o.skip > clock || o.vain > 1 || o.empty || circuit.mined(o) || wary.shuns(o) || (o.l || 0) !== (s.l || 0) || !(o.node || o.loot || o.t === "corpse" || o.t === "wreck" || (o.t === "find" && !o.lock)) || (o.node?.tool && !findTool(s, o.node.tool))) continue;
    if (Math.max(Math.abs(o.x), Math.abs(o.z)) > world.edge - 0.6) continue;
    const fits = now(o);
    if (!fits && !(kindOf(o) && fitsIn(store, kindOf(o))) && !later(o)) { left = true; continue; }
    const d = dist(o) + (fits ? 0 : round(o)) - (wanted.includes(o.t) ? 6 : 0) + (foes.some((e) => !e.spec.timid && !e.sleep && dist(e, o) < 5) ? 9 : 0) + (o.node?.tool ? 2 : 0);
    if (d < bd) { bd = d; best = o; }
  }
  // Upstairs at home there is nothing for him to do: first down into the yard.
  if (!best && !s.zone && s.l) return walkTo({ x: ARRIVE[0], z: ARRIVE[1], l: 0 });
  if (!best) {
    setAuto(false);
    return say(trunk ? (left ? ferry.why() : "На карте больше нечего собирать") : fitsIn(bag, "") || fitsIn(store, "") ? "На карте больше нечего собирать" : nowhere());
  }
  // What he cannot get to from here is no reason to go to the box. From another house he may get to it.
  if (trunk && !now(best)) { if (gets(best)) ferry.go(); else best.skip = clock + 60; return; }
  walkTo(best, best);
}
// Where joystick and keys pull, as he sees it on the screen.
const pull = () => [joy.x + (keys.has("KeyD") || keys.has("ArrowRight")) - (keys.has("KeyA") || keys.has("ArrowLeft")), joy.z + (keys.has("KeyS") || keys.has("ArrowDown")) - (keys.has("KeyW") || keys.has("ArrowUp"))];

// ---------- the roll ----------
let roll = null, rolledAt = -9, winded = 0, eager = 0;
const twice = pairs();
// Two quick taps on this button are for him and not for the browser, which likes to enlarge the page.
$("sneak").addEventListener("touchend", (e) => e.preventDefault());
// Seconds until he crouches after a press in the middle of a fight. pressed: when he has rolled with a single press, see duck().
let ducking = 0, pressed = -1e4;
// One press crouches, the next one stands up again, at once. Whoever has learnt to roll does that with a second press right after the
// first: then he waits with the crouching in a fight until it is clear that no second press follows. After a roll he stays on his feet
// for a while: a press too many, or one that comes a little too late, must not bring him to his knees among them.
function duck(at) {
  ducking = 0;
  // He has found the button: nobody has to point at it any more.
  if (!slowed) { bubble.calm(); $("sneak").classList.remove("glow"); }
  // While somebody fires from his post one press is a roll, if the stick says where to: nobody wants to crouch in the open then. A second press right after it is his old habit, and
  // not another roll. Whoever has not learnt it is told so once, and is not brought to his knees either.
  if (kinds.posts.some && !taken2() && !placing && Math.hypot(...pull()) > 0.3) {
    if (!skill.rolls(s)) { play("click"); if (!s.count["once:noroll"]) { s.count["once:noroll"] = 1; speak("Кувырок: навык за одно очко"); } return; }
    if (at - pressed < ROLL.twice * 1000) return;
    pressed = at;
    setSneak(false);
    return dive();
  }
  if (!skill.rolls(s)) { play("click"); return setSneak(!sneaking); }
  if (twice(at) && !placing) { setSneak(false); return dive(); }
  play("click");
  if (clock - rolledAt < ROLL.stand) return;
  if (sneaking || combat <= 0) return setSneak(!sneaking);
  ducking = ROLL.twice;
}
function dive() {
  if (taken2() || !skill.rolls(s)) return;
  // A little too early: he rolls as soon as he has his breath back.
  if (roll || winded > 0) return void (eager = ROLL.wait);
  if (paused || placing) return;
  const lack = weak(s);
  if (!tire(s)) {
    play("full");
    strain("weak");
    return speak("Сил нет. Надо " + (lack.length > 1 ? "попить и поесть." : lack[0] === "water" ? "попить." : "поесть."));
  }
  const [jx, jz] = pull();
  if (Math.hypot(jx, jz) > 0.05) facing = Math.atan2(jx * COS + jz * SIN, jz * COS - jx * SIN);
  // From here on he is turned as his legs were.
  hero.veer = 0;
  roll = { t: 0, x: Math.sin(facing), z: Math.cos(facing), dust: 0, ...skill.rollOf(s, ROLL) };
  rolledAt = clock;
  // Until he is up again his hands are as busy as in the middle of a blow, and whatever he worked on has to wait.
  job = way = swingAt = null;
  struck = true;
  strikes = { o: null, left: false };
  swing = swingLen = roll.time;
  note(s, "roll");
  play("roll");
  $("sneak").classList.remove("glow");
  slowed = 0;
  bubble.calm();
  strain("spent");
  for (const side of [-0.25, 0, 0.25]) dust(-0.1, side);
  // Whoever was taking aim at him strikes now, at the place where he was.
  for (const f of foes) if (f.aim > 0 && f.alert && f.prey === s) lunge(f);
  hudAt = 0;
}
// Food and water in the corner show what a roll has taken, or that they do not suffice for one.
function strain(how) {
  const box = $("needs");
  box.className = "";
  void box.offsetWidth;
  box.className = how;
}
// The numbers are drawn anew whenever they change, so they must not go on blinking.
$("needs").onanimationend = () => { $("needs").className = ""; };
const dust = (far, side = 0) => puffs.add(s.x + roll.x * far + roll.z * side, floorY + 0.16, s.z + roll.z * far - roll.x * side, world.hard(s.x, s.z, s.l || 0) ? 0xd8d0c4 : 0xc8b48a, 1.15, 0.6);
function tumble(dt) {
  const from = covered(roll.t, roll), far = covered((roll.t += dt), roll) - from, n = Math.ceil(far / 0.12), { x, z } = roll;
  going = [x, z];
  // In short steps, so that he never jumps over a wall.
  for (let i = 0; i < n; i++) { slide(s, (x * far) / n, (z * far) / n, girth(), "hero"); if (world.place?.step(s)) { tideAt = 0; hunt = null; } }
  if ((roll.dust -= dt) < 0) { roll.dust = 0.07; dust(-0.3); }
  hero.move = 0.7;
  rim();
  if (roll.t < roll.time && !paused) return;
  winded = roll.rest;
  getUp();
}
// Does he get away from this blow by rolling? In the middle of a roll nothing reaches him. If he rolled earlier, after
// the enemy took aim, he has to be out of its reach by now, or at its side.
const slipped = (f, d) => (roll && roll.t < ROLL.safe) || (rolledAt >= f.sign && (d >= reach(f.spec) || flank(f, s)));
// How fast he throws himself forward while his arms come down. TRACK: up to this stage of the blow he still turns to the hero.
// Beside a bicycle he runs along while he strikes, so nobody simply rolls out from under the blow. Only a bend at the last moment helps.
const along = () => (s.riding === "bike" ? Math.abs(saddle.body?.v || 0) : 0);
const TRACK = 0.3, leapOf = (f) => (isBoss(f) ? 0 : heavy(f) ? 1.7 : quick(f) ? 4.4 : 2.5);
// The blow begins: from here on it strikes at what it looks at.
function lunge(f) {
  Object.assign(f, { act: Math.max(0.01, stage(f)), done: false, at: null, wait: f.spec.delay + leadOf(f) - f.aim, sign: clock - f.aim, dir: Math.atan2(f.prey.x - f.x, f.prey.z - f.z), aim: 0 });
}
// The first heavy blow since he has learnt to roll: everything slows down, and a plate at the button says how to get away from it. The
// button glows until he has done it.
function lesson(f) {
  if (!skill.rolls(s) || s.count["once:roll"] || roll || taken2() || !heavy(f) || weak(s).length) return;
  s.count["once:roll"] = 1;
  slowed = 2.5;
  bubble.hint("sneak", (window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ? "Дважды X" : "Дважды быстро") + ": кувырок", 0.9);
  $("sneak").classList.add("glow");
  setTimeout(() => $("sneak").classList.remove("glow"), 12000);
}
function getUp() {
  if (roll) upright(hero);
  roll = null;
}

// Whoever is near and has noticed him he looks in the face, with his whole chest and with what he holds, also while he walks past him. With a gun that has
// just been fired it is the one he shoots at, however far away. He only shows them his back when he runs from them, and even then not as long as he shoots or
// strikes: then he walks backwards. FACE: so near, CLOSE: so near also somebody who has not noticed him. headed: where his feet have gone last, halted: so long he
// has stood, for between two parts of a way he does so for a moment, and that is no time to look round.
const FACE = 6, CLOSE = 2.6, PAUSED = 0.12;
let eyed = null, eyedAt = 0, headed = facing, halted = 0;
function faced(dt) {
  const fine = (f) => f && f.hp > 0 && foes.includes(f);
  if ((eyedAt -= dt) > 0 && (!eyed || fine(eyed))) return eyed;
  eyedAt = 0.14;
  if (gunAt > 0 && swing <= 0) { const f = aimAt(gun()?.range || FACE); if (f && !f.spec.timid) return (eyed = f); }
  // Whoever has the turn to fire at him he looks at from afar, if nobody else is right before him.
  const post = kinds.posts.eye;
  let best = null, bd = post ? CLOSE : FACE;
  for (const f of foes) {
    if (f.sleep || f.spec.timid || f.hp <= 0 || hidden(f)) continue;
    const d = dist(f);
    if (d > FACE || (!f.alert && d > CLOSE) || f === post) continue;
    // He does not look from one to the other all the time.
    const far = d - f.spec.size * 0.25 - (f === eyed ? 0.8 : 0);
    if (far < bd && !world.between(s, f, true)) { bd = far; best = f; }
  }
  if (!best && post && dist(post) < 12) best = post;
  return (eyed = best);
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// The direction he turns to, or nothing. [dx, dz]: where he goes.
function looksTo(dt, moving, dx, dz) {
  const was = hero.faces, way2 = moving ? Math.atan2(dx, dz) : null;
  // The running saw turns him by itself, see power.js.
  hero.faces = power.busy;
  if (power.busy) return null;
  const f = job ? null : swing > 0 ? (foes.includes(swingAt) ? swingAt : null) : faced(dt);
  halted = moving ? 0 : halted + dt;
  if (!f) return swing > 0 ? null : way2;
  if (!was && !moving && halted < PAUSED && swing <= 0 && gunAt <= 0) return null;
  const at = Math.atan2(f.x - s.x, f.z - s.z);
  // Once he looks at him he goes on with it until he has him well behind him, or he would turn to and fro whenever he goes past him.
  if (moving && Math.cos(at - way2) < (was ? -0.5 : 0) && !firing && !keys.has("KeyQ") && !(gunAt > 1.8) && !wants() && swing <= 0) return way2;
  hero.faces = true;
  return at;
}
// His legs go where he goes: to the side from his hips down, and backwards when that is behind him.
function gait(dt, moving, dx, dz) {
  if (moving) headed = Math.atan2(dx, dz); else if (!hero.faces) headed = facing;
  const off = moving && hero.faces ? wrap(headed - facing) : 0;
  hero.back = Math.abs(off) > (hero.back ? 1.4 : 1.8);
  const to = Math.max(-1.2, Math.min(1.2, hero.back ? wrap(off + Math.PI) : off));
  hero.veer = (hero.veer || 0) + (to - (hero.veer || 0)) * Math.min(1, dt * 11);
}
// Which hand is asked to strike, as long as its button is held.
const wants = () => { const o = hitting || keys.has("Space") ? "first" : other || (keys.has("KeyG") && s.gear[buttons(s).off]); return o === "first" ? { own: blade() } : o && inHands(s).includes(o) && wields(o.k) && !powered(o.k) ? { own: o } : null; };
function moveHero(dt) {
  const [jx, jz] = pull();
  const l = Math.hypot(jx, jz);
  // His feet belong to the car he sits in or pushes, or to what he rides.
  const lead = l > 0.05 ? { x: (jx * COS + jz * SIN) / l, z: (jz * COS - jx * SIN) / l } : null;
  if (saddle.hold(dt, lead)) { if (auto) setAuto(false); job = way = null; hero.move = 0; return rim(); }
  if (cars.hold(dt, lead, using || keys.has("KeyE"))) { if (auto) setAuto(false); job = way = null; if (!cars.drives) going = [0, 0]; hero.move = 0; return rim(); }
  // On a chair he gets up first, see sitting.js. That is what it means as well when he is told to work by himself.
  if (sitting.hold(dt, lead, !!wants() || firing || auto)) { job = way = null; going = [0, 0]; hero.move = 0; return rim(); }
  let dx = 0, dz = 0, pace = 1;
  if (l > 0.05) {
    if (auto) setAuto(false);
    job = way = null;
    pace = Math.min(1, Math.max(0.45, l));
    dx = (jx * COS + jz * SIN) / l;
    dz = (-jx * SIN + jz * COS) / l;
  } else if (wants()) {
    const { own } = wants(), f = closestFoe(5, own?.k), r = weapon(own).reach;
    if (f && dist(f) > r * 0.9 + f.spec.size * 0.2 && swing <= 0) { const d = dist(f); dx = (f.x - s.x) / d; dz = (f.z - s.z) / d; }
    else if (swing <= 0) attack(own);
  } else if (way) {
    const o = way.o;
    way.age += dt;
    if (o?.spec) {
      if (!foes.includes(o)) way = null;
      else if (dist(o) <= weapon().reach) { attack(); if (!auto) way.age = 0; }
      else if (way.age > 0.5) walkTo(o, o);
    } else if (o && gap(o) <= reachOf(o) - 0.12 && (!["find", "door"].includes(o.t) || around().includes(o))) { const act = way.then || use; way = null; act(o); }
    if (way && !(o?.spec && dist(o) <= weapon().reach)) {
      const close = world.place ? 0.06 : 0.14;
      while (way.list.length && Math.hypot(way.list[0].x - s.x, way.list[0].z - s.z) < close) way.list.shift();
      const n = way.list[0] || (way.to.l === (s.l || 0) && Math.hypot(way.to.x - s.x, way.to.z - s.z) > 0.2 && !world.blocked(way.to.x, way.to.z, 0.2, "hero", s.l || 0) ? way.to : null);
      if (!n || way.age > 60) { passBy(o); way = null; }
      else {
        const d = Math.hypot(n.x - s.x, n.z - s.z);
        pace = Math.min(1, d / (4.5 * skill.fleet(s) * dt));
        dx = (n.x - s.x) / d;
        dz = (n.z - s.z) / d;
      }
    }
  }
  // What he wears carries him or holds him back, see sets.js.
  pace *= attire.paceOf(s) * loadOf(s.gear) * (sneaking ? attire.creep(s) : 1);
  const moving = !!(dx || dz), speed = (sneaking ? 2.3 * skill.creep(s) : 4.5 * skill.fleet(s)) * (skill.rushes(s) && clock - rolledAt < skill.RUSH.long ? skill.RUSH.fast : 1) * (buffed(s, "swift") ? 1.15 : 1) * (ITEMS[s.gear.body?.k]?.fleet || 1) * pace * skill.stride(s, swing > 0 ? 0.42 : gunAt > 2 ? gun()?.slow || 0.6 : power.slow()) * (s.food <= 0 || s.water <= 0 ? 0.8 : 1) * kinds.drag();
  going = [dx, dz];
  const eye = looksTo(dt, moving, dx, dz);
  if (eye !== null) facing += wrap(eye - facing) * Math.min(1, dt * 13);
  gait(dt, moving, dx, dz);
  if (moving) {
    const px = s.x, pz = s.z;
    slide(s, dx * speed * dt, dz * speed * dt, girth(), "hero");
    // Something low is between him and the one he wants to strike: he does it from where he is.
    if (l <= 0.05 && wants() && swing <= 0 && Math.hypot(s.x - px, s.z - pz) < speed * dt * 0.15) attack(wants());
    if (world.place?.step(s)) { tideAt = 0; hunt = null; }
    if (way && Math.hypot(s.x - px, s.z - pz) < speed * dt * 0.15) { way.stuck = (way.stuck || 0) + dt; if (way.stuck > 0.3) unjam();  }
    phase += dt * speed * 2.35 * (hero.back ? -1 : 1);
    stepAt -= dt * speed;
    // His steps are heard by those with good ears, unless he crouches.
    if (stepAt < 0) { stepAt = 1.33; play("step", sneaking ? 0.3 : 0.9, world.hard(s.x, s.z, s.l || 0)); noise(0, s, skill.soft(s) ? 0 : sneaking ? 0.45 : 4); }
  }
  hero.move = (hero.move || 0) + ((moving ? Math.min(1, speed / 4) : 0) - (hero.move || 0)) * Math.min(1, dt * 12);
  rim();
}
// Does he stand beside what he has come on?
const atWheels = () => { const k = s.zone && !s.riding && came(s), o = k && (k === "grom" ? cars.grom : saddle.where(k)); return !!o && dist(o) < (k === "grom" ? 4.6 : 2.4); };
// The border of a place: behind it begins the map.
const FLEE = 0.7;
let fleeAt = 0;
// What he rides stands as soon as the map lies before him.
const halt = () => { if (saddle.body) saddle.body.v = 0; cars.front?.hold(); };
// Where he would go if nothing calls him anywhere: home, or as far as what he has gets him, if he sits on something already as far as that does.
const next2 = () => { const far = s.zone ? 0 : ZONES.findIndex((z, i) => { const k = isFar(i) && !lockOf(s, i) && mountOf(s, i); return k && (!s.riding || k === s.riding); }); return s.zone ? 0 : far > 0 ? far : 1; };
// He sits on what he wants to ride, or stands at the border: the map lies before him, and he chooses where to go.
function chooses() {
  halt();
  panel.open("map", { place: goalZone() ?? next2() });
}
// He has brought something that fits: the mark stands over the stand of that, "moto" or "grom", see brings(), until he has had other things
// to do for a while.
const RECALL = 60;
let stood = "", stoodAt = 0;
const onward = () => { stood = ""; stoodAt = clock; hudAt = 0; };
function rim() {
  const limit = world.edge + 1.2, at = cars.front || s;
  if (at === s) {
    s.x = Math.max(-limit, Math.min(limit, s.x));
    s.z = Math.max(-limit, Math.min(limit, s.z));
  }
  // Of a car whatever end of it goes first.
  const out = Math.max(Math.abs(at.x), Math.abs(at.z)) > world.edge + 0.6;
  // With somebody to bring home only the path by which they came leads out.
  const path = mate && ally.gateway(), stuck = mate && (mate.down ? form(mate.k, "Он ранен. Вернитесь и поднимите его", "Она ранена. Вернитесь и поднимите её") : Math.hypot(s.x - path.x, s.z - path.z) > 8 ? "Домой вдвоём только той же дорогой, которой вы пришли" : !ally.free ? "Дорогу держат зомби. Прорвитесь вдвоём" : dist(mate) > 7 ? form(mate.k, "Дождитесь его: он ещё идёт", "Дождитесь её: она ещё идёт") : "");
  // "wait": something holds him back. As soon as nothing does the map opens by itself, he need not step back and come again.
  if (out && stuck) { if (!atEdge) say(stuck); if (atEdge !== true) atEdge = "wait"; }
  // One step back too far in a fight does not lay the map over it, nor does one behind what he has come on, to get at its box, unless he brings
  // somebody home. Who goes on running over the border wants to get away, but out there nobody does who works by himself: he only carries something to that
  // box.
  const pushes = (Math.abs(at.x) > world.edge + 0.6 ? going[0] * Math.sign(at.x) : 0) + (Math.abs(at.z) > world.edge + 0.6 ? going[1] * Math.sign(at.z) : 0) > 0.5;
  if (!out || !pushes) fleeAt = clock;
  if (out && !stuck && atEdge !== true && (mate || !auto || !s.zone) && ((!hunted(7) && (mate || !atWheels())) || clock - fleeAt > FLEE)) { atEdge = true; $("toast").className = ""; chooses(); }
  if (!out && Math.max(Math.abs(at.x), Math.abs(at.z)) < world.edge) atEdge = false;
}
// lean: to which side the hero got past the last thing that stood at an angle. ROUND: so far he is led around a corner he only brushes.
let lean = 1;
const ROUND = [0.04, 0.08, 0.12];
function slide(o, dx, dz, r, who) {
  const l = o.l || 0, inside = world.blocked(o.x, o.z, r * 0.9, who, l), X = o.x, Z = o.z;
  if (inside || !world.blocked(o.x + dx, o.z, r, who, l)) o.x += dx;
  if (inside || !world.blocked(o.x, o.z + dz, r, who, l)) o.z += dz;
  if (who !== "hero" || inside) return;
  // Along the hull of a car that stands askew he slides like along a straight wall. Whoever walks right against something stops.
  const want = Math.hypot(dx, dz), got = Math.hypot(o.x - X, o.z - Z);
  if (want < 1e-4 || got > want * 0.6) return;
  for (const a of [0.4, 0.8, 1.15]) for (const k of [lean, -lean]) {
    const c = Math.cos(a), n = Math.sin(a) * k, x = (dx * c + dz * n) * c, z = (dz * c - dx * n) * c;
    if (world.blocked(X + x, Z + z, r, who, l)) continue;
    if (want * c > got) { o.x = X + x; o.z = Z + z; lean = k; }
    return;
  }
  // Only the corner of something stands in his way: a little to the side there is room, so he glides past it instead of stopping.
  if (got > want * 0.2) return;
  const fx = dx / want, fz = dz / want;
  for (const k of [lean, -lean]) for (const far of ROUND) {
    const sx = -fz * k, sz = fx * k, step = Math.min(want, far);
    if (world.blocked(X + sx * step, Z + sz * step, r, who, l)) break;
    if (world.blocked(X + sx * far + fx * 0.06, Z + sz * far + fz * 0.06, r, who, l)) continue;
    o.x = X + sx * step; o.z = Z + sz * step; lean = k;
    return;
  }
}

// Can this one walk straight to a point?
function straight(f, p, r) {
  const d = Math.hypot(p.x - f.x, p.z - f.z);
  for (let i = 0.4; i < d - 0.5; i += 0.4) if (world.blocked(f.x + ((p.x - f.x) / d) * i, f.z + ((p.z - f.z) / d) * i, r, "foe", f.l || 0)) return false;
  return true;
}
// The next step of somebody who hunts the hero through streets, rooms and stairs.
function stalk(f) {
  const l = f.l || 0, L = s.l || 0, map = tide?.[l];
  if (!map) return null;
  if (l !== L) {
    let best = null, bd = 0.7;
    for (const q of world.place.stairs) if ((q.a === l && L > l) || (q.b === l && L < l)) { const [near, far] = world.ends(q, l), d = world.place.stairAt(f.x, f.z, l) === q ? 0 : Math.hypot(near.x - f.x, near.z - f.z); if (d < bd) { bd = d; best = far; } }
    if (best) return best;
  }
  return map.step(f);
}
// Only bodies near the picture are drawn, a crowd is dear.
// The great ones, each of them alone in his place. What they are about to do lies on the ground far from them: it is drawn as well
// while they themselves are still outside of the picture.
const great = (f) => ["boss", "commandant", "storekeeper", "tug"].includes(f.kind);
const onScreen = (f) => { v3.set(f.x, foot(f) + 1, f.z).project(cam); return Math.abs(v3.x) < 1.2 && Math.abs(v3.y) < 1.35; };
// In the big places a wall hides the hero, and only what is near and in sight costs time.
function watch(f, dt) {
  const L = s.l || 0, l = f.l || 0, away = Math.hypot(f.x - s.x, f.z - s.z), den = hidden(f);
  const show = (f.g.visible = !den && away < 24 && world.place.seen(l, L, f) && (great(f) || onScreen(f)));
  // Out of sight means out of the scene: a hundred skeletons cost time even when nobody sees them.
  if (show !== !!f.g.parent) { if (show) scene.add(f.g); else scene.remove(f.g); }
  if (den) {
    if (f.knock > 0 && (f.knock -= dt) <= 0) { const d = f.den.doors.find((q) => !q.free); f.knock = 0; if (d && away < 16) { d.rattle = 0.7; play("bang", 1 - away / 17); } }
    return false;
  }
  return f.alert || f.act > 0 || away < 26 || !!f.lured || f.kind === "tug";
}
function spotted(f, d, range, dt) {
  if (d > range || (f.look = (f.look || 0) - dt) > 0) return false;
  f.look = 0.15 + Math.random() * 0.2;
  return !world.between(f, s, true) || (d < 1.8 && !sneaking);
}
// Since some of them hit the hero harder: this part of it his people and his walls feel, as much as ever.
const MILD = { walker: 0.67, runner: 0.6, farmer: 0.88, heavy: 0.56, brute: 0.75, boss: 0.7 };
function moveFoe(f, dt) {
  // At home they come over the edge and tear down what is in their way, see the fence in estate.js.
  const place = s.zone ? world.place : null;
  if (place && !watch(f, dt)) return;
  // For a moment he stands as still as whoever has hit him, see reel.js.
  if ((f.halt > 0 || f.owes > 0) && !(dt = passes(f, dt))) return;
  if (f.low) return den.creep(f, dt);
  // At his own house a door is a wall for those who have come there, see siegers.js.
  const kin = f.siege ? "dead" : "foe";
  if (f.siege) siege.mind(f, dt);
  const { spec } = f, prey = siege.prey(f) || (mate ? ally.prey(f, mate) : s), d = (prey === s ? cars.reach(f) : null) ?? dist(f, prey), rad = Math.min(0.27, 0.26 * spec.size) * (f.squeeze > 0 ? 0.3 : 1);
  f.idle += dt;
  f.wait -= dt * (f.rush || 1);
  // Thin until the whole body fits again: whoever is inside a wall would just walk on through it.
  if (f.squeeze > 0 && (f.squeeze -= dt) <= 0 && world.blocked(f.x, f.z, Math.min(0.27, 0.26 * spec.size) * 0.9, kin, f.l || 0)) f.squeeze = 0.2;
  if (f.flash > 0) f.flash -= dt;
  const kick = Math.hypot(f.push.x, f.push.z);
  if (kick > 0.05) { slide(f, f.push.x * dt, f.push.z * dt, rad, kin); f.push.x *= 1 - Math.min(1, dt * 7); f.push.z *= 1 - Math.min(1, dt * 7); }
  if (f.sleep) {
    pose(f.rig, { idle: 0, crouch: 0 });
    f.g.rotation.set(-1.45, 0.9, 0, "YXZ");
    f.g.position.set(f.x, foot(f) + 0.16, f.z);
    if (!f.dormant && (s.count["equip:weapon"] || 0) > 0 && (f.rise = (f.rise || 0) + dt) > 1.4) { f.sleep = false; f.stand = 0; play("groan", 0.9); f.wait = 1.2; }
    return;
  }
  if (f.stand !== undefined && f.stand < 1) {
    f.stand = Math.min(1, f.stand + dt * 0.9);
    f.g.rotation.set(-1.45 * (1 - f.stand), 0.9, 0, "YXZ");
    f.g.position.y = foot(f) + 0.16 * (1 - f.stand);
    pose(f.rig, { idle: f.idle, undead: true, crouch: 1 - f.stand });
    if (f.stand === 1) { f.dir = 0.9; f.alert = true; }
    return;
  }
  // Noticing the hero: crouching helps, and helps more from behind. Whoever has no eyes only hears him.
  const heard = kinds.hears(f, d, dt);
  if (!f.alert) {
    // How near he has to come: see stealth.js, and what he wears hides him, see sets.js. Nobody disturbs two who speak with each other.
    const range = (patrol.eyes(f) ?? quiet.eyes(f, s, sneaking)) * attire.seenOf(s) * (beam?.on ? GLARE : 1);
    if (!invite.lull && !cars.hides && !siege.blind(f) && (heard ?? (place ? spotted(f, d, range, dt) : d < range && (!world.inHouse(f.x, f.z) || d < 4.6 || world.inHouse(s.x, s.z))))) {
      f.alert = true;
      if (!spec.timid) { play(isBoss(f) ? "roar" : spec.animal ? "wolf" : "attack", 1); float(f, "!", "spot"); }
    }
  } else {
    // They follow by ear as long as there is a short way, and give up where there is none.
    if (f.scent > 0) f.scent -= dt;
    const lost = f.scent > 0 ? false : heard !== undefined ? !heard : place ? (d > 1.6 && !f.clear && !f.next) || (d > spec.sight * 1.9 && !(!spec.timid && tide?.[f.l || 0]?.cost(f) < 24)) : d > spec.sight * 1.9;
    f.calm = lost ? (f.calm || 0) + dt : 0;
    if (f.calm > (spec.timid ? 1.2 : 3)) { f.alert = false; f.home = { x: f.x, z: f.z }; f.calm = 0; }
  }
  if (Math.random() < dt * (place ? 0.03 : 0.07) && !spec.timid) play(spec.animal ? "wolf" : "groan", Math.max(0, 1 - d / 15) * 0.8);
  // Some do what only their kind does, see kinds.js.
  const own = kinds.act(f, dt, d, prey);
  if (paused) return;
  let go = own?.go || null, speed = (own?.speed ?? spec.speed) * (f.alert ? f.rage || 1 : 1) * (f.rush || 1) * kinds.pace(f, dt) * siege.pace(f);
  if (own) f.aim = 0;
  else if (f.stun > 0) { f.stun -= dt; f.aim = 0; }
  else if (f.act > 0) {
    f.act += dt * tempo(f);
    if (!f.done && f.act > 0.5 && !f.at && prey === s && slipped(f, d)) { f.done = true; play("swing"); float(s, "Мимо", "dodge"); note(s, "dodge"); }
    if (!f.done && f.act > 0.5) {
      f.done = true;
      if (f.at) { if (f.at.m) cars.bang(f, f.at); else if (s.built.includes(f.at)) hitWall(f.at, spec.hit * (MILD[f.kind] || 1)); }
      else if (d < 1.5 * spec.size + 0.25 && !(place && world.between(f, prey))) { const hit = spec.hit * (f.fury || 1); if (prey !== s) { const mild = hit * (MILD[f.kind] || 1); prey.guard ? siege.hurt(prey, mild) : ally.hurt(mate, mild); } else if (cars.hides) cars.bang(f); else kinds.lands(f, damage(hit, spec.name.toLowerCase(), f)); if (paused) return; }
      else play("swing");
    }
    // He throws himself forward with it: a step back is not enough to get away.
    else if (!f.done && !f.at && f.act < 0.5 && d > 0.95 * spec.size && !(place && f.act < 0.02 && world.between(f, prey))) { const t2 = f.act < TRACK; go = t2 ? [(prey.x - f.x) / d, (prey.z - f.z) / d] : [Math.sin(f.dir), Math.cos(f.dir)]; speed = leapOf(f) + (leapOf(f) && prey === s ? along() : 0); }
    if (f.act >= 1) f.act = 0;
  } else if (f.alert && spec.timid) {
    const a = Math.atan2(f.x - s.x, f.z - s.z);
    f.flee ??= a;
    if ((f.think -= dt) < 0 || world.blocked(f.x + Math.sin(f.flee), f.z + Math.cos(f.flee), 0.4)) { f.flee = a + (Math.random() - 0.5) * 2.2; f.think = 0.7; }
    if (Math.max(Math.abs(f.x), Math.abs(f.z)) > world.edge - 1.5) f.flee = Math.atan2(-f.x, -f.z) + (Math.random() - 0.5) * 1.6;
    go = [Math.sin(f.flee), Math.cos(f.flee)];
    if (d > 12) go = null;
  } else if (f.alert) {
    f.busy = false;
    combat = Math.max(combat, d < 11 ? 1.5 : 0);
    const lead = leadOf(f), touch = 1.12 * spec.size + 0.2 + leapOf(f) * windOf(f) * 0.8, near = d < touch, close = d < touch + spec.speed * lead, cut = close && !!world.between(f, prey);
    // The first sign of a blow: it takes aim on its last steps. The heavy ones growl already now.
    if (close && !cut && f.wait <= lead) {
      if (!f.aim) { if (prey === s) lesson(f); if (heavy(f)) play("attack", 0.7); }
      f.aim = Math.min(lead, (f.aim || 0) + dt);
      f.prey = prey;
    } else f.aim = Math.max(0, (f.aim || 0) - dt * 3);
    if (near && !cut && f.wait <= 0 && f.aim >= lead) { lunge(f); if (!heavy(f)) play(spec.animal ? "wolf" : "attack", 0.7); }
    else if (place && (cut || d > 0.95 * spec.size)) {
      if ((f.think -= dt) < 0) { f.think = 0.25 + Math.random() * 0.2; f.clear = d < 10 && straight(f, prey, rad); f.next = f.clear ? null : stalk(f); }
      else if (f.next && Math.hypot(f.next.x - f.x, f.next.z - f.z) < 0.3) f.next = stalk(f);
      const n = f.clear ? prey : f.next;
      if (n) { const l = Math.max(0.01, Math.hypot(n.x - f.x, n.z - f.z)); go = [(n.x - f.x) / l, (n.z - f.z) / l]; }
    } else if (cut || d > 0.95 * spec.size) {
      f.think -= dt;
      if (f.think < 0) {
        f.think = 0.55 + Math.random() * 0.3;
        // On another storey of the house: to the stairs first.
        const l = f.l || 0, other = l !== (prey.l || 0);
        let clear = !other;
        for (let i = 0.4; i < d - 0.5 && clear; i += 0.4) clear = !world.blocked(f.x + ((prey.x - f.x) / d) * i, f.z + ((prey.z - f.z) / d) * i, rad, kin, l);
        const cutOff = !clear && !l && !world.joined(f, other ? world.lead(f, prey) : prey, kin);
        f.way = clear || cutOff ? null : world.path(f, prey, 30000, kin);
        // Barricaded in: go for the wall between them, or for the nearest one the player built.
        f.wall = null;
        if (cutOff) {
          const b = world.between(f, prey);
          f.wall = isFort(b?.built) ? b : world.objects.filter((o) => isFort(o.built)).reduce((a, o) => (!a || dist(o, f) + dist(o) < dist(a, f) + dist(a) ? o : a), null);
          if (f.wall) f.way = world.path(f, f.wall, 6000, kin);
        }
      }
      while (f.way?.length && Math.hypot(f.way[0].x - f.x, f.way[0].z - f.z) < 0.3) f.way.shift();
      const n = f.way?.[0] || f.wall || prey, l = Math.max(0.01, Math.hypot(n.x - f.x, n.z - f.z));
      go = [(n.x - f.x) / l, (n.z - f.z) / l];
      if (f.wall) {
        const b = f.wall, wx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, f.x)), wz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, f.z));
        if (Math.hypot(wx - f.x, wz - f.z) < 0.42 * spec.size + 0.25) {
          go = null;
          if (f.wait <= 0) { f.at = b.built; f.act = 0.01; f.done = false; f.wait = spec.delay; f.dir = Math.atan2(wx - f.x, wz - f.z); }
        }
      }
    }
  } else if (f.siege) {
    // At the door of his house, or at his fence, see siegers.js.
    [go, speed] = siege.lead(f, dt);
  } else if (f.lured) {
    // One of the crowd before the shop: to the siren, or back to the window.
    [go, speed] = patrol.lead(f, dt);
  } else if (f.lure) {
    // The horn of a car: he goes there and beats against it, see parking.js.
    speed *= 0.85;
    go = follow(f, s.time, dt, { hull: cars.hull, path: (a, c) => world.path(a, c, 30000, "foe"), strike: (q, c) => Object.assign(q, { at: c, act: 0.01, done: false, wait: spec.delay }) });
  } else if (f.post) {
    // He beats against the door of somebody who hides until he sees the hero.
    speed *= 0.42;
    go = den.pound(f, dt);
  } else if (f.gaze) {
    f.busy = true;
    // Something calls him nearer: he goes there first.
    const to = f.seek, l = to && Math.hypot(to.x - f.x, to.z - f.z);
    if (to && (l < 0.4 || f.still > 0.6)) f.seek = null;
    if (f.seek) { speed *= 0.6; go = [(to.x - f.x) / l, (to.z - f.z) / l]; } else {
      const turn = Math.atan2(f.gaze[0] - f.x, f.gaze[1] - f.z) - f.dir;
      f.dir += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 2);
    }
  } else {
    speed *= spec.animal ? 0.22 : 0.42;
    go = quiet.stroll(f, dt);
  }
  if (go) {
    const turn = Math.atan2(go[0], go[1]) - f.dir;
    f.dir += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7);
    const room2 = siege.room(f);
    for (const o of foes) if (o !== f && !o.sleep) { const q = dist(o, f); if (q < room2 && q > 0.01) { go[0] += ((f.x - o.x) / q) * 0.7; go[1] += ((f.z - o.z) / q) * 0.7; } }
    const k = Math.min(1, 1 / Math.hypot(go[0], go[1]));
    const fx = f.x, fz = f.z;
    slide(f, go[0] * k * speed * dt, go[1] * k * speed * dt, rad, kin);
    // At home there are stairs as well, in the finished house.
    world.place?.step(f);
    // Caught on a corner: slip through as a thinner body for a moment.
    f.still = Math.hypot(f.x - fx, f.z - fz) < speed * dt * 0.15 ? (f.still || 0) + dt : 0;
    if (f.still > 0.8) { f.squeeze = 1.2; f.still = 0; }
    f.phase += dt * speed * (spec.animal ? 2.6 : 2.9) / spec.size;
  }
  f.move = (f.move || 0) + ((go ? Math.min(1, 0.35 + speed / 4) : 0) - (f.move || 0)) * Math.min(1, dt * 9);
  pose(f.rig, { phase: f.phase, move: f.move, idle: f.idle, act: f.act, undead: true });
  threaten(f.rig, (!f.alert && f.beat) || stage(f));
  reel(f, dt);
  f.g.position.set(f.x, foot(f), f.z);
  f.g.rotation.set(f.flash > 0 ? -f.flash * 1.1 : 0, f.dir, 0, "YXZ");
  kinds.stand(f, dt);
  if (f.siege) siege.stand(f, dt);
}
function hitWall(b, n) {
  const o = world.objects.find((v) => v.built === b);
  b.hp -= n * 0.9;
  play(b.grade === 2 ? "clang" : "chop");
  burst(b.x, 0.8, b.z, [[0xb98a5c, 0x8f6843], [0xa98a90, 0x7f6a70], [0xffd27a, 0x8a9aa2]][b.grade || 0], 6, 0.8);
  if (o) o.shake = 0.25;
  world.wear();
  if (b.hp <= 0) { smash(b); s.ruins.push({ t: b.t, mod: "fence", i: b.i, x: b.x, z: b.z, rot: b.rot || 0, g: b.grade || 0 }); world.wear(); world.add("rubble", b.x, b.z, b.rot, { ruin: s.ruins.at(-1) }); say(b.t === "gate" ? "Ворота сломаны" : "Пролом в заборе"); }
}
function smash(b) {
  const o = world.objects.find((v) => v.built === b);
  s.built.splice(s.built.indexOf(b), 1);
  if (!o) return;
  world.remove(o);
  o.g.removeFromParent();
  dispose(o.g);
  play("break");
  burst(b.x, 0.8, b.z, [0xb98a5c, 0x8f6843], 18, 1.4, 0.16);
}

// What the campaign asks for, translated into a place on the map or a button.
const HOME = ["truck", "house", "chest", "fire", "furnace", "fort", "field"], CRATES = ["crate:1", "crate:2", "crate:3", "crate:9", "crate:10", "crate:11"], SOURCE = { log: ["stick", "tree"], birchlog: ["birch:1", "birch:9"], oaklog: ["oak:9", "oak:11", "oak:4"], maplelog: ["maple:11", "maple:5"], stone: ["pebble", "rock"], iron: ["ore:2", "ore:10", "ore:1"], copper: ["copper:2"], coal: ["coal:2", "coal:10"], potato: ["tuber:4"], cabbage: ["kale:4"], corn: ["maize:4"], gourd: ["patch:4"], powder: ["crate:2", "crate:3"], fiber: ["grass"], hide: ["deer:1", "deer:9"], meat: ["deer:1", "deer:9"], nails: CRATES, tape: CRATES, bolts: CRATES, chip: ["cache:3"], lead: ["lead:10"], titan: ["titan:10"], sulfur: ["sulfur:10"], plastic: ["crate:3", "crate:2", "crate:10"], berry: ["bush"], motor: ["find:4", "crate:10"], battery: ["crate:3", "find:5", "find:6"], kevlar: ["find:5"] };
// The rare parts of the bicycle are on the old bicycles he can walk to. In a box there is one only now and then.
SOURCE.wheel = SOURCE.chain = SOURCE.bikebar = SOURCE.bikeseat = ["wreck:1", "wreck:2"];
SOURCE.bikeframe = ["wreck:1"];
// The small parts of motorcycle and car lie in boxes: in the places that are named where he reads about them.
for (const k of SMALL) { const at = ZONES.flatMap((z, i) => (i && FROM[k]?.includes(z.name) ? ["crate:" + i] : [])); SOURCE[k] ??= at.length ? at : CRATES; }
// Can he get it right where he is?
const isHere = (v) => { const [t, z] = v.split(":"), tool = NODES[t]?.tool; return (z === undefined || +z === s.zone) && (!tool || !!findTool(s, tool)) && (world.objects.some((o) => o.t === t && !o.empty && !o.seen) || foes.some((f) => f.kind === t)); };
// Where a raw thing comes from: here before anywhere else, and a big source before the twigs as soon as he has the tool.
// From elsewhere: where he can go now, else where he can go on foot one day soon.
const placeOf = (v) => +v.split(":")[1] || 0, inReach = (v) => !grounded(s, placeOf(v));
// What grows only where nothing of his gets him yet he sows himself, as soon as he has a bed for it: the corn for the hens.
const sourceOf = (k) => { const all = SOURCE[k] || []; return all.filter(isHere).at(-1) || all.find((v) => inReach(v) && !firstLock(s, placeOf(v))) || all.find(inReach) || (CROPS[k] && built(s, "field") ? "field" : all[0]) || ""; };
// What had not grown again yet when he came to a place. Until it has, everything else that is missing comes first.
const bare = {}, dry = (v) => !isWild(placeOf(v)) && s.time - bare[v] < REGROW;
function survey() {
  for (const v of new Set(Object.values(SOURCE).flat())) {
    const [t, z] = v.split(":");
    // As long as nobody can melt it, there is no titanium to be seen: that does not mean that all of it is gone.
    if (NODES[t] && +z === s.zone && (t !== "titan" || s.folk.smelter)) bare[v] = world.objects.some((o) => o.t === t) ? -1e9 : s.time;
  }
}
// The way to something he wants to make, so many times. First everything raw that is missing for all of it, what this
// place has before what lies elsewhere, so that one trip is enough. Then from station to station. What lies on his
// shelves counts wherever he is.
function want(k, build, times = 1) {
  const own = build && aimOf(s, (build === "up" ? "up:" : "build:") + k);
  if (own) return wantPart(own.id);
  const up = build === "up", r = up ? { ...nextLevel(built(s, k)), at: k } : (build ? BUILDS : RECIPES)[k], spot = up ? k : madeAt(k);
  // First somebody has to know how it is built.
  if (!up && !build && !drawn(s, k)) return toPrint(k);
  if (!up && !staffed(s, r)) return want(r.at, built(s, r.at) ? "up" : true);
  // What he has begun with his own hands he goes on with.
  if (!up && !build && labor.waits(s, spot) && labor.mineOf(s, spot).k === k) return s.zone ? { zone: 0 } : { at: standing(spot), k, n: times };
  // What is on its way already, by order or over his fire, nobody has to fetch once more.
  const made = works.due(s), home = { ...s, zone: 0 }, cost = fold(build === true && rig.has(k) ? rig.rest(s, k) : r.cost, times), need = Object.keys(lacking(s, cost, Object.fromEntries(Object.entries(made).map(([q, v]) => [q, count(home, q) + v.n])))), from = need.map(sourceOf);
  // What this place has comes first, then what has grown again by now.
  if (need.length) { const i = [isHere, (v) => !dry(v), () => true].map((fits) => from.findIndex(fits)).find((v) => v >= 0); return { src: from[i], k: need[i] }; }
  const short = missing(home, cost), part = short.find(([q, n]) => !(made[q]?.n >= n));
  if (part) return want(part[0], false, Math.ceil(part[1] / (RECIPES[part[0]].n || 1)));
  if (short.length) return coming(short[0][0], made[short[0][0]]);
  // By hand he makes it on the spot, if he has all of it with him.
  if (s.zone && (build || r.at || missing(s, cost).length)) return { zone: 0 };
  return spot === "items" || spot === "build" ? { button: spot === "build" ? "build" : "craft", k } : { at: standing(spot), k: up ? "up" : k, n: times };
}
// A part of the house: first what has to stand before it or who has to live here, then what it takes, then the window.
function wantPart(id) {
  if (s.site?.id === id) return raising();
  const l = nextOf(s, id), who = l.who && !lives(s, l.who) && l.who;
  if (l.at && !built(s, l.at)) return want(l.at, true);
  if (who) { const p = spotOf(s, who), q = p && sounded(s, p); return { ...(s.folk[who] ? { at: resident(who) } : q ? spot(...q.goal.split(":")) : {}), tip: "Для этого нужен " + FOLK[who].job }; }
  if (l.town && !s.town) return { tip: "Для этого нужно пять жителей" };
  // What is on its way already, by order or over his fire, nobody has to fetch once more.
  const made = works.due(s), home = { ...s, zone: 0 }, need = Object.keys(lacking(s, l.cost, Object.fromEntries(Object.entries(made).map(([q, v]) => [q, count(home, q) + v.n])))), from = need.map(sourceOf);
  if (need.length) { const i = [isHere, (v) => !dry(v), () => true].map((fits) => from.findIndex(fits)).find((v) => v >= 0); return { src: from[i], k: need[i] }; }
  const short = missing(home, l.cost), part = short.find(([q, n]) => !(made[q]?.n >= n));
  if (part) return want(part[0], false, Math.ceil(part[1] / (RECIPES[part[0]]?.n || 1)));
  if (short.length) return coming(short[0][0], made[short[0][0]]);
  // He has all of it. But one thing after the other: what is being built now has to stand first.
  return s.site ? raising() : s.zone ? { zone: 0 } : { button: "build", k: id };
}
// Somebody makes it already, or it lies over his own fire, and that burns only while he is at home. What he has begun himself he goes on
// with: there the mark leads.
const coming = (k, { who, t, sec, own }) => own ? (s.zone ? { zone: 0 } : { at: standing(t), k }) : ({ ...(who || !s.zone ? {} : { zone: 0 }), tip: (who ? FOLK[who].name + " делает: " : t === "stove" ? "На плите: " : "В печи: ") + ITEMS[k].name.toLowerCase() + ", ещё " + (who ? works.span(sec) : labor.secs(labor.rest(labor.mineOf(s, t), s))) });
// One part of the house is begun: there he goes on with it.
const raising = () => ({ ...(s.zone ? { zone: 0 } : site.mayHelp(s) ? { at: scaffold.work } : {}), tip: site.waits(s) });
// So many as the task still asks for are being made, without him.
const making = (task) => { if (s.site && aimOf(s, task.goal)?.id === s.site.id) return raising(); const [a, k] = (task.key || "").split(":"), q = a === "craft" ? works.due(s)[k] : null; return q && !q.own && q.n >= task.n - progress(s, task) ? coming(k, q) : null; };
// The station where something is made, or the big building that has taken its place.
const standing = (t) => { const kind = built(s, t)?.t || t; return world.objects.find((o) => o.t === kind); };
// Which of the two task lists the marker follows.
const sideways = () => !!errand(s) && (s.track !== "main" || !!s.follow || !current(s));
// A place that is still closed: the mark leads to the road that has to be cleared first.
function goal() {
  const locked = (v) => (v.zone ? firstLock(s, v.zone) : v.clear || null);
  // He has brought something that fits: for a while the mark leads to the stand, whatever he is after.
  if (stood && (s.zone || mate || clock - stoodAt > RECALL || !rig.fitsNow(s)[stood] || !toStand(stood).at)) stood = "";
  if (stood) return toStand(stood);
  let g = target();
  // Too far for somebody on foot: the bicycle comes first.
  const far = !mate && grounded(s, g.zone);
  if (far) g = toBike(far);
  let lock = locked(g);
  // With somebody to bring home there is no way to any other place.
  if (mate && s.zone) return mate.down ? { at: mate, tip: form(mate.k, "Поднимите его", "Поднимите её") } : !s.follow.go ? (hunted(7) ? { tip: "Сначала отбейтесь" } : bubble.busy ? {} : { at: mate }) : { at: ally.brink(), tip: ally.tip };
  // Nobody frees a road with empty hands. In the saddle both of them are on the handlebar, and he needs nothing in them.
  const arm = lock && !g.tip && !["bike", "moto"].includes(mountOf(s, lock.to)) && unarmed();
  if (arm) lock = locked((g = arm));
  return lock ? { zone: s.zone === lock.to ? lock.from : lock.to, clear: lock, ...(g.tip ? { tip: g.tip } : {}) } : g;
}
// It stands at home, or he still has to build it: then first to its rare parts, then to everything else, and to the bench.
function toBike(why) {
  // The car has broken down on the way: first he goes home, the mechanic brings it.
  if (why === "tow") return { zone: 0, tip: WHY.tow };
  // Where only the motorcycle or the car gets: it waits at home, or it has no petrol, or it has to be mended.
  if (why === "stable") return { zone: 0, tip: "Мотоцикл ждёт дома" };
  if (["boxed", "thirst", "broken", "car"].includes(why)) return { ...(s.zone ? { zone: 0 } : why === "broken" ? { at: cars.grom && { ...beside2(cars.grom, 0, cars.grom.m.hd), high: 1.5 } } : {}), tip: WHY[why] };
  if (why === "tank" || why === "beast") return { ...(s.zone ? { zone: 0 } : {}), tip: why === "tank" ? "Мотоциклу нужен бензин: депо, багажники, гаражи" : WHY.beast };
  if (why === "home" || why === "dry") return { ...(s.zone ? { zone: 0 } : {}), tip: WHY[why] };
  return toRig("bike");
}
// To the stand as soon as he has something for it, else to what is still missing: first what has to be found, then everything else.
// What he has found goes on piece by piece. For nuts, tape and iron he does not walk to and fro, they wait until all of them are there.
function toRig(k) {
  if (rig.noded(k)) return toNodes(k);
  const { at, rare } = rig.RIG[k], home = { ...s, zone: 0 }, can = rig.ready(home, k).filter((p) => rare.includes(p) || rig.have(s, k, p) >= rig.rest(s, k)[p]), miss = rig.missing(s, k).map(([p]) => p);
  if (!rig.stands(home, k)) { const w = want(at, true); return w.src === undefined ? w : spot(...w.src.split(":")); }
  // Out there only a rare thing in his backpack sends him home.
  if (s.zone ? can.some((p) => rare.includes(p) && s.bag.some((o) => o?.k === p)) : can.length) return s.zone ? { zone: 0, tip: "Есть деталь, несите её домой" } : { at: world.objects.find((o) => o.t === "rig" && o.k === k), tip: rig.label(s, k) + (rig.done(s, k) ? ": " + rig.progress(s, k) : "") };
  const p = miss.find((q) => rare.includes(q));
  const lead = (w) => { const to = w.src === undefined ? w : spot(...w.src.split(":")); return { ...to, tip: to.tip || (to.at?.t === "wreck" ? (to.at.fill.frame ? "Рама рядом, в траве" : "Рядом старый велосипед, обыщите его") : ITEMS[w.k] ? rig.whence(k, w.k) : "") }; };
  const small = rig.missing(s, k).filter(([q]) => !rare.includes(q)), way = ([q, n]) => (RECIPES[q] ? want(q, false, Math.ceil(n / (RECIPES[q].n || 1))) : { src: sourceOf(q), k: q });
  // At home first whatever can be made of what lies there: iron in the furnace, boards, the pedals, the carrier. Or he would go out
  // for the rare parts again and again and have nothing to put them together with.
  if (!s.zone) for (const v of small) if (RECIPES[v[0]]) { const w = way(v); if (w.at || w.button) return lead(w); }
  if (!p) return lead(want(k, true));
  // Iron comes from the quarry, and old bicycles lie there as well: as long as he lacks the iron one way is good for both.
  const dig = !s.zone && !firstLock(s, 2) && SOURCE[p]?.includes("wreck:2") && small.some((v) => way(v).src?.endsWith(":2"));
  // What he has found already and had no room for comes before everything he still has to look for.
  const late = owed(s).find((w) => !s.zone || w.zone === s.zone), lies = s.zone && world.objects.find((o) => o.fill === late);
  if (late && (lies || !s.zone)) return { ...(lies ? { at: lies } : { zone: late.zone }), tip: awaits(late.got, late.zone, !!lies) };
  const first = lead({ src: dig ? "wreck:2" : sourceOf(p), k: p });
  // Out there, when nothing rare is left: what else this place has for it.
  if (s.zone && !first.at) for (const v of small) { const w = way(v), to = w.src === undefined ? null : lead(w); if (to?.at) return to; }
  return first;
}
// Motorcycle and car: to the stand as soon as anything fits. Out there he goes on looking, a handful of small parts sends nobody home. Else
// to where the next thing of the node he is after is found, or made.
function toNodes(k) {
  const home = { ...s, zone: 0 }, { at } = rig.RIG[k];
  if (k === "moto" && !rig.stands(home, k)) { const w = want(at, true); return w.src === undefined ? w : spot(...w.src.split(":")); }
  if (!s.zone && rig.fitsNow(s)[k]) return toStand(k);
  return toBits(k);
}
const toStand = (k) => { const n = rig.fitsNow(s)[k], c = k === "grom" && cars.grom; return { at: k === "grom" ? c && { ...beside2(c, 0, c.m.hd), high: 1.5 } : world.objects.find((o) => o.t === "rig" && o.k === k), tip: n ? rig.comes(k, n) : rig.RIG[k].make }; };
function toBits(k) {
  const id = rig.aim(s, k), miss = id ? rig.lacks(s, k, id) : [], small = miss.filter(([p]) => !RECIPES[p]), way = ([p, n]) => { const w = RECIPES[p] ? want(p, false, Math.ceil(n / (RECIPES[p].n || 1))) : { src: sourceOf(p) }; return w.src === undefined ? w : { ...spot(...w.src.split(":")), tip: rig.whence(k, p) }; };
  if (!miss.length) return s.zone ? { zone: 0 } : toStand(k);
  // At home first whatever can be made of what lies there.
  if (!s.zone) for (const v of miss) if (RECIPES[v[0]]) { const w = way(v); if (w.at || w.button) return w; }
  return way(small[0] || miss[0]);
}
// With nothing to shoot: first the home made gun, or what is still missing for it. Nothing as long as he has a gun.
function unarmed() {
  if (gunOf(s) || spareGun(s) >= 0) return null;
  // Perhaps a real one lies on his shelves.
  const kept = !!s.count["open:chest"] && bestGun(s, s.chest) >= 0;
  if (kept && !s.zone) return { at: shelves(), tip: "Возьмите со склада оружие" };
  // One that has jammed is mended sooner than another one is made, if everything for it lies at home.
  const lame = !kept && built(s, "gunbench") && gunsOf(s).map(lying).some((o) => jammed(o) && canCare({ ...s, zone: 0 }, o));
  if (lame) return s.zone ? { zone: 0, tip: "Заклинило. Почините оружие дома" } : { at: standing("gunbench"), tip: "Почините оружие на верстаке" };
  const w = want("zipgun");
  if (w.button) return { ...w, tip: "Сначала соберите самопал" };
  if (kept) return { zone: 0, tip: "Стрелять нечем. Оружие лежит дома на складе" };
  // Everything for it lies at home already.
  if (w.src === undefined) return { ...w, tip: "Стрелять нечем. Детали для самопала лежат дома" };
  return { ...spot(...w.src.split(":")), tip: "Стрелять нечем. Для самопала нужно: " + ITEMS[w.k].name.toLowerCase() };
}
// All shelves are the same storehouse: the nearest one will do.
const shelves = () => world.objects.filter((o) => o.store === "chest").reduce((a, o) => (!a || dist(o) < dist(a) ? o : a), null);
function target() {
  const open = current(s)?.tasks.filter((t) => progress(s, t) < t.n) || [], task = sideways() ? errand(s) : open.find((t) => !making(t)) || open[0];
  if (!task) return {};
  const soon = making(task);
  if (soon) return soon;
  let [g, z] = task.goal.split(":");
  if (g === "bag") return { button: "pack" };
  // The first order: to the station of whoever could make this, or to the next big building.
  if (g === "hall") return s.zone ? { zone: 0 } : { at: z ? standing(works.standOf(s, z)) : world.objects.filter((o) => works.isHall(o.t)).sort((a, b) => dist(a) - dist(b))[0], ...(z ? { k: z, n: 10 } : {}), tip: "Выберите, сколько сделать, и нажмите «Заказать»" };
  if (g === "skill") return { button: "skills" };
  // The first human being: he has been heard, he wants to know where he may sleep, he has nothing to do yet. Whoever was lost on the
  // way home, or was not wanted, waits where he was found.
  if (task.key === "with:home" && !s.follow) g = "voice";
  // Who is free already and only waits for a yes comes first, and of two voices the one he hears right here.
  if (g === "voice") { const late = (p) => (led(s, s.cast[p]) ? 0 : 2) + (SPOT[p].zone === s.zone ? 0 : 1), p = Object.keys(SPOT).filter((v) => sounded(s, v)).sort((a, b) => late(a) - late(b))[0]; [g, z] = (p ? sounded(s, p).goal : "zone:3").split(":"); if (g === "zone") return { zone: +z }; }
  if (g === "guest") { const k = Object.keys(s.folk).find((v) => guest(s, v)); return s.zone ? { zone: 0 } : { at: k && !bubble.speaker ? resident(k) : null }; }
  if (g === "order") { const k = Object.keys(s.folk).find((v) => !guest(s, v) && built(s, FOLK[v].at)), o = k && world.objects.find((v) => v.t === FOLK[k].at); return s.zone ? { zone: 0 } : { at: o, ...(k ? { k: works.WANT[k], n: 10 } : {}), tip: k ? "Закажите работу: " + nameOf(s, k) + " сделает её, пока вас нет" : "" }; }
  if (g === "bike" && !z) return s.zone ? { zone: 0 } : { at: world.objects.find((o) => o.t === "bike") };
  if (g === "mechanic") { const p = spotOf(s, "mechanic"), q = p && sounded(s, p); return q ? spot(...q.goal.split(":"), task) : { zone: SPOT[p]?.zone ?? 4 }; }
  // A blueprint: to the first place that may have it and that he can get to.
  if (g === "print") return toPrint(z);
  if (["build:bike", "build:moto"].includes(task.goal)) return toRig(z);
  // His fence gets stronger, or another part of his house grows.
  if (g === "fort" || g === "room") { const id = z || "fence", w = nextOf(s, id) ? wantPart(id) : {}; if (w.src === undefined) return w; [g, z] = w.src.split(":"); }
  if (g === "craft" || g === "build" || g === "up") {
    const w = want(z, g === "up" ? "up" : g === "build", task.key === "craft:" + z ? Math.ceil((task.n - progress(s, task)) / (RECIPES[z].n || 1)) : 1);
    if (w.src === undefined) return w;
    if (w.k === "engine") return motor();
    [g, z] = w.src.split(":");
  }
  if (g === "fire") {
    const at = stoke();
    if (at) return at;
  }
  if (g === "road") return { clear: ROADS[z] };
  if (g === "part") return toBits(z);
  // The car itself: he pushes it to its room, or he puts on what he has.
  if (g === "grom") {
    if (s.zone) return { zone: 0 };
    const c = cars.grom, room = world.objects.find((o) => o.t === "carbay");
    return cars.grip ? { at: room, tip: "Толкайте к воротам" } : { at: c && { ...beside2(c, 0, z === "mount" ? c.m.hd : -c.m.hd), high: 1.5 }, tip: z === "mount" ? "Детали уже дома" : "Толкайте «Гром» к воротам бокса" };
  }
  if (g === "bunker" || g === "city" || g === "air") return circuit.goal(z, g);
  if (g === "post") return happening.goal(+z);
  // Somebody at home waits for a word. While he can be read, no mark lies over him.
  if (g === "folk") return s.zone ? { zone: 0 } : { at: bubble.speaker ? null : resident(z) };
  if (g === "own" && BUILDS.bike.cost[z]) return toRig("bike");
  if (g === "own") return { tip: "Попадаются редко: в ящиках и в траве", ...spot(...sourceOf(z).split(":"), task) };
  return spot(g, z, task);
}
// The motor sits in the saw he was given and comes free when that one breaks. Who has neither gets it from the carpenter.
const motor = () => (owns("chainsaw") ? { ...spot("tree"), tip: "Мотор стоит в старой пиле: допилите её" } : { ...(s.zone ? { zone: 0 } : { at: world.objects.find((o) => o.folk === "carpenter") }), tip: "Мотор даст " + nameOf(s, "carpenter") });
const toPrint = (k) => { const { from } = PLANS[k]; return { zone: from.find((i) => i !== s.zone && !grounded(s, i) && !lockOf(s, i)) ?? from[0], tip: seek(k) + ". Ящики, сейфы, запертые комнаты" }; };
// What opens the place where somebody waits: any of his tools will do, so only when he has none the first one is asked for.
const opens = (g) => { const l = SPOT[g]?.tool || []; return !l.length || led(s, s.cast[g]) || l.some((k) => has(k) && (k !== "cutter" || has("disc"))) ? [] : [l[0]]; };
// Where something of this kind is: the nearest one here, or the place where it can be found.
function spot(g, z, task = {}) {
  if (g === "deer") z = s.zone === 9 ? 9 : 1;
  if (g === "zone") return { zone: +z };
  // What he needs for it: without the pick he would stand before the vein for nothing.
  let tools = [], tip;
  for (let i = 0; i < 4; i++) {
    tools = g === "door" ? (task.id === "saw" ? ["cutter", "disc"] : ["crowbar"]) : NODES[g]?.tool ? [NODES[g].tool] : opens(g);
    const lack = tools.find((k) => !has(k)), name = lack && ITEMS[lack].name;
    if (!lack) break;
    if (count({ ...s, zone: 0 }, lack)) return { tools, tip: name + (s.zone ? ": лежит на складе" : ": возьмите со склада"), ...(s.zone ? { zone: 0 } : { at: shelves() }) };
    const w = want(lack);
    tip = "Сначала сделайте: " + name.toLowerCase();
    if (w.src === undefined) return { tip, ...w };
    [g, z] = w.src.split(":");
  }
  const to = goalFor(g, z, task);
  if (dry(g + ":" + z)) tip = "Там ещё не отросло, загляните немного позже";
  return { ...(to.zone !== undefined ? { tools } : {}), ...(tip ? { tip } : {}), ...to };
}
// The nearest one of what he is after, or the place where it is.
function goalFor(g, z, task) {
  if (HOME.includes(g) || (g === "foe" && task.key === "kill:home")) z = 0;
  if (z !== undefined && +z !== s.zone) return { zone: +z };
  if (g === "find") return {};
  const pickOf = (list) => list.reduce((b, o) => (!b || dist(o) < dist(b) ? o : b), null);
  if (g === "door") {
    // The nearest one he can walk up to. If all of them are behind other rooms, the nearest at all.
    const shut = locks.filter(({ door: d }) => !d.free && d.lock === (task.id === "saw" ? "saw" : "bar"));
    return { at: pickOf(shut.filter(({ door: d }) => !d.a || !d.b || d.a.open || d.b.open)) || pickOf(shut) };
  }
  if (g === "house") return { at: { x: DOOR[0], z: DOOR[1] } };
  if (["foe", "deer", "boss"].includes(g)) {
    const at = pickOf(foes.filter((f) => (g === "foe" ? !f.spec.animal : f.kind === g)));
    // Nobody is left here: they come back with his next trip.
    return at || !s.zone ? { at } : { zone: 0, empty: true };
  }
  // A box he has looked into has nothing more for him.
  const full = (o) => !o.empty && !(o.t === "crate" && o.seen), at = pickOf(world.objects.filter((o) => o.t === g && full(o)));
  // The boot of the car is what he is after.
  if (at?.car) return { at: { ...beside2(at.car, 0, -at.car.m.hd), high: 1.5 } };
  const own = g === "shop" && patrol.on, mark = at && (own ? patrol.mark() : at.node && den.site?.door ? ahead(knocks.mark()) : den.mark(at)), tip = own && patrol.tip;
  // Nothing more to be done there on this trip.
  if (own && !mark) return { zone: 0, tip };
  // In the middle of a fight that is about something else than a place there is no mark.
  if (at) return mark === false ? {} : { at: mark || at.sill || (at.t === "garage" && at.desk) || at, ...(tip ? { tip } : {}) };
  if (s.zone && world.place && !isWild(s.zone)) return { zone: 0 };
  // Everything of this kind is gone here: a smaller source will do, and if there is none, another place.
  const base = (v) => v.split(":")[0], kin = Object.values(SOURCE).find((l) => l.some((v) => base(v) === g));
  if (!kin) return { at };
  const other = pickOf(world.objects.filter((o) => kin.some((v) => base(v) === o.t) && full(o) && (!o.node?.tool || findTool(s, o.node.tool))));
  return other ? { at: other } : { zone: s.zone ? 0 : 1, tip: ["crate", "cache"].includes(g) ? (isWild(s.zone) ? "Ящики здесь пусты. В другом месте найдутся новые" : "Ящики здесь пусты. К новой вылазке они снова полны") : isWild(s.zone) ? "Здесь всё собрано. В следующий раз будет другое место" : "Здесь всё собрано, новое отрастает не сразу" };
}
const goalZone = () => goal().zone;
// A point on another storey: first to the stairs.
const ahead = (p) => (p && world.place ? world.lead(s, p) : p);
// What is still missing for the meat over the campfire: meat, wood, or only the way to it.
function stoke() {
  const home = { ...s, zone: 0 }, closest = (list) => list.reduce((a, o) => (!a || dist(o) < dist(a) ? o : a), null);
  if (!count(home, "meat")) {
    // Whoever has just shot a deer often forgets to look what it carries.
    const prey = closest(corpses.filter((c) => !c.empty && c.store.list.some((v) => v?.k === "meat")));
    if (prey) return { at: prey, tip: "Заберите мясо" };
    return s.zone === 1 || s.zone === 9 ? { at: closest(foes.filter((f) => f.kind === "deer")) || closest(foes.filter((f) => f.kind === "wolf")), tip: "Нужно сырое мясо" } : { zone: 1, tip: "Сырое мясо дают олени и волки" };
  }
  if (!pit.most(home)) {
    const wood = closest(world.objects.filter((o) => o.t === "stick" || (isTree(o.t) && findTool(s, "axe"))));
    if (wood) return { at: wood, tip: "Для костра нужно бревно" };
  }
  // Out there as well, if he has come upon a camp and has on him what it takes.
  const at = world.objects.find((o) => o.t === "fire");
  return at && (!s.zone || (happening.mark() && pit.most(s))) ? { at, tip: "Пожарьте мясо на костре" } : null;
}

// HUD.
let hudAt = 0, questHtml = "", aim = {};
const set = (el, html) => { if (el.dataset.v === html) return false; el.dataset.v = html; el.innerHTML = html; return true; };
// What stands on the left side of the screen, and on the right one the map with his clothes beside it.
let panes = [], wall = null;
// On a low screen the tasks must not lie over the stick: first the task goes that he is not after now, then the tip.
function trim() {
  const q = $("quest"), { top, height } = $("stick").getBoundingClientRect();
  q.classList.remove("brief", "briefer", "briefest");
  // So much room the names of what he has pinned have above the stick. More of them can be pushed up with a finger.
  if (height) q.style.setProperty("--fit", Math.max(70, top - q.getBoundingClientRect().top - 42) + "px");
  if (height) for (const c of ["brief", "briefer", "briefest"]) if (q.getBoundingClientRect().bottom > top - 4) q.classList.add(c);
  panes = ["me", "quest", "stick"].map((id) => $(id).getBoundingClientRect()).filter((b) => b.height);
  wall = $("kit").getBoundingClientRect();
}
window.addEventListener("resize", () => setTimeout(trim, 60));
// The shelves he stands at: how full the storehouse is, and what to do when nothing goes in any more.
function shelfLine() {
  const all = room(s), n = taken(s), free = all - n;
  return "Склад" + (!s.count["open:chest"] ? "" : free < 1 ? " полон: " + wider(s).toLowerCase() : free <= Math.max(2, all / 10) ? ": осталось " + num(free, "место", "места", "мест") : ": занято " + n + " из " + all);
}
// A gun that has jammed: the whole ring red and broken, and the sign that it waits for his hands.
const RING = 2 * Math.PI * 46, wearRing = (o) => jammed(o) ? '<svg class="wear bad" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle class="v" cx="50" cy="50" r="46" stroke-dasharray="15 9.08"/></svg><i class="jam">' + glyph("craft") + "</i>" : '<svg class="wear ' + (o ? toneOf(leftOf(o)) : "") + '" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle class="v" cx="50" cy="50" r="46" stroke-dasharray="' + (RING * leftOf(o)).toFixed(0) + ' 999"/></svg>';
// What he wears and what he has with him, under the map: how much of it is left, by colour. A tap on it opens the backpack.
const wear = createWear({ s, el: $("kit"), open: () => panel.open("bag") });
function hud() {
  const m = maxHp(s), l = level(s), on = buttons(s), w = s.gear[on.hit], near = nearest();
  $("name").textContent = s.look?.name || "";
  $("hp").textContent = Math.max(0, Math.ceil(s.hp));
  $("hpbar").style.width = (100 * Math.max(0, s.hp)) / m + "%";
  $("me").classList.toggle("low", s.hp < m * 0.3);
  set($("needs"), '<span class="' + (s.food < 20 ? "bad" : "") + '">' + glyph("food") + Math.ceil(s.food) + '</span><span class="' + (s.water < 20 ? "bad" : "") + '">' + glyph("drop") + Math.ceil(s.water) + "</span>" + (buffed(s) ? '<span class="meal">' + glyph(BUFFS[s.buff.k].icon) + lasts(s) + "</span>" : ""));
  $("xp").firstChild.textContent = "Ур. " + l.l;
  $("xp").querySelector("i i").style.width = (100 * l.xp) / l.need + "%";
  // In a fight with one of the great ones it is his health that counts, however many others run about between them.
  const f = foes.find((o) => great(o) && o.alert && !hidden(o) && dist(o) < 22) || quarry() || (kinds.posts.some && kinds.posts.eye) || closestFoe(6.5) || foes.find((o) => great(o) && o.alert), box2 = $("foe"), show = f && (f.alert || dist(f) < 4);
  box2.hidden = !show;
  if (show) {
    box2.children[0].textContent = f.spec.name;
    box2.children[1].textContent = Math.max(0, Math.ceil(f.hp));
    box2.querySelector("i i").style.width = (100 * Math.max(0, f.hp)) / f.spec.hp + "%";
  }
  wear.draw();
  set($("hit"), wearRing(w) + (w ? panel.art(w.k) : glyph("fist")) + power.tally(w));
  power.hud($("hit"), $("saw"), set, panel.art, glyph("fist"));
  town.hud();
  // One thing at hand, one button. The heart is there only when there is something to heal him with.
  for (const id of ["off", "more"]) {
    const o = s.gear[on[id]], b = $(id);
    b.hidden = !o;
    if (id === "off") b.classList.toggle("small", !!o && (!wields(o.k) || !!powered(o.k)));
    if (o) { set(b, (ITEMS[o.k].wear ? wearRing(o) : "") + panel.art(looks(o)) + (o.n > 1 ? "<b>" + o.n + "</b>" : "")); b.setAttribute("aria-label", ITEMS[o.k].name); }
  }
  const balm = balmAt(s), q = s.gear[on.quick] || (balm && balm[0][balm[1]]), helps = !isCure(q) && cure();
  $("quick").hidden = !q;
  if (q) { set($("quick"), (ITEMS[q.k].wear ? wearRing(q) : "") + panel.art(looks(q)) + (ITEMS[q.k].wear ? "" : "<b>" + q.n + "</b>")); $("quick").setAttribute("aria-label", isCure(q) ? "Лечиться" : ITEMS[q.k].name); }
  // He is hurt, and what would help him lies in his backpack, or at home on the shelves: a heart beats there, and it opens with that chosen.
  ails = !!helps && s.hp < m * 0.6;
  $("dock").querySelector('[data-k="pack"]').classList.toggle("heals", ails);
  if (ails && !s.count["once:heals"] && !paused && !bubble.busy) { s.count["once:heals"] = 1; speak("Надо перевязаться. " + ITEMS[helps[0][helps[1]].k].name + (helps[0] === s.bag ? " в рюкзаке." : " на складе.")); }
  // Whoever has just given it to him has the first word.
  if (!s.count["once:two"] && !paused && !bubble.busy && !later.length && [wields, isGun].some((fine) => inHands(s).filter((o) => fine(o.k)).length > 1)) { s.count["once:two"] = 1; speak("Две руки лучше одной."); }
  const g = s.gear[on.fire];
  if (g || clock - ruin?.at > 1.5) ruin = null;
  $("fire").hidden = !g && !ruin;
  $("fire").classList.toggle("spent", !g || jammed(g));
  if (!g && ruin) set($("fire"), panel.art(ruin.k) + "<b>0</b>");
  if (g) {
    set($("fire"), wearRing(g) + panel.art(looks(g)));
    $("fire").classList.toggle("few", low(g));
  }
  const shut = near?.door?.lock || near?.lock, bar = near?.deed ? circuit.no(near) : shut && !knocks.owns(near) && refusal(shut), usable = near && !(near.empty), needs = (near?.node?.tool && !findTool(s, near.node.tool)) || !!bar || !!near?.node?.siege || (near?.door && knocks.owns(near) && !knocks.able(near)) || (near?.t === "patrol" && !patrol.able) || (!!near?.sill && !!near.node && !!den.site?.lure && patrol.early);
  set($("use"), glyph(cars.grip ? "push" : near?.t === "seat" ? "seat" : near?.t === "car" || near?.t === "saddle" ? near.sign : shut && !bar && circuit.owns(shut) ? (shut === "vault" ? "gears" : "hand") : shut ? "lock" : near?.deed ? (near.k === "lever" || near.k === "hoist" || near.k === "top" ? "gears" : "hand") : near?.t === "find" ? (near.seen ? "hand" : "search") : near && ["fire", "furnace", "stove", "pot"].includes(near.t) ? "fire" : near?.t === "field" ? "sprout" : near?.t === "coop" ? "egg" : near && near.t === "gunbench" ? "gun" : near && (isFort(near.built) || near.hole || near.ruin) ? "wall" : near && near.store === "chest" ? near.sign || "shelf" : near?.t === "smeltery" ? "fire" : near?.t === "smithy" ? "craft" : near?.t === "sawmill" ? "logs" : near && ["bench", "saw", "patrol", "garage", "carbay", "truck", "crate", "cache", "gift"].includes(near.t) ? "gears" : near?.t === "well" ? "drop" : "hand"));
  $("use").classList.toggle("dim", !usable && !cars.grip);
  $("use").classList.toggle("on", (!!usable && !needs) || !!cars.grip);
  chores();
  if (paused) return;
  parts.glimpse();
  aim = goal();
  // The mark for another place stands on the nearest border.
  // On another floor the way out begins at the stairs, or at the lift.
  if (aim.zone !== undefined && !aim.at && s.l) aim.at = upwards();
  if (aim.zone !== undefined && !aim.at) {
    const wide = Math.abs(s.x) > Math.abs(s.z), far = world.edge + 0.9;
    aim.at = wide ? { x: Math.sign(s.x || 1) * far, z: s.z } : { x: s.x, z: Math.sign(s.z || 1) * far };
  }
  for (const [id, k] of [["journal", "journal"], ["craft", "craft"], ["pack", "pack"]]) $("dock").querySelector('[data-k="' + id + '"]').classList.toggle("glow", aim.button === k);
  const spare = points(s), star = $("dock").querySelector('[data-k="skills"]');
  star.classList.toggle("glow", Object.keys(SKILLS).some((k) => canLearn(s, k)));
  star.dataset.n = spare || "";
  $("build").hidden = !!s.zone;
  $("build").classList.toggle("glow", aim.button === "build");
  const opens = { bar: boards(near) ? "Оторвать доски ломом" : "Вскрыть ломом", saw: "Распилить решётку", safe: "Вскрыть сейф", ...circuit.says };
  const label = cars.line ? cars.line : job || !near ? "" : near.t === "seat" ? (near.up ? "Встать" : "Сесть") : near.deed ? circuit.label(near) : knocks.owns(near) ? knocks.label(near) : near.t === "saddle" || near.t === "rig" || near.stray ? near.label : near.t === "pouch" ? (near.fell ? "Забрать: " : "Осмотреть: ") + near.name.toLowerCase() : near.t === "car" ? near.label + (bar ? ": " + bar.replace(/^[^:]*: /, "") : shut ? ": " + opens[shut].toLowerCase() : "") : near.piece ? LIE[near.piece].take : near.t === "patrol" ? patrol.label : said(s, near) ? said(s, near) : near.hole ? "Стена сломана: собрать" : near.ruin ? titleOf(near) + ": собрать заново" : near.t === "door" ? bar || opens[shut] : near.t === "find" ? (shut ? near.name + ": " + (bar ? bar.replace(/^[^:]*: /, "") : opens[shut].toLowerCase()) : (near.seen ? "Взять вещи: " : "Обыскать: ") + near.name.toLowerCase()) : near.t === "corpse" ? (near.empty ? "" : "Обыскать: " + near.name) : near.node ? (needs ? near.node.name + (near.node.tool === "axe" ? ": нужен топор" : ": нужна кирка") : near.node.name) : near.store === "chest" ? (near.sign ? near.name : shelfLine()) : near.who ? WORDS[near.t].enter : near.store || near.box ? near.name : { print: "Забрать часть схемы", friend: "Поговорить: " + near.name, mate: "Поднять: " + near.name, fire: "Костёр" + (pit.most(s) ? ": пожарить мясо" : count(s, "meat") ? ": нужны дрова" : ""), well: "Напиться из колодца", sofa: "Отдохнуть на диване", board: "Доска с планами дома", pot: town.said(), ...(near.t === "field" || near.t === "coop" ? { [near.t]: plots.said(near) } : {}) }[near.t] || panel.station(near.t) || (isFort(near.built) ? BUILDS[near.t].name + ": " + Math.ceil(near.built.hp) + " из " + fortHp(near.built, s) : "") || { crate: "Старый ящик", cache: "Красный ящик" }[near.t] || "";
  $("tip").textContent = label || (job ? "" : said(s, near) || (near?.t === "mine" ? mineLine(s) : near?.t === "wreck" ? takeOf(near.fill) : ""));
  // The second thing his hand can do there, in small letters.
  if ((near?.t === "car" || near?.t === "saddle" || near?.t === "rig") && near.sub && !job && !cars.line) $("tip").dataset.sub = near.sub; else delete $("tip").dataset.sub;
  if (!job && (near?.sill || near?.leads) && asks(near)) $("tip").textContent = asks(near);
  if (!job && bubble.hand(near)) $("tip").textContent = bubble.hand(near);
  if (!job && near?.sill && needs) lament(near.t);
  $("tip").classList.toggle("shut", !!bar && !job);
  const step = current(s), chapter = step ? CHAPTERS[step.chapter] : null;
  let html = step ? "<b>" + chapter.title + "</b>" + step.tasks.filter((t) => !(t.had && s.base[t.key])).map((t) => { const p = Math.max(0, progress(s, t)); return p >= t.n ? '<span class="ok">' + glyph("check") + t.text + "</span>" : "<span><i></i>" + t.text + (howFar(s, t) && "<em>" + howFar(s, t) + "</em>") + "</span>"; }).join("") : "<b>Свободная игра</b><span><i></i>Исследуйте район</span>";
  const e = errand(s), side = sideways();
  if (e) html = '<div class="' + (side ? "off" : "") + '">' + (step || !side ? html : "") + '</div><div class="' + (side ? "" : "off") + '"><b>' + e.title + "</b><span><i></i>" + e.text + (e.far || e.n ? "<em>" + (e.far || e.p + "/" + e.n) + "</em>" : "") + "</span></div>";
  $("quest").classList.toggle("two", !!e && !!step);
  if (clock - doneAt < 3) html += '<span class="ok">' + glyph("check") + "Задание выполнено</span>";
  // The task to clear this very road says it already.
  if (aim.clear && !(!side && step?.tasks.some((t) => t.goal === "road:" + aim.clear.id))) html += '<span class="hint">' + "Сначала очистить дорогу " + ZONES[aim.clear.to].to.toLowerCase() + ": " + cleared(s, aim.clear) + "%</span>";
  if (aim.empty) html += '<span class="hint">Здесь больше никого. Они вернутся к следующей вылазке</span>';
  if (aim.tip) html += '<span class="hint tip">' + aim.tip + "</span>";
  if (aim.zone !== undefined) html += '<span class="hint">' + (aim.zone ? (s.zone ? "К зелёной границе: " : "Откройте карту: ") : "Домой через зелёную границу: ") + ZONES[aim.zone].name + "</span>";
  // Under it what he has pinned. It is made: the pin comes off.
  const made = pins.done(s);
  if (made) { play("task"); float(s, "Готово: " + made, "good"); save(); }
  reads &&= !!s.pin;
  $("quest").classList.toggle("reads", reads);
  if (set($("quest"), html + pins.html(s, { glyph, art: (k) => panel.art(k), open: reads }))) trim();
  radar();
}
const SYMBOL = Object.fromEntries(Object.entries(MARKS).map(([k, v]) => [k, { color: v[1], path: new Path2D(v[2]) }])), KIND = { tree: "tree", birch: "birch", oak: "oak", maple: "maple", rock: "rock", ore: "ore", copper: "copper", coal: "coal", lead: "lead", sulfur: "sulfur", titan: "titan", cell: "friend", cab: "friend", friend: "friend", print: "print", crate: "crate", gift: "crate", cache: "crate", chest: "crate", box: "crate", smallbox: "crate", wardrobe: "crate", bike: "crate" };
KIND.bike = KIND.wreck = "bike";
KIND.moto = KIND.oldmoto = "moto";
KIND.truck = KIND.pickup = KIND.v8stand = KIND.wheelstand = "car";
function radar() {
  const c = $("radar").getContext("2d"), k = 9.6, L = s.l || 0, big = world.place;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 300, 300);
  c.save();
  c.beginPath();
  c.arc(150, 150, 143, 0, 7);
  c.fillStyle = L < 0 ? "#0c1012e0" : "#1c2a26b8";
  c.fill();
  c.clip();
  const spot = (o) => { const x = o.x - s.x, z = o.z - s.z; return [150 + (x * COS - z * SIN) * k, 150 + (x * SIN + z * COS) * k]; };
  const poly = (pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach((p, i) => c[i ? "lineTo" : "moveTo"](...spot({ x: p[0], z: p[1] }))); c.fill(); };
  const E = world.edge, F = 60;
  if (L >= 0) for (const p of [[[-F, -F], [F, -F], [F, -E], [-F, -E]], [[-F, E], [F, E], [F, F], [-F, F]], [[-F, -E], [-E, -E], [-E, E], [-F, E]], [[E, -E], [F, -E], [F, E], [E, E]]]) poly(p, "#35a53ca8");
  c.strokeStyle = "#cfe5dc30";
  c.lineWidth = 2;
  for (const r of [50, 97]) { c.beginPath(); c.arc(150, 150, r, 0, 7); c.stroke(); }
  c.beginPath();
  for (const a of [0.785, 2.356, 3.927, 5.498]) { c.moveTo(150 + Math.cos(a) * 50, 150 + Math.sin(a) * 50); c.lineTo(150 + Math.cos(a) * 143, 150 + Math.sin(a) * 143); }
  c.stroke();
  if (big) {
    // The big places bring a drawing of their own for every storey.
    const { canvas, half } = big.chart(L), [x, y] = spot({ x: 0, z: 0 });
    c.save();
    c.translate(x, y);
    c.rotate(YAW);
    c.drawImage(canvas, -half * k, -half * k, half * 2 * k, half * 2 * k);
    c.restore();
  } else for (const w of world.walls) { const [x, y] = spot(w); c.fillStyle = "#e9b98c"; c.fillRect(x - 3, y - 3, 6, 6); }
  const stamp = (x, y, k, size, color) => {
    if (Math.hypot(x - 150, y - 150) > 152) return;
    c.save();
    c.translate(x - size / 2, y - size / 2);
    c.scale(size / 24, size / 24);
    c.lineWidth = 4;
    c.strokeStyle = "#0c1512d0";
    c.stroke(SYMBOL[k].path);
    c.fillStyle = color || SYMBOL[k].color;
    c.fill(SYMBOL[k].path, "evenodd");
    c.restore();
  };
  // Only main resources get a symbol. Twigs, grass and berries stay off the map.
  if (big) {
    for (const f of big.stairs) if (f.a === L || f.b === L) { const [x, y] = spot({ x: (f.x0 + f.x1) / 2, z: (f.z0 + f.z1) / 2 }), R = big.roomAt((f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, L); if (!R || R.open) stamp(x, y, "stairs", 28); }
    for (const { door: d } of locks) if (!d.free && d.l === L && (!d.a || !d.b || d.a.open || d.b.open)) { const [x, y] = spot(d); stamp(x, y, "locked", 26, d.lock === "saw" ? "#ff7a5a" : circuit.hue[d.lock] || null); }
    for (const f of big.finds) if (f.l === L && !f.empty && (!f.R || f.R.open) && f.kind.prize) { const [x, y] = spot(f); stamp(x, y, "crate", 26); }
  }
  // Whoever waits for him stays on the rim while he is far away, and so does what he rides: the old car as well.
  const pinned = ([x, y]) => { const q = Math.min(1, 128 / Math.max(1, Math.hypot(x - 150, y - 150))); return [150 + (x - 150) * q, 150 + (y - 150) * q]; };
  if (!L) for (const o of world.objects) {
    // Whoever stands at his open door is seen. Who is still behind it nobody knows.
    const k = KIND[o.t === "rig" ? o.k : o.t] || (o.who && o.open && !o.hid ? "friend" : ""), [x, y] = (o.who && !o.empty) || (["truck", "bike", "moto"].includes(o.t) && (!s.zone || o.built)) ? pinned(spot(o)) : spot(o);
    if (k && !(o.empty && (o.who || o.t === "wreck" || o.piece))) stamp(x, y, k, isTree(k) ? 27 : k === "crate" ? 34 : 30, o.t === "cache" ? "#ff6a4a" : o.t === "pickup" ? "#b9c4c8" : null);
    else if (o.t === "container") { c.fillStyle = "#8296a0a0"; c.fillRect(x - 11, y - 11, 22, 22); }
  }
  for (const o of world.objects) if (isFort(o.built) || o.ruin) { const q = o.ruin ? 0 : o.built.hp / fortHp(o.built, s), l = o.ruin ? 0.5 : Math.max(o.hw, o.hd) - 0.15, a = Math.abs(Math.cos(o.rot)) > 0.5 ? [l, 0] : [0, l]; c.strokeStyle = q > 0.6 ? "#e8d9b0" : q > 0.3 ? "#ffb03a" : "#ff5140"; c.lineWidth = 6; c.beginPath(); c.moveTo(...spot({ x: o.x - a[0], z: o.z - a[1] })); c.lineTo(...spot({ x: o.x + a[0], z: o.z + a[1] })); c.stroke(); }
  for (const f of foes) { if (hidden(f) || f.dormant || (f.l || 0) !== L) continue; const [x, y] = spot(f); stamp(x, y, f.spec.animal ? f.kind : "zombie", isBoss(f) ? 44 : big ? 30 : 34, f.spec.hue || (!f.spec.animal && !f.alert ? "#e0705f" : null)); }
  // What has happened here, from the moment he knows of it.
  const what = !L && happening.mark();
  if (what) stamp(...pinned(spot(what)), HAPPENED[what.kind].icon, 40);
  // And the backpack he has lost.
  if (backpack.mark()) stamp(...pinned(spot(backpack.mark())), "flare", 40);
  // Whoever knocks can be seen as well: rings go out from him.
  if (den.wave) { const [x, y] = pinned(spot(den.o)); for (const u of [den.wave, den.wave - 0.28, den.wave - 0.56]) if (u > 0) { c.strokeStyle = "rgba(143,232,180," + 0.9 * (1 - u) + ")"; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 12 + u * 34, 0, 7); c.stroke(); } }
  for (const v of knocks.waves) { const [x, y] = pinned(spot(v)); for (const u of [v.k, v.k - 0.28, v.k - 0.56]) if (u > 0) { c.strokeStyle = "rgba(255,214,140," + 0.9 * (1 - u) + ")"; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 9 + u * 30, 0, 7); c.stroke(); } }
  // Where the dead stand at his fence or bang at his doors: a red arc on the rim on that side, the longer the more they are.
  for (const q of siege.signs()) { const [x, y] = spot(q), a = Math.atan2(y - 150, x - 150), w = 0.16 + Math.min(12, q.n) * 0.022, k = 0.72 + 0.28 * Math.sin(clock * 3.4); c.strokeStyle = "#2a0803c0"; c.lineWidth = 17; c.beginPath(); c.arc(150, 150, 134, a - w - 0.03, a + w + 0.03); c.stroke(); c.strokeStyle = "rgba(255,70,46," + k + ")"; c.lineWidth = 11; c.beginPath(); c.arc(150, 150, 134, a - w, a + w); c.stroke(); }
  if (mate) { const [x, y] = spot(mate); stamp(x, y, "friend", 34); }
  if (aim.at) {
    let [x, y] = spot(aim.at);
    const d = Math.hypot(x - 150, y - 150), q = Math.min(1, 130 / Math.max(1, d));
    x = 150 + (x - 150) * q;
    y = 150 + (y - 150) * q;
    c.strokeStyle = "#ffc94f";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(x, y, 12 + Math.sin(clock * 5) * 2, 0, 7);
    c.stroke();
  }
  // Sight cone and hero.
  const a = Math.atan2(Math.sin(facing) * SIN + Math.cos(facing) * COS, Math.sin(facing) * COS - Math.cos(facing) * SIN);
  c.fillStyle = "#ffffff1c";
  c.beginPath();
  c.moveTo(150, 150);
  c.arc(150, 150, 97, a - 0.5, a + 0.5);
  c.fill();
  c.translate(150, 150);
  c.rotate(a);
  c.fillStyle = "#fff";
  c.beginPath();
  c.moveTo(13, 0); c.lineTo(-9, -9); c.lineTo(-4, 0); c.lineTo(-9, 9);
  c.fill();
  c.restore();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.strokeStyle = "#dfeee6c0";
  c.lineWidth = 4;
  c.beginPath();
  c.arc(150, 150, 145, 0, 7);
  c.stroke();
}

const camAt = new T.Vector3(s.x, 0, s.z), BLACK = new T.Color(0x040607);
let dark = 0;
function update(dt) {
  clock += dt;
  s.time += dt;
  if (site.due(s)) stands();
  bubble.step(dt, $("banner").className === "on" || siege.near(9));
  // While somebody comes to his help nothing else moves.
  if (moment.on) {
    shake = Math.max(0, shake - dt * moment.pace);
    hurt -= dt;
    return moment.step(dt);
  }
  cars.step(dt);
  sitting.step(dt);
  if (paused) return;
  if (laden) { unpack(dt); if (paused) return; }
  if ((incomeAt -= dt) < 0) { earned(); incomeAt = Math.min(2, until(s) + 0.05); }
  burn(dt);
  for (const q of later.splice(0)) if ((q.t -= dt) > 0) later.push(q); else q.then();
  cd -= dt;
  combat -= dt;
  hurt -= dt;
  winded -= dt * (sitting.sits ? 3 : 1);
  shake = Math.max(0, shake - dt);
  if (auto) advanceAuto();
  if (paused) return;
  gunTick(dt);
  power.tick(dt, (hitting || keys.has("Space")) && swing <= 0 && !firing && !taken2());
  if (job && !way) {
    if (gap(job.o) > reachOf(job.o) + 0.4) job = null;
    else { work(dt); if (paused) return; }
  }
  if ((wish -= dt) > 0 && swing <= 0) use();
  if (using || keys.has("KeyE")) { if (!job && swing <= 0 && !placing) { const o = nearest(); if (o?.node && !o.loot && !o.who && (!o.node.tool || findTool(s, o.node.tool))) use(o); } }
  if (swing > 0) {
    swing -= dt;
    stepIn(dt);
    if (!struck && swing < swingLen * (1 - landsAt(strikes.o?.k))) { struck = true; if (swingAt?.node) chop(swingAt); else strike(); }
    if (swing <= 0 && !(job && job.o.node?.tool)) hold(inHand());
    // Whatever he works on with his hands, his gun hangs on him meanwhile.
  } else if (!job) hold(inHand()); else if (job.craft || isGun(held?.k)) hold(null);
  if (ducking > 0 && (ducking -= dt) <= 0) setSneak(true);
  if ((eager -= dt) > 0 && !roll && winded <= 0) { eager = 0; dive(); }
  if (roll) tumble(dt); else moveHero(dt);
  if (paused) return;
  // Needs. A fed and watered hero heals slowly outside of a fight.
  const need = (effort(s) * attire.thrift(s) * sitting.need) / (buffed(s, "full") ? 2 : 1), dry = s.food < 20 || s.water < 20;
  s.food = Math.max(0, s.food - (dt / skill.USES.food) * need);
  s.water = Math.max(0, s.water - (dt / skill.USES.water) * need);
  // So often he has been hungry or thirsty: the page of the skills has a word of advice for him.
  if (!dry && (s.food < 20 || s.water < 20)) note(s, "dry");
  if (s.buff && !buffed(s)) { say("Действие закончилось: " + BUFFS[s.buff.k].name.toLowerCase()); s.buff = null; changed(); }
  drain += dt;
  if (drain > 4) { drain = 0; if (!s.food || !s.water) { s.hp -= 2; float(s, "−2", "hurt"); if (s.hp <= 0) return die(s.water ? "голод" : "жажда"); } }
  const fire = !s.zone && world.objects.find((o) => o.t === "fire"), warm = fire && dist(fire) < 2.6;
  // Whoever sits gets well faster than whoever stands about.
  regen += dt * Math.max(combat > 0 ? 0 : sitting.heals, (combat > 0 ? 0 : warm ? 3 : Math.min(s.food, s.water) > skill.sated(s) ? 0.45 : 0) * (buffed(s, "mend") ? 3 : 1) * skill.hale(s) * (!s.zone && s.estate?.house > 2 ? 2 : 1));
  if (regen > 1) { regen = 0; if (s.hp < maxHp(s)) s.hp = Math.min(maxHp(s), s.hp + 1); }
  if (!s.count.house && !s.zone && world.inHouse(s.x, s.z)) event("house");
  if (!s.zone && Math.floor(clock / 5) !== Math.floor((clock - dt) / 5)) world.sprout();
  if (s.zone && world.place) {
    // The map for the crowd is drawn a little in every frame, faster while somebody hunts.
    if ((tideAt -= dt) < 0 && !hunt) { tideAt = 0.4; hunt = world.chase({ x: s.x, z: s.z, l: s.l || 0 }); tide ||= hunt.maps; }
    if (hunt?.work(dt * (foes.some((f) => f.alert && !hidden(f)) ? 170 : 50))) { tide = hunt.maps; hunt = null; }
  }
  // Behind something, while somebody fires from his post, he goes down by himself. That is no sneaking: he is as fast and as loud as ever, and his button does not light up.
  const kneels = kinds.posts.kneels && !taken2() && !roll;
  crouch += ((sneaking || kneels || (job && !job.craft && !job.o.node?.tool) ? 1 : 0) - crouch) * Math.min(1, dt * (kinds.posts.some ? 16 : 11));
  small += ((kneels ? 1 : 0) - small) * Math.min(1, dt * 16);
  const toil = job && !way && ["pry", "grind"].includes(job.sound);
  if (toil) hold(job.sound === "pry" ? "crowbar" : "cutter");
  // As long as something is near his gun stays in his hands, and ready.
  const wary = gunAt > 0 || hunted(9) || kinds.posts.some;
  if ((calmed = wary ? 0 : calmed + dt) > 0.5 || job || swing > 0) out = false;
  guns.step(dt, { aim: gunAt > 1.5 || (due && lifting > 0), near: wary || combat > 0, move: hero.move, phase, crouch, spin: gun()?.spin ? spun / gun().spin : 0, dead: isGun(held?.k) && jammed(s.gear[held.p]), empty: isGun(held?.k) && shotsIn(s.gear[held.p]) < 1 && magOf(s.gear[held.p]) > 0 });
  // How he strikes says melee.js, only the old figure without his pictures still has one stroke for everything.
  const blow = !hero.fine && swing > 0 ? 1 - swing / swingLen : 0, left = strikes.left && !roll;
  pose(hero, { phase, move: hero.move, left: left ? blow : 0, crouch: job?.deep ? Math.max(crouch, Math.min(1, job.t * 4, (job.long - job.t) * 4)) : toil ? 0.12 : job && !job.craft && !job.o.node?.tool ? Math.max(crouch, 0.4) * 1.05 : crouch, act: blow ? (left ? 0 : blow) : (toil && job.sound === "pry") || job?.deep ? 0.3 + Math.sin(clock * 7) * 0.16 : 0, idle: clock, aim: toil && job.sound === "grind" ? 1 + Math.random() * 0.12 : gunAt > 0 && swing <= 0 && !job && !hero.fine ? 1 + recoil : 0, chop: hero.fine ? twoHanded(held?.k) && !full() : !!held?.m || !!swingAt?.node });
  if (hero.move < 0.02) { hero.veer = 0; hero.back = false; }
  sidle(hero, hero.veer);
  if (hero.fine) atEase(dt, toil);
  power.brace(hero, held?.k, held?.m, { step: phase, move: hero.move, crouch });
  toils.pose(hero, job?.craft && !way ? job : null, dt);
  floorY += (foot(s) - floorY) * Math.min(1, dt * 14);
  hero.g.position.set(s.x, floorY, s.z);
  hero.g.rotation.y = facing;
  cars.posture(hero);
  saddle.posture(hero);
  saddle.upright(hero);
  handle(toil, dt);
  sitting.posture(hero);
  for (const f of [...foes]) { moveFoe(f, dt); if (paused) return; }
  plots.tick(dt);
  kinds.tick(dt);
  if (paused) return;
  siege.step(dt);
  if (paused) return;
  circuit.step(dt);
  if (paused) return;
  happening.tick(dt);
  backpack.tick(dt);
  // How he is stands over his head, or the hero would learn too late that he is in trouble.
  // Nobody walks with a hero who has nobody with him: whatever ended it, his figure goes too.
  if (mate && !s.follow) escort();
  // They have not talked yet, or the page was gone in the middle of it.
  if (mate && !mate.out && !s.follow.go && !moment.due) converse(spotOf(s, mate.k), mate.k, dt);
  invite.step(dt);
  if (mate) { if (mate.out) comeOut(mate, dt); else { ally.move(mate, dt); if (mate) ally.waves(mate, dt); } if (mate) gauge(mate, s.follow.hp / 100, !mate.down && !mate.out && !!s.follow.go, 1.2); }
  patrol.step(dt);
  stealth.step(dt);
  knocks.step(dt);
  if (paused) return;
  den.listen(dt, !!job || hunted(12));
  if (den.siege && den.hold(dt, !hunted(12))) unbar(den.o);
  life.update(dt);
  founding.tick(dt);
  table.tick(dt);
  if (paused) return;
  if (roll) { somersault(hero, roll.t, facing, roll.time); trunkSoft(hero); armsSoft(hero); lookSoft(hero); keep(hero); }
  setDanger(combat > 0 && foes.some((f) => f.alert && !f.spec.timid));
  if (clock > hudAt) { hudAt = clock + 0.12; hud(); }
}
// The big machines in every picture: somebody works at them and is heard.
function halls(o, dt) {
  const on = works.isHall(o.t) && works.active(s, o.t) ? 1 : o.hot > clock ? 0.8 : 0;
  if (!stir(o, on, clock, dt) || dist(o) > 13) return;
  const { spot: at, spark, sound } = o.g.userData, c = Math.cos(o.rot), n = Math.sin(o.rot), x = o.x + at[0] * c + at[2] * n, z = o.z + at[2] * c - at[0] * n;
  play(sound, Math.max(0, 1 - dist(o) / 13) * (sound === "anvil" ? 0.5 : 0.3));
  burst(x, at[1], z, spark, sound === "anvil" ? 5 : 3, sound === "anvil" ? 0.9 : 0.6, sound === "anvil" ? 0.03 : 0.045);
}
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// A line over something: how much is left of it.
function gauge(o, q, on, wide) {
  if (on && !o.bar) { o.bar = new T.Sprite(new T.SpriteMaterial({ depthTest: false, fog: false, toneMapped: false })); o.bar.renderOrder = 5; o.bar.position.y = 2.3; o.g.add(o.bar); }
  if (o.bar) { o.bar.visible = on; o.bar.scale.set(wide * Math.max(0.02, q), 0.11, 1); o.bar.material.color.setHex(q > 0.6 ? 0x5cd062 : q > 0.3 ? 0xf0a93a : 0xee4a35); }
}
function animate(dt) {
  const m = world.mood, big = world.place;
  world.wind.value = clock;
  workshop.tick(dt);
  if (big) {
    // No piece of the fence sinks before those who hang at it, and no door opens for them.
    const near = foes.filter((f) => !hidden(f) && !siege.outside(f) && dist(f) < 9).sort((a, b) => dist(a) - dist(b)), who = [{ x: s.x, z: s.z, l: s.l || 0, y: floorY, dx: going[0], dz: going[1] }, ...[...(mate ? [mate] : []), ...near].slice(0, 3).map((o) => ({ x: o.x, z: o.z, l: o.l || 0, y: foot(o) }))], scene2 = s.zone ? null : growth.focus || base.focus, by = s.zone ? null : [...who.slice(0, mate ? 2 : 1), ...life.list.filter(siege.passes).map((p) => p.o), ...near.filter((f) => !f.siege)];
    // While he looks at his plans, or while something grows, all roofs are closed, whoever stands under them.
    if (scene2) Object.assign(who[0], { ...scene2, l: 0, y: 0, dx: 0, dz: 0 });
    if (!s.zone) big.W.heart = growth.heart || base.heart;
    for (const d of big.update(clock, dt, scene2 && !growth.on ? who.slice(0, 1) : who, by)) { play("door", s.zone ? 0.7 : 0.35); if (s.zone) { s.open[d.id] = d.to || 1; wakeRooms(d); } }
  }
  camAt.y += (floorY - camAt.y) * Math.min(1, dt * 7);
  // While somebody comes to his help the picture is nearer, and looks at all of them.
  // And while somebody fires from his post it leans over to him, softly, and is a little wider: nobody fires from where he cannot be seen.
  kinds.posts.sway(dt);
  const eye = moment.eye(dt, founding.gaze(cars.gaze(saddle.gaze(circuit.gaze(patrol.gaze(den.gaze(world.store?.gaze(s) || s)))))));
  camAt.x += (eye.x + kinds.posts.lean.x - camAt.x) * Math.min(1, dt * 7);
  camAt.z += (eye.z + kinds.posts.lean.z - camAt.z) * Math.min(1, dt * 7);
  // The big places are seen from a little higher, their rooms from closer.
  lens += ((big ? (big.W.inside ? 0.95 : 1.1) : 1) - lens) * Math.min(1, dt * 2.5);
  const far = (fixed || (cam.aspect < 1.6 ? 19.5 : 17) * lens * den.wide * patrol.wide) * eye.near * (world.store?.near || 1) * cars.zoom * saddle.zoom * sitting.zoom * knocks.near * circuit.wide * kinds.posts.wide, k = shake * 0.55, H = far * 0.8, D = far * 0.6;
  cam.position.set(camAt.x + SIN * D + (Math.random() - 0.5) * k, camAt.y + H + (Math.random() - 0.5) * k, camAt.z + COS * D);
  cam.lookAt(camAt.x, camAt.y + 0.7, camAt.z);
  nod.step(dt); cam.position.y += nod.y;
  // Under the ground there is no sky, only lamps and the torch of the hero.
  dark = big ? Math.max(0, Math.min(1, -camAt.y / 2)) : 0;
  sun.intensity = m.power * (1 - dark);
  sky.intensity = m.fill * (1 - dark) * (big?.dusk ?? 1) + (big?.gloom(s) ?? 0.95) * dark;
  scene.fog.color.setHex(m.fog).lerp(BLACK, dark);
  scene.fog.near = m.near + (13 - m.near) * dark;
  scene.fog.far = m.far + (27 - m.far) * dark;
  cam.updateMatrixWorld();
  const fills = loader.share !== null && loader.long >= BRIEF && !job && !paused;
  doing.tick(fills ? { share: loader.share, word: "Перезаряжаюсь", feet: beneath(0), head: beneath(2.2 - crouch * 0.5) } : job && !way && {
    share: shareOf(job, { blows: () => den.share(swing > 0 && !struck) / 100, piece: () => { const q = labor.mineOf(s, job.o.t); return q ? q.t / labor.ownOf(q.k) : 0; } }),
    word: wordOf(job), feet: beneath(0), head: beneath(2.2 - crouch * 0.5),
  }, dt);
  // Snap the shadow frame to whole texels, otherwise edges crawl.
  const grid = 38 / 2048 * 8, gx = Math.round((camAt.x - SIN * 2) / grid) * grid, gz = Math.round((camAt.z - COS * 2) / grid) * grid;
  sun.target.position.set(gx, 0, gz);
  sun.position.set(gx + m.dir[0] * 1.9, m.dir[1] * 1.9, gz + m.dir[2] * 1.9);
  // The whole house in the window, and what grows.
  base.look(dt);
  growth.look(dt);
  scaffold.update(dt, growth.on);
  founding.look(dt);
  if (world.settle(dt)) R.shadowMap.needsUpdate = true;
  den.show(dt, !!job || combat > 0);
  patrol.show(dt);
  knocks.show(dt);
  shadow.position.set(s.x, 0.05 + floorY, s.z);
  const near = !placing && !job && !moment.on && nearest();
  ring.visible = !!near && !near.empty && !near.up && !(near.t === "patrol" && !patrol.able);
  // Wide shelves are marked where the hero would reach in.
  if (ring.visible && (near.find || near.door || isFort(near.built) || near.tab || ["mine", "pot", "coop"].includes(near.t))) { ring.position.set(Math.max(near.x - near.hw, Math.min(near.x + near.hw, s.x)), 0.09 + foot(near), Math.max(near.z - near.hd, Math.min(near.z + near.hd, s.z))); ring.scale.setScalar(0.5 + Math.sin(clock * 4) * 0.03); }
  else if (ring.visible && near.sill) { ring.position.set(near.sill.x, 0.09, near.sill.z); ring.scale.setScalar(0.55 + Math.sin(clock * 4) * 0.03); }
  else if (ring.visible && near.desk) { ring.position.set(near.desk.x, 0.12, near.desk.z); ring.scale.setScalar(1.1 + Math.sin(clock * 4) * 0.03); }
  else if (ring.visible) { ring.position.set(near.x, 0.09 + (big ? foot(near) : 0), near.z); ring.scale.setScalar(Math.max(0.55, (near.hw ? Math.max(near.hw, near.hd) : near.r * (near.size || 1)) + 0.25) + Math.sin(clock * 4) * 0.03); }
  signs.show(foes, foot);
  stealth.show();
  kinds.show(dt);
  // While they fire from their posts it lies under the one his next shot would go to, and under nobody when it would go to nobody.
  const f = kinds.posts.some && gunOf(s) ? quarry() || closestFoe(CLOSE) : closestFoe(6.5);
  foeRing.visible = !!f && (f.alert || dist(f) < 4) && !moment.on;
  if (foeRing.visible) { foeRing.position.set(f.x, 0.1 + (big ? foot(f) : 0), f.z); foeRing.rotation.z = clock * 1.4; foeRing.scale.setScalar(0.62 * f.spec.size); }
  // Here the gun is where one sees it, and it goes dark as well when nothing else moves.
  glare(dt);
  arrow.visible = !placing && !moment.on && !sitting.on;
  arrow.position.set(s.x + Math.sin(facing) * 0.85, 0.12 + floorY, s.z + Math.cos(facing) * 0.85);
  arrow.rotation.set(-Math.PI / 2, 0, facing + Math.PI);
  // In a camp the fire only glows, and burns up when he sits down at it, see campfire.js. It has a lamp of its own there.
  const hearth = world.objects.find((o) => o.t === "fire"), fire = !s.zone && hearth, high = hearth ? pit.blaze(s) : 0;
  if (hearth?.camp) { const u = (hearth.high = (hearth.high ?? high) + (high - (hearth.high ?? high)) * Math.min(1, dt * 2)); Object.assign(hearth.lamp, { power: 9 + 15 * u, far: 6 + 3 * u }); hearth.flame.visible = u > 0.03; hearth.flame.scale.setScalar(0.35 + 0.75 * u); }
  // Under the ground this is his torch. Some places have one of their own: whiter, and it shines ahead.
  const torch = !fire && big?.torch;
  fireLight.color.setHex(torch ? torch.hex : 0xff8a3a);
  fireLight.distance = torch ? torch.far : 9;
  fireLight.intensity = fire ? 26 + Math.sin(clock * 13) * 4 + Math.sin(clock * 7.3) * 4 : dark * (torch ? torch.power * (1.25 - big.gloom(s) * 0.7) : 24);
  if (fire) fireLight.position.set(fire.x, 1.1, fire.z);
  // The lamps of a car light up what stands before it.
  else if (cars.lamp || saddle.lamp) { const { x, y, z, power = 11 } = cars.lamp || saddle.lamp; fireLight.intensity = power; fireLight.position.set(x, y, z); }
  else if (backpack.lamp(fireLight)) { /* It shines there. */ }
  else if (!dark && !placing) patrol.beam(fireLight);
  // It hangs a little on the side of the camera, or he would be a black shape against his own light.
  else if (dark) { const k = torch ? torch.ahead : 0.7, q = torch ? 0.8 : 0; fireLight.position.set(s.x + Math.sin(facing) * k + q * 0.45, floorY + (torch?.high ?? 2), s.z + Math.cos(facing) * k + q); }
  circuit.show(dt, dark, facing, floorY);
  if (hearth) {
    // It burns low until there is something to roast.
    glow = Math.max(0, glow - dt);
    blaze += ((glow > 0) - blaze) * Math.min(1, dt * 3);
    if (spit.g.parent !== hearth.g) hearth.g.add(spit.g);
    spit.show(glow > 0 ? spitted : 0, 1 - glow / 2.2, 0, glow > 0 ? dt : 0);
  }
  flames.forEach((p, i) => {
    p.visible = high > 0;
    if (!p.visible) return;
    const t = (clock * 0.95 + i / 12) % 1, a = i * 2.4, wide = 0.2 + blaze * 0.12;
    p.position.set(hearth.x + Math.cos(a) * wide * (1 - t), hearth.g.position.y + 0.25 + t * (0.7 + blaze * 0.65) * high, hearth.z + Math.sin(a) * wide * (1 - t));
    p.scale.setScalar((0.95 - t * 0.75) * (0.72 + blaze * 0.42) * (0.3 + 0.7 * high));
    // The one in a camp has flames of its own: here it is only the shine around them.
    p.material.opacity = (1 - t) * (hearth.camp ? 0.2 : 0.75);
  });
  flash.visible = flash.life > 0;
  if (flash.life > 0) flash.life -= dt;
  for (const m of sparks) if (m.life > 0) { m.life -= dt; m.visible = m.life > 0; m.material.opacity = Math.min(1, m.life / 0.05); }
  // Trees never hide the hero, an enemy or a box nearby.
  const seen = [s, ...(mate ? [mate] : []), ...foes.filter((o) => dist(o) < 10), ...world.objects.filter((o) => (o.loot || (o.t === "wreck" && !o.empty)) && dist(o) < 7), ...corpses.filter((o) => !o.empty && dist(o) < 5)];
  for (const { o } of life.list) if (!o.empty && dist(o) < 8) seen.push(o);
  for (const o of world.objects) {
    if (isTree(o.t)) world.fade(o, o !== cars.grip?.by?.o && (placing || dist(o) < 15 && seen.some((v, i) => { const x = o.x - v.x, z = o.z - v.z, along = x * SIN + z * COS, side = Math.abs(x * COS - z * SIN); return along > (i ? 0.2 : -0.4) && along < 5.6 && side < (i ? 1.3 : 2.1); })));
    if (o.t === "pot") town.simmer(o, clock, dt);
    // Neither does a container the hero, nor whoever goes with him.
    if (o.t === "container") world.fade(o, !placing && dist(o) < 9 && !(Math.abs(s.x - o.x) < o.hw && Math.abs(s.z - o.z) < o.hd) && [s, ...(mate ? [mate] : [])].some((v) => [0.4, 1, 1.6, 2.2].some((t) => Math.abs(v.x + SIN * t - o.x) < o.hw && Math.abs(v.z + COS * t - o.z) < o.hd)));
    if (o.t === "field" || o.t === "coop") plots.show(o, clock, paused ? 0 : dt);
    if (o.t === "mine") unloaded(o, haul(o, s, paused ? 0 : dt, dist(o), play));
    if (isHouse(o.t)) halls(o, paused ? 0 : dt);
    if (o.t === "gate") { const leaf = o.g.userData.leaf, wide = o.hw > 1 || o.hd > 1 ? 3.4 : 2; let open = dist(o) < (saddle.on ? 5 : wide) || (cars.front && dist(o, cars.front) < 4.6) || life.near(o, wide - 0.4) || (cars.grom && dist2(cars.grom, o) < 4.6) ? 1.5 : 0, held = siege.gate(o); if (held !== undefined) open = held ? 1.5 : 0; if (leaf) leaf.rotation.y += (open - leaf.rotation.y) * Math.min(1, dt * 9); }
    // Something cooks on the stove.
    if (o.t === "stove" && (o.hot > clock || works.active(s, o.t)) && dist(o) < 12 && (o.steam = (o.steam || 0) - dt) < 0) { o.steam = 0.45; puffs.add(o.x + (Math.random() - 0.5) * 0.4, 1.15, o.z + (Math.random() - 0.5) * 0.3, 0xf0f2ec, 0.8, 1.4); }
    if (o.t === "furnace") {
      const hot = o.hot > clock || works.active(s, o.t);
      o.flame ??= o.g.add(new T.Sprite(flames[0].material.clone())).children.at(-1);
      o.flame.visible = !!hot;
      o.flame.position.set(0, 0.55, 0.72);
      o.flame.material.opacity = 0.9;
      o.flame.scale.setScalar(0.75 + Math.sin(clock * 11) * 0.1);
      blow(o, hot, clock);
    }
    if (isFort(o.built)) {
      const q = o.built.hp / fortHp(o.built, s);
      gauge(o, q, q < 1, 1.5);
    }
    if (o.shake > 0) { o.shake -= dt; o.g.rotation.z = Math.sin(o.shake * 50) * o.shake * 0.12; if (o.shake <= 0) o.g.rotation.z = 0; }
  }
  for (let i = fading.length - 1; i >= 0; i--) {
    const o = fading[i];
    o.gone += dt;
    if (o.fell !== undefined) {
      // Trees topple away from the hero, then sink.
      const t = Math.min(1, o.gone / 1.05), a = 1.5 * t * t;
      o.g.quaternion.setFromAxisAngle(v3.set(Math.cos(o.fell), 0, -Math.sin(o.fell)), a);
      if (o.gone > 1.05 && !o.boom) { o.boom = true; shake = 0.2; burst(o.x + Math.sin(o.fell) * 3, 0.3, o.z + Math.cos(o.fell) * 3, JUNK.tree, 18, 1.5); }
      o.g.position.y = -Math.max(0, o.gone - 1.7) * 1.3;
    } else o.g.scale.setScalar(Math.max(0.01, (o.size || 1) * (1 - o.gone * 5)));
    if (o.gone > (o.fell !== undefined ? 2.8 : 0.2)) { o.g.removeFromParent(); dispose(o.g); fading.splice(i, 1); }
  }
  for (let i = corpses.length - 1; i >= 0; i--) {
    const c = corpses[i];
    c.fall = Math.min(1, c.fall + dt * 1.7);
    c.age += dt;
    const e = c.fall * c.fall;
    if (c.turn !== undefined && c.fall < 1) { const t = c.turn - c.g.rotation.y; c.g.rotation.y += Math.atan2(Math.sin(t), Math.cos(t)) * Math.min(1, dt * 11); }
    if (c.beast) { c.g.rotation.z = e * 1.5; c.g.position.y = c.y - e * 0.12; }
    else {
      c.g.rotation.x = -e * 1.5 * (c.on ?? 1); c.g.position.y = c.y + e * 0.17;
      // His arms fall to his sides, one a little farther out than the other. Nobody reaches for the sky when he is dead.
      if (c.rig?.arms && !c.limp) {
        c.held ??= c.rig.arms.map((a) => [a.up.rotation.clone(), a.low.rotation.clone(), 0.35 + Math.random() * 0.55, Math.random() * 0.5]);
        c.rig.arms.forEach((a, n) => { const [u, l, out, bow] = c.held[n], k = 1 - e; a.up.rotation.set(u.x * k - 0.1 * e, u.y * k, u.z * k + (n ? out : -out) * e); a.low.rotation.set(l.x * k - bow * e, l.y * k, l.z * k); });
        c.limp = c.fall >= 1;
      }
    }
    if (c.iron) taken7(c);
    if (big) c.g.visible = c.stain.visible = big.seen(c.l, s.l || 0, c);
    c.stain.material.opacity = e * 0.8;
    c.stain.scale.setScalar(0.4 + Math.min(1, c.age / 3) * 0.7);
    if (c.age > 1000) { c.sink = (c.sink || 0) + dt; c.g.position.y -= Math.max(0, c.sink - 3) * 0.3; if (c.sink > 5) { removeCorpse(c); corpses.splice(i, 1); } }
  }
  moveBits(dt);
  cars.animate(dt);
  saddle.animate(dt);
  glints(world.objects, clock, dist);
  puffs.move(dt);
  for (const m of mate ? [mate, ...siege.guards] : siege.guards) if (m.rig?.bout?.flies) gleam.follow(m, m.rig.bout, foot(m));
  gleam.step(dt, Math.min(1, sun.intensity / 4));
  life.show(dt, placing && !base.on && !growth.on, clock);
  toils.show(dt, !placing && !moment.on, job?.craft ? job : null);
  dwindle(dt);
  for (const l of live) {
    project(l.el, l.at === s ? s.x : l.x, l.y + l.t * 0.75 + (l.at === s ? floorY : 0), l.at === s ? s.z : l.z);
    l.el.style.opacity = Math.min(1, (1.35 - l.t) * 2.4);
  }
  // While a title stands in the middle, what he says waits.
  rise(dt);
  const titled = $("banner").className === "on";
  bubble.show(dt, titled || siege.near(9));
  const way2 = $("waypoint"), g = aim.at && dist(aim.at) > 1.5 && !placing && !(den.speaks && aim.at === den.o?.sill) ? aim.at : null;
  way2.hidden = !g;
  if (g) {
    project(way2, g.x, (g.spec ? 2.3 * g.spec.size : isTree(g.t) ? 3 : g.high || 1.5) + Math.sin(clock * 3) * 0.08 + (big && g.l !== undefined ? foot(g) : 0), g.z);
    // What lies behind the camera comes out mirrored: its true side is the other one, and it is far out of the picture.
    if (v3.z > 1) v3.multiplyScalar(-9 / Math.max(1e-6, Math.hypot(v3.x, v3.y)));
    // Off screen goals become an arrow on the border.
    const x = Math.max(-0.86, Math.min(0.86, v3.x)), y = Math.max(-0.62, Math.min(0.72, v3.y)), off = x !== v3.x || y !== v3.y;
    way2.className = off ? "off" : "";
    way2.innerHTML = off ? '<i style="transform:rotate(' + Math.atan2(v3.x - x, v3.y - y) + 'rad)"></i>' : "";
    // Not over his numbers, the tasks and the stick, nor over his clothes and the map.
    if (off) { const top = ((1 - y) * innerHeight) / 2, left = panes.reduce((a, b) => (top > b.top - 14 && top < b.bottom + 14 ? Math.max(a, b.right + 16) : a), wall?.height && top < wall.bottom + 12 ? Math.min(wall.left - 14, ((x + 1) * innerWidth) / 2) : ((x + 1) * innerWidth) / 2); const [mx, my] = bubble.aside(left, top, 13, [den.box]), under = !wall?.height || top + my > wall.bottom + 12; way2.style.transform = "translate(" + (under ? left + mx : Math.min(wall.left - 14, left + mx)) + "px," + (top + my) + "px) translate(-50%,-50%)"; }
  }
  $("shade").style.setProperty("--hurt", Math.max(0, hurt) * 2.2 + (s.hp < maxHp(s) * 0.25 ? 0.3 + Math.sin(clock * 4) * 0.12 : 0));
}

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  // The clock of the first picture after a slow start may lie before the one it is compared with.
  const real = Math.max(0, now - last) / 1000, dt = Math.min(0.05, real);
  last = now;
  if (document.hidden || innerWidth <= innerHeight) return;
  if (runner) { runner.frame(Math.min(0.1, real)); return grain.frame(real); }
  if (table.on) return table.frame(real);
  if (gunshop.on) return gunshop.frame(real);
  if (handiwork.on) return handiwork.frame(real);
  if (crafts.on) return crafts.frame(real);
  if (strips.on) return strips.frame(real);
  if (rigs.on) return rigs.frame(real);
  if (panel.mode) {
    if (grave) return falling(dt);
    if (panel.mode === "map") land.frame(dt);
    if (figure) drawFigure(dt);
    turntable.frame(dt);
    panel.tick(dt);
    return;
  }
  // In the moment of the first heavy blow everything is slow, he himself as well.
  slowed = Math.max(0, slowed - dt);
  if (placing) clock += dt;
  else if (!paused) update(slowed > 0 ? dt / 6 : dt);
  if (panel.mode) return;
  animate(dt * moment.pace);
  R.setClearColor(scene.fog.color, 1);
  R.render(scene, cam);
  // Weak devices trade sharpness for a steady frame rate, as long as they have to, see grain.js.
  grain.frame(real);
}
// Said once to somebody who played before something was changed: a card, one line for every thing. What there is to do about
// it follows by itself: the star glows as long as there are points, and the new trace is the one he is after.
function news() {
  const { guns, skills: anew8, store, rail, folk, ride, back, full, fog, allies, horn, car, district, moved, estate, pack, mast, rig: parted, crafts: hands, death, died, roll: rolled, hands: grip, tune } = s.news, list = [];
  delete s.news;
  if (back) list.push(["home", full ? TIGHT : BACK]);
  // His yard has become one great house: everything he had built is a part of it.
  if (estate) { list.push(["home", "Двор стал одним большим домом, всё построенное теперь его части. Новые комнаты растут сами: нажмите кнопку с домиком."]); if (estate.length) list.push(["home", "Стены и полки разобрали. На склад вернулось: " + estate.sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => ITEMS[k].name.toLowerCase() + ", " + n).join("; ") + (estate.length > 4 ? " и ещё" : "") + "."]); }
  if (died) list.push(["home", BROUGHT + ". " + LEFT + "."]);
  if (death) list.push(["zombie", "Погибнете вне дома, и рюкзак останется там, под красным дымом. Его можно забрать."]);
  if (pack) list.push(["home", "Рюкзаки стали меньше. Что не влезло, лежит дома на полках."]);
  if (mast) list.push(["home", "Мачту разобрали, материалы на складе."]);
  // What lay in the third place before that had to be learnt.
  if (grip && ITEMS[grip[0]]) list.push(["home", "Рук две. " + ITEMS[grip[0]].name + " теперь " + (grip[1] === "bag" ? "в рюкзаке." : "на складе.")]);
  if (fog) list.push(["zombie", "На дорогах снова толпы зомби. Открытые места открыты."]);
  if (ride) list.push(["bike", NEWS]);
  if (store) list.push(["shelf", "Ящики стали полками: лут сам ложится на склад."]);
  if (rail) list.push(["shirt", "Шкафа больше нет: одежда висит на складе."]);
  if (guns) list.push(["gun", "Патронов нет: у оружия свой запас выстрелов."]);
  if (anew8) list.push(["skills", "Навыки стали понятнее. Очки вернулись."]);
  if (rolled) list.push(["skills", "Кувырок теперь отдельный навык. Выучите его."]);
  if (tune) list.push(["gun", "На оружие теперь ставят глушитель, лазер и другое. Это на оружейном верстаке."]);
  if (allies) list.push(["friend", "Спасённые теперь дерутся рядом с вами."]);
  if (car) list.push(["car", "Во дворе стоит «Гром». Его можно толкать, а в «Базе» для него есть гараж."]);
  if (district) list.push(["print", "Оружие собирают по целым чертежам. Их ищут в сейфах и ящиках военных."], ["map", "Карта стала больше: лес и рудники вокруг дома, ферма и городок дальше."]);
  // Somebody new can be found.
  if (folk) list.push(["friend", "За запертыми дверями есть живые люди. Слушайте, где стучат."]);
  // The same for the one in the combine, unless he is after somebody else already.
  if (horn && !s.count[heard("cab")] && calling(s, "cab")) { list.push(["friend", WORDS.cab.news]); Object.assign(s.count, { [heard("cab")]: 1, called: s.time }); s.track = "cab"; hudAt = 0; }
  // Whoever has somebody for it goes on giving orders.
  const melts = hands && !lives(s, "smelter"), saws = hands && !lives(s, "carpenter");
  if (melts || saws) list.push(["fire", (melts && saws ? "Плавить и пилить" : melts ? "Плавить металл" : "Пилить доски") + " теперь нужно своими руками."]);
  if (parted) list.push(["bike", parted === "laid" ? rig.LAID : rig.NEWS]);
  // 2: he has not been told yet, see rigged() in rig.js.
  if (s.nodes === 2) { s.nodes = 1; list.push(["moto", rig.KNOTS]); }
  // Whom he has been told of sits somewhere else now, see draw() in people.js.
  for (const t of moved || []) list.push(["friend", t]);
  // What has happened to his things comes first, then the newest. More than three lines nobody reads.
  const own = ([k]) => k === "home", most = [...list.filter(own), ...list.filter((v) => !own(v)).reverse()].slice(0, 3);
  if (list.length) panel.tell("Пока вас не было", '<ul class="tell">' + most.map(([k, t]) => "<li>" + sign(k) + "<span>" + t + "</span></li>").join("") + "</ul>");
}
// Icons need the textures, so the first frame waits for them.
export const ready = textures.then(async () => {
  try { await prepare(ZONES[s.due] ? s.due : s.zone, sharp()); } catch { delete s.due; s.zone = 0; [s.x, s.z] = ARRIVE; }
  // He had reached the end of the road when the page went away.
  if (ZONES[s.due]) arrive(s.due, s.dueAt); else load();
  changed(true);
  for (const k of Object.keys(ITEMS)) if (isBlade(k) || (!SHEET.includes(k) && !PICTURES.includes(k))) icon(k);
  hud();
  if (!s.look) panel.open("look");
  else if (s.news) news();
  else if (current(s)?.say) speak(current(s).say);
  if (anew) say("Прохождение сброшено, всё начинается заново");
  document.body.classList.add("ready");
  // The painted pictures are there before he opens the first window.
  for (const at of [new URL("./items.webp", import.meta.url), new URL("./things.webp", import.meta.url)]) new Image().src = at.href;
  try { const go = sessionStorage.getItem(TRIP); sessionStorage.removeItem(TRIP); if (go !== null) { const [i, how, spot] = [].concat(JSON.parse(go)); renewed = true; if (how) runRoad(i, ROADS[how.road], how); else travel(i, spot); } } catch { /* A private window without storage. */ }
  last = performance.now();
  copy.join({ s, raw: began, save, idle: () => !paused && !midway(), stop: () => (wiped = true), again: () => location.reload() });
  requestAnimationFrame(loop);
});
setInterval(() => { if (world && !paused) save(); }, 4000);
// travel: where he arrives he gets off at once, for tests. leave: as in the game.
if (import.meta.env.DEV) window.sever = { guns, loader, held: () => held, get rolls() { return !!roll; }, blowAt: () => (swing > 0 ? 1 - swing / swingLen : null), kill, get corpses() { return corpses; }, cam, R, rig, rigs, racks, base, growth, scaffold, handiwork, crafts, site, stands, relay, raisePart, s, scene, level, roast, grill, craft, get runner() { return runner; }, runRoad, ROADS, zoom: (v) => (fixed = v), errand: () => errand(s), get mate() { return mate; }, get spun() { return spun; }, STEPS, recipes: RECIPES, builds: BUILDS, T, panel, travel: (i, spot) => { lands = true; return i > 7 && i !== s.zone && grounded(s, i) ? prepare(i, sharp()).then(() => arrive(i, spot)) : travel(i, spot); }, leave: travel, spawn, update, animate, attack, use, walkTo, event, changed, goal, setAuto, setSneak, heal, place, make, give: (k, n) => give(s, k, n), render: () => { R.setClearColor(scene.fog.color, 1); R.render(scene, cam); }, info: () => ({ ...R.info.render, ...R.info.memory, programs: R.info.programs.length }), get foes() { return foes; }, get world() { return world; }, get placing() { return placing; }, get job() { return job; }, den, get way() { return way; }, get auto() { return auto; }, get paused() { return paused; }, fire, smash, hitWall, project: (x, y, z) => { v3.set(x, y, z).project(cam); return [((v3.x + 1) * innerWidth) / 2, ((1 - v3.y) * innerHeight) / 2]; }, set firing(v) { firing = v; }, unstick, nearest, duck, face: (a) => (facing = a) };
if (import.meta.env.DEV) Object.defineProperties(Object.assign(window.sever, { siege, strips, knocks, table, founding, orders, cars, saddle, gunshop, hurtHero: (n, by) => damage(n, "зомби", by), press: (v) => (using = v), stick: (x, z) => (joy = { x, z }), life, plots, combine: den.of("cab"), patrol, load, ally, moment, bubble, invite, say, news, hero: () => hero, turned: () => turned, unbar, kill, kinds, circuit, happening, arrive, R, hit: kill, hud }), { slowed: { get: () => slowed }, slower: { value: (dt) => (slowed = Math.max(0, slowed - dt)) }, aim: { get: () => aim } });
if (import.meta.env.DEV) window.sever.sitting = sitting;
