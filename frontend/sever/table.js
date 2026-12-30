// The table on which he puts his weapons together: only what the orders ask of it. The table itself is made in part TABLE, whose
// file takes the place of this one.
// How often he has to do it himself before the gunsmith can: the home made gun always stays with him.
export const TIMES = { pistol: 2, shotgun: 2, rifle: 2, crossbow: 2, smg: 2, minigun: 1 };
export const learned = (s, k) => !TIMES[k] || (s.hands?.[k] || 0) >= TIMES[k];
