// The boxes of boxes.js as models: in the grass, and small, as the picture over the window of what lies in them.
import { Batch } from "./batch.js";
import { BOXES, KINDS } from "./boxes.js";
import { MORE, unpack } from "./models.js";

export const strongbox = (kind) => { const b = new Batch(); b.at(0, 0); BOXES[kind].draw(b); return unpack(b, [Infinity], 1 + KINDS.indexOf(kind)); };
for (const kind of KINDS) MORE["box-" + kind] = () => ({ mesh: (at) => { const m = strongbox(kind); at?.add(m); return m; } });
