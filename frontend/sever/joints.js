// How somebody in the fog holds himself: the ten joints that count, body, head, and both halves of arms and legs. What a pose wants is written down here,
// and the body follows softly. 0 is the side with x < 0, as in arms and legs of his rig. Who uses it: chaseview.js and tumble.js.
export const TORSO = 0, HEAD = 1, UP0 = 2, LOW0 = 3, UP1 = 4, LOW1 = 5, THIGH0 = 6, SHIN0 = 7, THIGH1 = 8, SHIN1 = 9;
const want = new Float32Array(30), jointsOf = (r) => [r.torso, r.head, r.arms[0].up, r.arms[0].low, r.arms[1].up, r.arms[1].low, r.legs[0].up, r.legs[0].low, r.legs[1].up, r.legs[1].low];
export const J = (i, x, y = 0, z = 0) => { want[i * 3] = x; want[i * 3 + 1] = y; want[i * 3 + 2] = z; };
// b: { r: his bones }, k: how much of the way he goes in this picture, from 0 to 1.
export function follow(b, k) { b.j ||= jointsOf(b.r); b.j.forEach((o, i) => { const q = o.rotation, n = i * 3; o.rotation.set(q.x + (want[n] - q.x) * k, q.y + (want[n + 1] - q.y) * k, q.z + (want[n + 2] - q.z) * k); }); }
