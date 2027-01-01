// Where this browser keeps the game. The open link /sever/play/ is the same game as the one of the owner, always the version that is on
// the site right now, see open.js. But whoever plays there keeps his game under names of its own: also on the same phone nobody plays
// into the game of somebody else.
export const LINK = "/sever/play/", OPEN = (location.pathname + "/").startsWith(LINK);
const own = "mindcrafti.sever" + (OPEN ? ".play" : "");
// CLOUD: what this browser knows of the copy on the server, PAGE: which of its windows writes the game down, see cloud.js.
export const KEY = own + ".v3", LAST = own + ".v2", OLD = own + ".v1", BEFORE = own + ".before", CLOUD = own + ".cloud", PAGE = own + ".page", TRIP = OPEN ? "sever.play.go" : "sever.go";
