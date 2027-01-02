// How he holds, fires and loads his guns. Every gun has a mind of its own: where his hands lie on it, how he stands with it, how it kicks and how it
// comes back, what his hands do between two shots, and how they load it. All of that is a few key poses in numbers, and a small clock that goes
// from one to the next. No picture in here: the figure in the yard (gunhold.js) and his own hands before his eyes (guneyes.js) ask this one.
const { abs, exp, max, min, sin } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); };

// ---------- where his hands lie on it ----------
// In the numbers of the drawings: [along the barrel, down to the grip, across], the side of his other hand has a minus. All of it is multiplied
// with the size the gun has, so nothing here changes when a gun gets larger or smaller. And how the fist lies there: "up" around a grip, "on" from
// below along the barrel, "in" from the side.
// grip: his first hand. rake: how far the grip leans back. butt: the middle of its end, nothing for a short one. fore: the other hand. mag: where he
// holds the magazine, bolt: the knob he pulls, mouth: the end of the barrel without anything on it, port: where the casings come out.
// back: how far its slide or bolt goes, hinge: around what the barrels break open, and how far. mid: where he carries it when he runs. All of them are measured on the drawings:
// whoever moves a grip, a magazine or a bolt there gives it the new numbers here.
export const HOLD = {
  pistol: { grip: [0.012, 0.13, 0, "up"], rake: 0.384, fore: [0.05, 0.182, -0.076, "up"], mag: [-0.045, 0.3, 0, "up"], side: [0.1, -0.03, -0.065, "in"], mouth: [0.39, -0.024], port: [0.124, -0.035], back: 0.085 },
  zipgun: { grip: [-0.018, 0.166, 0, "up"], rake: 0.14, fore: [0.25, 0.056, 0, "on"], rear: [-0.215, -0.03, 0, "on"], side: [0.05, -0.03, -0.11, "in"], mouth: [0.6, -0.03] },
  smg: { grip: [-0.02, 0.145, 0, "up"], rake: 0.22, butt: [-0.462, 0.045], fore: [0.475, 0.062, 0, "on"], mag: [0.345, 0.335, 0, "up"], bolt: [0.206, -0.029, -0.068, "in"], side: [0.16, -0.02, -0.06, "in"], mouth: [0.8135, -0.022], port: [0.16, -0.03], back: 0.1 },
  shotgun: { grip: [-0.01, 0.072, 0, "up"], rake: 0.72, butt: [-0.434, 0.133], fore: [0.487, 0.054, 0, "on"], breech: [0.19, -0.05, -0.03, "on"], side: [0.1, 0, -0.1, "in"], mouth: [0.892, -0.014], port: [0.2, -0.03], hinge: [0.316, 0.043, 0.62] },
  rifle: { grip: [-0.036, 0.074, 0, "up"], rake: 0.58, butt: [-0.436, 0.101], fore: [0.441, 0.051, 0, "on"], mag: [0.226, 0.118, 0, "up"], bolt: [-0.004, 0.06, -0.072, "in"], side: [0.12, 0, -0.1, "in"], mouth: [1, -0.014], port: [0.18, -0.026], back: 0.1, mid: [0.315, 0.05, 0, "on"] },
  carbine: { grip: [-0.066, 0.112, 0, "up"], rake: 0.37, butt: [-0.418, 0.08], fore: [0.37, 0.05, 0, "on"], mag: [0.192, 0.122, 0, "up"], bolt: [0.09, -0.017, -0.08, "in"], side: [0.08, 0.01, -0.09, "in"], mouth: [0.99, -0.015], port: [0.14, -0.02], back: 0.085 },
  crossbow: { grip: [-0.016, 0.116, 0, "up"], rake: 0.2, butt: [-0.366, 0.055], fore: [0.36, 0.058, 0, "on"], string: [0.35, -0.045, 0, "in"], rail: [0.3, -0.065, 0, "on"], side: [0.1, -0.02, -0.1, "in"], mouth: [0.56, -0.0335] },
  minigun: { grip: [-0.3715, 0.0, 0, "up"], rake: 0, fore: [-0.04, -0.2085, -0.06, "on"], side: [-0.05, 0, -0.14, "in"], mouth: [0.938, 0], port: [-0.01, 0.06] },
};
export const GUNS = Object.keys(HOLD);

// ---------- how he stands with it ----------
// Seen by him: x to the side of his first hand, y up, z ahead, from the point between his shoulders. Metres and radians.
// at: where his first fist is. butt: instead of that where the end of the stock sits, then the fist follows from how long the gun is.
// to: where the muzzle looks, [aside, up, and how far the gun is tipped over, less than nothing: its belly to his other hand].
// trunk: [forward, that shoulder back, to the side], head: [down, aside, to the side]. hips: how far they go along with his shoulders. sink: how deep he goes into his knees. feet: [that foot aside, ahead, the other one aside,
// ahead]. free: his other hand lets go of it. loose: he only has it in his fist, and his arm swings as it likes. mid: he carries it by its middle.
// peace: nothing is near, ready: something is near, run: he runs, aim: he shoots.
const STANCES = {
  // A quick thing for both hands. At rest it looks up beside his shoulder, as a man does who knows what he has there.
  pistol: {
    peace: { at: [0.05, -0.33, 0.24], to: [-0.5, -0.62, -0.1], free: 1 },
    ready: { at: [0.05, -0.2, 0.3], to: [-0.1, -0.62, 0], trunk: [0.1, 0.16, 0], head: [0.02, 0, 0], hips: 0.12, sink: 0.05, feet: [0.15, -0.1, -0.14, 0.13] },
    run: { at: [0.2, -0.3, 0.2], to: [0, 0.1, 0], free: 1, loose: 1 },
    aim: { at: [0.045, 0.0, 0.47], to: [0, 0, 0], trunk: [0.13, 0.2, 0], head: [0.03, 0, -0.06], hips: 0.15, sink: 0.07, feet: [0.17, -0.13, -0.15, 0.16] },
  },
  // It may go off by itself: as far away from him as his arms are long, and he does not want to look.
  zipgun: {
    peace: { at: [0.33, -0.46, 0.12], to: [0.5, -1.0, 0.1], free: 1 },
    ready: { at: [0.14, -0.3, 0.42], to: [-0.12, 0.12, 0.2], trunk: [-0.06, 0.1, 0.05], head: [-0.06, -0.25, 0.14], hips: 0.1, sink: 0.05, feet: [0.14, -0.16, -0.15, 0.1] },
    run: { at: [0.26, -0.28, 0.26], to: [-0.1, 0.45, 0.2], free: 1, trunk: [0.1, 0.1, 0.05] },
    aim: { at: [0.12, -0.02, 0.53], to: [0, 0.02, 0.18], trunk: [-0.1, 0.12, 0.07], head: [-0.1, -0.42, 0.2], hips: 0.12, sink: 0.08, feet: [0.16, -0.2, -0.16, 0.14] },
  },
  // Short, tucked to his shoulder, both knees soft, always on its way somewhere.
  smg: {
    peace: { at: [0.15, -0.26, 0.19], to: [-0.95, -0.42, -0.15] },
    ready: { butt: [0.15, -0.07, 0.0], to: [-0.16, -0.5, -0.06], trunk: [0.16, 0.34, 0], head: [0.03, 0, -0.06], hips: 0.22, sink: 0.07, feet: [0.16, -0.16, -0.13, 0.17] },
    run: { at: [0.17, -0.27, 0.2], to: [-0.7, -0.25, -0.1], trunk: [0.2, 0.15, 0] },
    aim: { butt: [0.14, -0.005, 0.0], to: [0, 0, 0], trunk: [0.22, 0.42, 0], head: [0.06, 0, -0.16], hips: 0.26, sink: 0.1, feet: [0.17, -0.2, -0.13, 0.21] },
  },
  // From the hip, his weight behind it. When he means it, it goes up to his shoulder.
  shotgun: {
    peace: { at: [0.16, -0.2, 0.2], to: [0.2, 1.95, 0], free: 1 },
    ready: { at: [0.22, -0.33, 0.16], to: [-0.1, 0.02, 0], trunk: [0.26, 0.42, 0.02], head: [-0.06, 0, 0], hips: 0.3, sink: 0.1, feet: [0.2, -0.24, -0.14, 0.24] },
    run: { at: [0.13, -0.24, 0.24], to: [-0.85, 0.5, 0], trunk: [0.18, 0.1, 0] },
    aim: { butt: [0.15, -0.05, -0.02], to: [0, 0, 0], trunk: [0.3, 0.5, 0.02], head: [0.0, 0, -0.14], hips: 0.34, sink: 0.13, feet: [0.2, -0.3, -0.14, 0.28] },
  },
  // High and quiet: a straight back, one foot behind him, his cheek at the stock.
  rifle: {
    peace: { at: [0.14, -0.27, 0.19], to: [-0.75, 0.85, 0.1] },
    ready: { butt: [0.13, -0.08, -0.03], to: [-0.26, 0.24, 0], trunk: [0.02, 0.5, 0], head: [0.0, 0, -0.05], hips: 0.34, sink: 0.02, feet: [0.13, -0.24, -0.09, 0.15] },
    run: { at: [0.3, -0.46, 0.1], to: [-0.03, -0.08, 0], free: 1, mid: 1, trunk: [0.16, 0.05, 0] },
    aim: { butt: [0.12, -0.02, -0.05], to: [0, 0, 0], trunk: [0.02, 0.62, -0.02], head: [0.12, 0, -0.26], hips: 0.4, sink: 0.03, feet: [0.13, -0.3, -0.07, 0.2] },
  },
  // Like a hunter: it lies in the bend of his arm, and comes up without haste.
  carbine: {
    peace: { at: [0.16, -0.24, 0.16], to: [-1.28, 0.1, -0.2] },
    ready: { at: [0.17, -0.31, 0.2], to: [-0.4, 0.42, 0], trunk: [0.03, 0.3, 0], head: [-0.02, 0, 0], hips: 0.2, sink: 0.02, feet: [0.14, -0.12, -0.11, 0.16] },
    run: { at: [0.15, -0.2, 0.22], to: [-0.5, 0.95, 0.1], trunk: [0.14, 0.05, 0] },
    aim: { butt: [0.13, -0.03, -0.03], to: [0, 0, 0], trunk: [-0.03, 0.46, 0], head: [0.08, 0, -0.2], hips: 0.3, sink: 0.02, feet: [0.14, -0.2, -0.1, 0.17] },
  },
  // Low before him, the bow down: nobody hears him, and he goes on tiptoe with it.
  crossbow: {
    peace: { at: [0.27, -0.46, 0.06], to: [0.05, -0.85, 0.1], free: 1 },
    ready: { at: [0.16, -0.34, 0.2], to: [-0.1, -0.36, 0], trunk: [0.22, 0.24, 0], head: [-0.08, 0, 0], hips: 0.2, sink: 0.12, feet: [0.17, -0.16, -0.14, 0.2] },
    run: { at: [0.17, -0.3, 0.2], to: [-0.45, -0.5, 0.25], trunk: [0.24, 0.1, 0] },
    aim: { butt: [0.13, -0.03, -0.02], to: [0, 0, 0], trunk: [0.1, 0.5, 0], head: [0.08, 0, -0.22], hips: 0.34, sink: 0.09, feet: [0.15, -0.24, -0.12, 0.22] },
  },
  // He does not carry it, he hangs on it: leaning back, his feet wide apart.
  minigun: {
    peace: { at: [0.19, -0.5, 0.02], to: [-0.35, -0.42, 0] },
    ready: { at: [0.2, -0.45, 0.04], to: [-0.06, -0.14, 0], trunk: [-0.12, 0.3, 0.03], head: [0.06, 0, 0], hips: 0.22, sink: 0.12, feet: [0.24, -0.16, -0.2, 0.2] },
    run: { at: [0.19, -0.48, 0.03], to: [-0.22, -0.26, 0], trunk: [-0.04, 0.2, 0.03] },
    aim: { at: [0.19, -0.42, 0.05], to: [0, 0, 0], trunk: [-0.17, 0.34, 0.03], head: [0.1, 0, 0], hips: 0.25, sink: 0.16, feet: [0.26, -0.2, -0.22, 0.24] },
  },
};

// ---------- what the shot does to him ----------
// How far at its height: back: metres, up: the muzzle, side: how much of it goes aside, roll: how far it turns in his hand. Then his body: twist: that shoulder back, lean: he bends back
// for it, nod: his head, dip: into his knees. quick: how soon his hands have it again, slow: the same for his body. climb: so much higher after every shot of a
// burst, most: no higher than that. shiver: as long as it runs. jolt: of the picture, with steady eyes none. heavy: how lazily it goes along with his steps.
export const KICK = {
  pistol: { back: 0.035, up: 0.5, side: 0.06, roll: 0.05, twist: 0.07, lean: 0.05, nod: 0.03, dip: 0.004, quick: 21, slow: 13, jolt: 0.1, heavy: 0.5 },
  zipgun: { back: 0.06, up: 0.95, side: 0.25, roll: 0.5, twist: 0.24, lean: 0.22, nod: -0.16, dip: 0.03, quick: 10, slow: 8, jolt: 0.16, heavy: 0.8 },
  smg: { back: 0.024, up: 0.045, side: 0.03, roll: 0.02, twist: 0.045, lean: 0.022, nod: 0.012, dip: 0.002, quick: 38, slow: 19, climb: 0.026, most: 0.24, jolt: 0.05, heavy: 0.8 },
  shotgun: { back: 0.11, up: 0.5, side: 0.05, roll: 0.06, twist: 0.5, lean: 0.27, nod: 0.1, dip: 0.035, quick: 12.5, slow: 8.5, jolt: 0.24, heavy: 1.1 },
  rifle: { back: 0.095, up: 0.17, side: 0.02, roll: 0.02, twist: 0.24, lean: 0.12, nod: 0.04, dip: 0.012, quick: 22, slow: 12, jolt: 0.14, heavy: 1.2 },
  carbine: { back: 0.035, up: 0.09, side: 0.02, roll: 0.02, twist: 0.1, lean: 0.04, nod: 0.02, dip: 0.004, quick: 14, slow: 10, jolt: 0.04, heavy: 1 },
  crossbow: { back: -0.045, up: -0.07, side: 0.02, roll: 0.05, twist: -0.06, lean: -0.05, nod: 0.02, dip: 0.006, quick: 20, slow: 12, jolt: 0.03, heavy: 1.1 },
  minigun: { back: 0.014, up: 0.012, side: 0.02, roll: 0.02, twist: 0.02, lean: 0.012, nod: 0.006, dip: 0.002, quick: 45, slow: 20, shiver: 1, jolt: 0.07, heavy: 1.9 },
};

// ---------- what his hands do ----------
// A piece of work along 0..1. Every line is [when, how much, when, how much, …], between two of them it goes softly. x, y, z: the gun aside, up, ahead,
// yaw, pitch, roll: as in to, lean, twist, nod, look: his body. other: the way of his other hand from place to place, first: that of the first one.
// Places on the gun: see HOLD, and "under": below the magazine, "off": a hand's breadth beside it. On him: "belt", "chest", "quiver".
// What moves on the gun: slide and bolt: back, lift: the knob of the bolt up, hinge: the barrels open, draw: the string back. has: between which
// two moments the new one is in his hand, out: when the old one leaves the gun, says: what is heard, and when. brass: when the empty casing jumps.
// wait: so long after the shot it begins, long: seconds, less when the next shot comes sooner.
export const CYCLE = {
  pistol: { wait: 0, long: 0.13, slide: [0, 0, 0.2, 1, 0.5, 1, 1, 0], brass: 0.25 },
  smg: { wait: 0, long: 0.09, bolt: [0, 0, 0.3, 0.75, 1, 0], brass: 0.3 },
  minigun: { wait: 0, long: 0.06, brass: 0.5 },
  // One barrel is empty, the other one is not: he pulls it back down and has it ready again.
  shotgun: { wait: 0.2, long: 0.4, y: [0, 0, 0.45, -0.035, 1, 0], z: [0, 0, 0.45, -0.045, 1, 0], pitch: [0, 0, 0.4, -0.1, 1, 0], roll: [0, 0, 0.4, 0.1, 1, 0], lean: [0, 0, 0.5, 0.06, 1, 0], says: [[0.45, "gun-cock"]] },
  // Up, back, forward, down.
  rifle: {
    wait: 0.17, long: 0.5, other: [0, "fore", 0.28, "bolt", 0.76, "bolt", 1, "fore"], lift: [0.28, 0, 0.37, 1, 0.66, 1, 0.75, 0], bolt: [0.37, 0, 0.5, 1, 0.54, 1, 0.66, 0], brass: 0.47,
    pitch: [0, 0, 0.3, -0.05, 0.5, 0.07, 0.68, -0.07, 1, 0], roll: [0, 0, 0.3, -0.16, 0.76, -0.16, 1, 0], twist: [0, 0, 0.5, 0.07, 0.68, -0.03, 1, 0], nod: [0, 0, 0.3, -0.08, 0.8, -0.08, 1, 0], says: [[0.4, "gun-draw"], [0.64, "gun-shut"]],
  },
  // Straight back and straight forward again, quick and hardly to be heard: that one has been made by somebody who knew what he was doing.
  carbine: {
    wait: 0.12, long: 0.4, other: [0, "fore", 0.3, "bolt", 0.72, "bolt", 1, "fore"], bolt: [0.3, 0, 0.47, 1, 0.52, 1, 0.68, 0], brass: 0.44,
    pitch: [0, 0, 0.3, -0.03, 0.48, 0.05, 0.7, -0.05, 1, 0], roll: [0, 0, 0.3, -0.12, 0.72, -0.12, 1, 0], twist: [0, 0, 0.48, 0.05, 0.7, -0.02, 1, 0], nod: [0, 0, 0.3, -0.06, 0.78, -0.06, 1, 0], says: [[0.33, "gun-draw"], [0.64, "gun-shut"]],
  },
};
// So he loads it. How long that takes is a rule, see magazine.js: here are only the shares of it.
export const LOAD = {
  pistol: {
    other: [0, "fore", 0.06, "fore", 0.3, "belt", 0.38, "belt", 0.58, "under", 0.68, "mag", 0.76, "mag", 0.93, "fore"], out: 0.12, has: [0.34, 0.68], open: 0.85,
    x: [0, 0, 0.14, 0.02, 0.8, 0.02, 1, 0], y: [0, 0, 0.14, -0.06, 0.64, -0.1, 0.69, 0.0, 0.8, -0.05, 1, 0], z: [0, 0, 0.14, -0.15, 0.8, -0.15, 1, 0], yaw: [0, 0, 0.14, -0.35, 0.78, -0.3, 1, 0], pitch: [0, 0, 0.14, 0.95, 0.64, 0.85, 0.7, 1.15, 0.8, 0.6, 1, 0], roll: [0, 0, 0.14, -0.75, 0.7, -0.7, 0.92, 0], nod: [0, 0, 0.16, 0.26, 0.78, 0.24, 1, 0], twist: [0, 0, 0.32, 0.26, 0.66, -0.12, 1, 0], lean: [0, 0, 0.34, 0.06, 0.66, -0.05, 1, 0],
    says: [[0.11, "gun-out"], [0.67, "gun-in"], [0.84, "gun-slide"]],
  },
  smg: {
    other: [0, "fore", 0.03, "fore", 0.13, "mag", 0.17, "mag", 0.25, "under", 0.4, "belt", 0.46, "belt", 0.58, "under", 0.66, "mag", 0.7, "mag", 0.79, "bolt", 0.9, "bolt", 1, "fore"], out: 0.19, has: [0.43, 0.66], bolt: [0.8, 0, 0.86, 1, 0.89, 1, 0.91, 0],
    y: [0, 0, 0.12, -0.03, 0.64, -0.04, 0.68, 0, 0.8, -0.02, 1, 0], z: [0, 0, 0.12, -0.04, 0.9, -0.04, 1, 0], pitch: [0, 0, 0.12, 0.55, 0.62, 0.48, 0.68, 0.72, 0.8, 0.34, 0.87, 0.46, 1, 0], yaw: [0, 0, 0.12, -0.12, 0.9, -0.1, 1, 0], roll: [0, 0, 0.12, -0.6, 0.72, -0.56, 0.8, -0.1, 1, 0], nod: [0, 0, 0.14, 0.24, 0.7, 0.22, 1, 0], twist: [0, 0, 0.4, 0.22, 0.66, -0.16, 0.87, 0.12, 1, 0], lean: [0, 0, 0.4, 0.07, 0.66, -0.06, 1, 0],
    says: [[0.17, "gun-out"], [0.65, "gun-in"], [0.84, "gun-draw"], [0.91, "gun-shut"]],
  },
  // It breaks open, two shells fly over his shoulder, two go in, and it snaps shut with a jerk.
  shotgun: {
    other: [0, "fore", 0.2, "fore", 0.36, "chest", 0.43, "chest", 0.58, "breech", 0.68, "breech", 0.78, "fore"], out: 0.21, has: [0.4, 0.68], hinge: [0.07, 0, 0.19, 1.12, 0.24, 1, 0.77, 1, 0.86, 0],
    x: [0, 0, 0.14, -0.05, 0.8, -0.05, 1, 0], y: [0, 0, 0.14, -0.13, 0.78, -0.13, 0.86, -0.06, 1, 0], z: [0, 0, 0.14, 0.03, 0.8, 0.03, 1, 0], pitch: [0, 0, 0.14, 0.32, 0.76, 0.36, 0.86, -0.12, 1, 0], roll: [0, 0, 0.15, -0.2, 0.78, -0.2, 1, 0], lean: [0, 0, 0.2, -0.06, 0.78, 0, 0.88, 0.08, 1, 0], nod: [0, 0, 0.16, 0.32, 0.74, 0.3, 1, 0], twist: [0, 0, 0.36, 0.14, 0.6, -0.12, 1, 0],
    says: [[0.09, "gun-break"], [0.22, "gun-hollow"], [0.66, "gun-shells"], [0.85, "gun-snap"]],
  },
  rifle: {
    other: [0, "fore", 0.03, "fore", 0.12, "mag", 0.16, "mag", 0.24, "under", 0.36, "belt", 0.42, "belt", 0.53, "under", 0.6, "mag", 0.64, "mag", 0.73, "bolt", 0.92, "bolt", 1, "fore"], out: 0.18, has: [0.39, 0.6], lift: [0.73, 0, 0.77, 1, 0.87, 1, 0.91, 0], bolt: [0.77, 0, 0.81, 1, 0.83, 1, 0.87, 0],
    x: [0, 0, 0.12, -0.03, 0.92, -0.03, 1, 0], y: [0, 0, 0.12, -0.1, 0.58, -0.12, 0.62, -0.08, 0.92, -0.07, 1, 0], z: [0, 0, 0.12, 0.02, 1, 0], pitch: [0, 0, 0.12, 0.6, 0.57, 0.52, 0.62, 0.76, 0.74, 0.24, 0.81, 0.36, 0.88, 0.14, 1, 0], yaw: [0, 0, 0.12, -0.14, 0.9, -0.1, 1, 0], roll: [0, 0, 0.12, -0.55, 0.66, -0.5, 0.76, -0.2, 1, 0], nod: [0, 0, 0.14, 0.22, 0.9, 0.14, 1, 0], twist: [0, 0, 0.38, 0.24, 0.6, -0.2, 0.81, 0.1, 1, 0], lean: [0, 0, 0.38, 0.08, 0.6, -0.05, 1, 0],
    says: [[0.15, "gun-out"], [0.59, "gun-in"], [0.78, "gun-draw"], [0.87, "gun-shut"]],
  },
  // The empty one slips into his hand and is gone, the next one goes in without a sound, and once the bolt.
  carbine: {
    other: [0, "fore", 0.04, "fore", 0.14, "mag", 0.18, "mag", 0.26, "under", 0.39, "belt", 0.45, "belt", 0.57, "under", 0.65, "mag", 0.69, "mag", 0.79, "bolt", 0.92, "bolt", 1, "fore"], out: 0.2, has: [0.42, 0.65], bolt: [0.8, 0, 0.86, 1, 0.88, 1, 0.92, 0],
    x: [0, 0, 0.14, -0.03, 0.9, -0.03, 1, 0], y: [0, 0, 0.14, -0.09, 0.63, -0.1, 0.67, -0.07, 0.9, -0.06, 1, 0], z: [0, 0, 0.14, 0.02, 1, 0], pitch: [0, 0, 0.14, 0.5, 0.61, 0.44, 0.67, 0.62, 0.79, 0.26, 0.87, 0.36, 1, 0], yaw: [0, 0, 0.14, -0.14, 0.88, -0.1, 1, 0], roll: [0, 0, 0.14, -0.52, 0.7, -0.48, 0.8, -0.16, 1, 0], nod: [0, 0, 0.15, 0.22, 0.86, 0.16, 1, 0], twist: [0, 0, 0.4, 0.22, 0.65, -0.17, 0.86, 0.09, 1, 0], lean: [0, 0, 0.4, 0.06, 0.65, -0.05, 1, 0],
    says: [[0.18, "gun-out"], [0.64, "gun-in"], [0.82, "gun-draw"], [0.91, "gun-shut"]],
  },
  // The time between two shots of these two is their loading.
  crossbow: {
    other: [0, "fore", 0.16, "string", 0.46, "string", 0.6, "quiver", 0.66, "quiver", 0.84, "rail", 0.9, "rail", 1, "fore"], draw: [0.16, 0, 0.44, 1], has: [0.63, 0.88], says: [[0.18, "gun-string"], [0.45, "gun-latch"], [0.87, "gun-slip"]],
    x: [0, 0, 0.14, -0.03, 0.88, -0.03, 1, 0], y: [0, 0, 0.16, -0.24, 0.5, -0.17, 0.88, -0.14, 1, 0], z: [0, 0, 0.16, 0.06, 0.46, 0.02, 1, 0], pitch: [0, 0, 0.16, -0.62, 0.46, -0.3, 0.88, -0.1, 1, 0], lean: [0, 0, 0.18, 0.2, 0.45, -0.1, 0.6, 0.06, 1, 0], twist: [0, 0, 0.2, -0.3, 0.5, 0.1, 0.9, -0.1, 1, 0], nod: [0, 0, 0.15, 0.24, 0.88, 0.2, 1, 0],
  },
  zipgun: {
    other: [0, "fore", 0.22, "belt", 0.32, "belt", 0.56, "rear", 0.64, "off", 0.72, "rear", 0.78, "rear", 1, "fore"], has: [0.28, 0.6], says: [[0.08, "gun-fizz"], [0.56, "gun-slip"], [0.72, "gun-slap"]],
    x: [0, 0, 0.2, -0.06, 0.8, -0.06, 1, 0], y: [0, 0, 0.2, -0.12, 0.8, -0.12, 1, 0], z: [0, 0, 0.2, -0.16, 0.7, -0.16, 0.74, -0.12, 1, 0], pitch: [0, 0, 0.2, 0.35, 0.7, 0.3, 1, 0], nod: [0, 0, 0.2, 0.3, 0.8, 0.28, 1, 0], look: [0, 0, 0.2, 0.3, 0.8, 0.3, 1, 0],
  },
};
// It has jammed: he looks at it, hits it with his flat hand, once more, and shakes his head over it.
export const JAM = {
  long: 1.25, other: [0, "fore", 0.16, "off", 0.24, "side", 0.3, "off", 0.42, "off", 0.5, "side", 0.56, "off", 0.72, "side", 1, "side"], flat: [0.12, 0.68], says: [[0.23, "gun-slap"], [0.49, "gun-slap"]],
  x: [0, 0, 0.16, -0.05, 0.8, -0.05, 1, 0], y: [0, 0, 0.16, -0.12, 0.24, -0.15, 0.3, -0.11, 0.5, -0.16, 0.56, -0.11, 1, -0.1], z: [0, 0, 0.16, -0.06, 1, -0.04], yaw: [0, 0, 0.16, -0.3, 0.24, -0.36, 0.3, -0.28, 0.5, -0.38, 0.56, -0.28, 1, -0.2], pitch: [0, 0, 0.16, 0.25, 0.7, 0.3, 1, 0], roll: [0, 0, 0.16, -0.5, 0.5, -0.5, 0.62, 0.35, 0.8, 0.35, 1, 0], nod: [0, 0, 0.16, 0.34, 0.8, 0.34, 1, 0.1], look: [0, 0, 0.8, 0, 0.86, 0.16, 0.93, -0.16, 1, 0],
};

// ---------- arithmetic ----------
// The numbers of a stance, one after the other, so that two of them are mixed in one line.
export const C = Object.fromEntries(["x", "y", "z", "yaw", "pitch", "roll", "lean", "twist", "tilt", "nod", "look", "cant", "hips", "sink", "tx", "tz", "ox", "oz", "free", "loose", "mid"].map((k, i) => [k, i]));
const N = Object.keys(C).length, MOVED = ["x", "y", "z", "yaw", "pitch", "roll", "lean", "twist", "nod", "look"].map((k) => [k, C[k]]);
// What a line says at a moment.
export function at(l, u) {
  if (u <= l[0]) return l[1];
  let i = 2;
  while (i < l.length && l[i] < u) i += 2;
  return i >= l.length ? l[l.length - 1] : l[i - 1] + (l[i + 1] - l[i - 1]) * ease((u - l[i - 2]) / (l[i] - l[i - 2]));
}
// A way from place to place: written into to as from, where, and how far between both of them.
export function along(l, u, to) {
  let i = 2;
  while (i < l.length && l[i] < u) i += 2;
  if (u <= l[0]) { to.from = to.to = l[1]; to.u = 0; } else if (i >= l.length) { to.from = to.to = l[l.length - 1]; to.u = 0; } else { to.from = l[i - 1]; to.to = l[i + 1]; to.u = ease((u - l[i - 2]) / (l[i] - l[i - 2])); }
  return to;
}
// Where the first fist is for a stance that is measured from the end of the stock: that end stays at his shoulder, wherever the muzzle looks.
function fist(s, h, size) {
  if (!s.butt) return s.at;
  const [yaw, pitch] = s.to, a = (h.grip[0] - h.butt[0]) * size, d = (h.grip[1] - h.butt[1]) * size, c = Math.cos(pitch), n = sin(pitch), ahead = a * c + d * n;
  return [s.butt[0] + sin(yaw) * ahead, s.butt[1] + a * n - d * c, s.butt[2] + Math.cos(yaw) * ahead];
}
const FEET = [0.1, 0, -0.1, 0], made = new Map();
// All stances of a gun of this size. They are worked out once.
export function stances(k, size = 1) {
  const key = k + size.toFixed(3);
  let q = made.get(key);
  if (!q) {
    q = {};
    for (const [name, s] of Object.entries(STANCES[k])) q[name] = Float64Array.from([...fist(s, HOLD[k], size), ...s.to, ...(s.trunk || [0.05, 0, 0]), ...(s.head || [0, 0, 0]), s.hips || 0, s.sink || 0, ...(s.feet || FEET), s.free || 0, s.loose || 0, s.mid || 0]);
    made.set(key, q);
  }
  return q;
}
// Something that is pushed and comes back by itself, without ever swinging over: a push of p goes as far as p, and quick says how soon. Exact
// for every length of a picture.
export const push = (o, p, quick) => { o.v += p * quick * 2.71828; };
export function rest(o, quick, dt) { const e = exp(-quick * dt), t = (o.v + quick * o.x) * dt; o.x = (o.x + t) * e; o.v = (o.v - quick * t) * e; }
const spring = () => ({ x: 0, v: 0 }), soft = (v, to, k, dt) => v + (to - v) * (1 - exp(-k * dt));

// ---------- his clock ----------
// Everything that changes while he has guns, for one of them who shoot. q: the numbers of his stance right now, see C. parts: what moves on the gun. one, two: the ways of his first and of his other hand. heard: what
// is to be heard or seen now, whoever shows him empties it: "gun-in", "brass", "out".
export function createMoves() {
  const m = {
    // work: what his hands do right now adds to it, kicks: what the last shots add. His own eyes need both of them alone.
    k: "", size: 1, q: new Float64Array(N), work: new Float64Array(N), kicks: new Float64Array(N), up: 0, near: 0, run: 0, calm: 0, body: 0, t: 0, since: 99, shots: 0, climb: 0, heat: 0, dead: 0, hot: 0,
    parts: { slide: 0, bolt: 0, lift: 0, hinge: 0, draw: 1, mag: 1, round: 1, spin: 0 }, one: { from: "grip", to: "grip", u: 0 }, two: { from: "fore", to: "fore", u: 0 }, flat: 0, carries: 0, heard: [],
    back: spring(), rise: spring(), side: spring(), turn: spring(), twist: spring(), lean: spring(), nod: spring(), dip: spring(),
    // What he is at: nothing, "cycle", "load" or "jam". u: how far.
    does: "", u: 0, long: 1, wait: 0, empty: false,
  };
  const SPRINGS = [m.back, m.rise, m.side, m.turn, m.twist, m.lean, m.nod, m.dip], { q, parts, heard, work, kicks } = m;
  let was = 0;
  const begin = (does, long, wait = 0) => { Object.assign(m, { does, u: 0, long, wait }); was = -1; };
  const track = () => (m.does === "load" ? LOAD[m.k] : m.does === "jam" ? JAM : m.does === "cycle" ? CYCLE[m.k] : null);
  // Everything on the gun is where it belongs. Of an empty one the slide stays back, and a crossbow is not drawn.
  const whole = () => Object.assign(parts, { slide: m.empty && CYCLE[m.k]?.slide ? 1 : 0, bolt: 0, lift: 0, hinge: 0, draw: m.empty && LOAD[m.k]?.draw ? 0 : 1, mag: 1, round: m.empty && LOAD[m.k]?.draw ? 0 : 1 });
  return Object.assign(m, {
    // Another gun, or none. size: how large it is, see HOLD.
    take(k, size = 1) {
      m.size = size;
      if (k === m.k) return false;
      m.k = HOLD[k] ? k : "";
      m.does = ""; m.climb = m.heat = m.dead = 0; m.empty = false; m.since = 99;
      for (const o of SPRINGS) o.x = o.v = 0;
      whole();
      return true;
    },
    // It goes off. gap: so many seconds until it can go off again, last: that was the last one in it. aside: from -1 to 1, by chance.
    shot(gap = 1, last = false, aside = Math.random() * 2 - 1) {
      const o = KICK[m.k], c = CYCLE[m.k];
      if (!o) return;
      m.since = 0; m.shots++; m.up = 1; m.heat = min(1, m.heat + (m.k === "smg" || m.k === "minigun" ? 0.09 : 0.5)); m.empty = last;
      // In a burst it does not come all the way back, so every shot gives less.
      push(m.back, o.back, o.quick); push(m.rise, o.up * (0.85 + abs(aside) * 0.3), o.quick); push(m.side, o.side * aside, o.quick); push(m.turn, o.roll * aside, o.quick);
      push(m.twist, o.twist, o.slow); push(m.lean, -o.lean, o.slow); push(m.nod, o.nod, o.slow); push(m.dip, o.dip, o.slow);
      if (o.climb) m.climb = min(o.most, m.climb + o.climb);
      m.does = "";
      whole();
      if (!c) return;
      // The last one: what is done now is the loading, and not one more stroke of the bolt.
      if (last && LOAD[m.k]) { if (c.brass !== undefined && !c.wait) heard.push("brass"); return; }
      begin("cycle", min(c.long, max(0.05, (gap - c.wait) * 0.96)), c.wait);
    },
    // share: how far he is with loading, from 0 to 1, or nothing when he does not. Whatever he was at before is over then.
    load(share) {
      if (share === null || share === undefined) { if (m.does === "load") { m.does = ""; whole(); } return; }
      if (!LOAD[m.k]) return;
      if (m.does !== "load" || share < m.u - 0.02) { begin("load", 1); whole(); }
      m.u = share;
    },
    jam() { if (m.k) { begin("jam", JAM.long); m.up = 1; m.dead = 0; } },
    // His hands are needed elsewhere.
    drop() { m.does = ""; whole(); },
    busy: () => !!m.does && m.wait <= 0,
    // aim: he shoots, near: something is near, move, phase: his steps as in pose(), crouch, spin: how fast the barrels turn, from 0 to 1. dead: it has jammed and hangs
    // down. still: nothing shivers. empty: there is nothing in it.
    step(dt, { aim = false, near = false, move = 0, phase = 0, crouch = 0, spin = 0, dead = false, still = false, empty = m.empty } = {}) {
      if (!m.k) return m;
      if (m.empty !== empty) { m.empty = empty; if (!m.does) whole(); }
      const o = KICK[m.k], s = stances(m.k, m.size);
      m.t += dt; m.since += dt;
      // Up it goes fast, down again he takes his time.
      m.up = soft(m.up, aim || m.does === "jam" ? 1 : 0, aim ? 19 : 6.5, dt);
      m.near = soft(m.near, near || aim || m.does ? 1 : 0, near || aim ? 9 : 3.2, dt);
      m.run = soft(m.run, ease((move - 0.3) / 0.6) * (1 - crouch * 0.8), 9, dt);
      m.dead = soft(m.dead, dead && m.does !== "jam" ? 1 : 0, 6, dt);
      m.heat = max(0, m.heat - dt * 0.55);
      m.hot = soft(m.hot, spin, 12, dt);
      if (m.since > 0.16) m.climb = soft(m.climb, 0, 7, dt);
      for (const v of SPRINGS) rest(v, v === m.back || v === m.rise || v === m.side || v === m.turn ? o.quick : o.slow, dt);
      parts.spin += dt * (m.hot * 34 + 0);
      // ---------- how he stands ----------
      const run = m.run * (1 - m.up), near1 = m.near, up = m.up, { peace, ready, aim: aims } = s, runs = s.run;
      for (let i = 0; i < N; i++) { const a = peace[i] + (ready[i] - peace[i]) * near1, b = a + (runs[i] - a) * run; q[i] = b + (aims[i] - b) * up; }
      // At peace his trunk and his feet do what they like, see stand().
      m.body = max(near1, up, run * 0.6);
      // ---------- with his steps ----------
      const w = o.heavy, go = move * (1 - up * 0.72), beat = sin(phase), fall = abs(Math.cos(phase));
      q[C.x] += beat * 0.016 * w * go; q[C.y] += (fall - 0.5) * 0.026 * w * go; q[C.yaw] += beat * 0.1 * go * (w < 1.5 ? 1 : 0.5); q[C.roll] += sin(phase + 0.7) * 0.07 * w * go; q[C.pitch] += sin(phase * 2 + 0.6 * w) * 0.035 * w * go;
      // ---------- alive ----------
      const breath = sin(m.t * 1.7), calm = 1 - go;
      q[C.y] += breath * 0.004 * calm; q[C.pitch] += breath * 0.01 * calm * (1 - up * 0.7); q[C.yaw] += sin(m.t * 0.83 + 1) * 0.02 * calm * (1 - up * 0.8);
      // ---------- what his hands are at ----------
      if (m.wait > 0) m.wait -= dt;
      else if (m.does && m.does !== "load" && (m.u += dt / m.long) >= 1) { m.does = ""; whole(); }
      const c = m.wait > 0 ? null : track(), { u } = m;
      m.flat = m.carries = 0;
      work.fill(0); kicks.fill(0);
      if (c?.other) along(c.other, u, m.two); else { m.two.from = m.two.to = "fore"; m.two.u = 0; }
      if (c?.first) along(c.first, u, m.one); else { m.one.from = m.one.to = "grip"; m.one.u = 0; }
      if (c) {
        // What he loads in front of his body stays there when he walks.
        for (const [k, i] of MOVED) if (c[k]) q[i] += work[i] = at(c[k], u);
        if (c.slide) parts.slide = at(c.slide, u);
        if (c.bolt) parts.bolt = at(c.bolt, u);
        if (c.lift) parts.lift = at(c.lift, u);
        if (c.hinge) parts.hinge = at(c.hinge, u);
        if (c.draw) parts.draw = at(c.draw, u);
        if (c.open && m.empty) parts.slide = u < c.open ? 1 : 0;
        if (c.has) m.carries = u > c.has[0] && u < c.has[1] ? 1 : 0;
        if (c.out !== undefined) parts.mag = parts.round = u < c.out ? 1 : u < c.has[1] ? 0 : 1;
        else if (c.has && c.draw) parts.round = u < c.has[1] ? 0 : 1;
        if (c.flat) m.flat = u > c.flat[0] && u < c.flat[1] ? 1 : 0;
        if (c.out > was && c.out <= u) heard.push("out");
        if (c.brass > was && c.brass <= u) heard.push("brass");
        if (c.says) for (const [v, name] of c.says) if (v > was && v <= u) heard.push(name);
        was = u;
      }
      // With both hands at work nothing hangs free.
      if (c) { q[C.free] *= 1 - ease(u * 7) * (1 - ease((u - 0.9) * 10)); q[C.loose] = 0; q[C.mid] = 0; }
      // ---------- the kick ----------
      const shiver = still ? 0 : m.hot * (o.shiver || 0) + (m.since < 0.16 && o.climb ? 0.6 : 0), a = m.t * 61, b = m.t * 47;
      kicks[C.z] = -m.back.x; kicks[C.pitch] = m.rise.x + m.climb; kicks[C.yaw] = m.side.x + (m.climb ? sin(m.shots * 1.9) * 0.16 * m.climb : 0); kicks[C.roll] = m.turn.x;
      kicks[C.twist] = m.twist.x; kicks[C.lean] = m.lean.x; kicks[C.nod] = m.nod.x; kicks[C.sink] = m.dip.x;
      if (shiver) { kicks[C.x] += sin(a) * 0.006 * shiver; kicks[C.y] += sin(b + 1) * 0.007 * shiver; kicks[C.pitch] += sin(b) * 0.016 * shiver; kicks[C.yaw] += sin(a * 0.8 + 2) * 0.014 * shiver; kicks[C.twist] += sin(a * 0.7) * 0.02 * shiver; kicks[C.lean] += sin(b * 0.9) * 0.016 * shiver; kicks[C.nod] += sin(a + 2) * 0.014 * shiver; }
      for (let i = 0; i < N; i++) q[i] += kicks[i];
      // ---------- it has jammed ----------
      if (m.dead > 0.002) { const d = m.dead * (1 - up); q[C.x] += (0.25 - q[C.x]) * d; q[C.y] += (-0.52 - q[C.y]) * d; q[C.z] += (0.04 - q[C.z]) * d; q[C.yaw] += (0.05 - q[C.yaw]) * d; q[C.pitch] += (-1.15 - q[C.pitch]) * d; q[C.roll] += (0 - q[C.roll]) * d; q[C.free] = max(q[C.free], d); }
      return m;
    },
  });
}
// A moment after the last shot of several there is smoke at the muzzle.
export const smokes = (m) => m.since > 0.12 && m.since < 0.9 && m.heat > 0.3;
