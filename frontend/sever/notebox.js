// Spoken notes wait here until the server has them, see note.js. Every note is put away first and sent then, so nothing of it is lost when
// there is no net, when the page goes away in the middle, or when the answer does not arrive. Then it is sent again, and the server
// knows that it is the same one. At most ten wait, the oldest goes.
const MOST = 10, FIRST = 15000, LAST = 300000;

// A shelf of the browser. Where it has none, as in a private window, the notes stay in the memory of this page.
function shelf(name, idb) {
  const notes = new Map();
  let base = null;
  const open = () => (base ??= new Promise((yes, no) => {
    const q = idb.open(name, 1);
    q.onupgradeneeded = () => q.result.createObjectStore("notes", { keyPath: "id" });
    q.onsuccess = () => yes(q.result);
    q.onerror = q.onblocked = () => no(q.error);
  }));
  const ask = async (way, f) => {
    const db = await open();
    return new Promise((yes, no) => { const t = db.transaction("notes", way), q = f(t.objectStore("notes")); t.oncomplete = () => yes(q?.result); t.onerror = t.onabort = () => no(t.error); });
  };
  const or = (f, g) => async (...a) => { if (idb) try { return await f(...a); } catch { base = null; } return g(...a); };
  return {
    all: async () => { let kept = []; if (idb) try { kept = (await ask("readonly", (o) => o.getAll())) || []; } catch { base = null; } return [...kept, ...notes.values()].sort((a, b) => a.at - b.at); },
    put: or((v) => ask("readwrite", (o) => o.put(v)), (v) => void notes.set(v.id, v)),
    drop: async (id) => { notes.delete(id); if (idb) try { await ask("readwrite", (o) => o.delete(id)); } catch { base = null; } },
  };
}

const store = () => { try { return globalThis.indexedDB; } catch { return null; } };
// send(note): true, it is there. false: it will never be taken. Whatever it throws: later again.
// tell(n, sent): so many are waiting, sent: one has just arrived. signal: the sign has been taken away, and with it this box.
export function createBox({ send, name, tell = () => {}, idb = store(), first = FIRST, signal }) {
  const at = shelf(name, idb);
  let busy = null, timer = 0, pause = first;
  async function run() {
    clearTimeout(timer);
    while (!signal?.aborted) {
      const [note] = await at.all();
      if (!note) { pause = first; return void tell(0, false); }
      let sent;
      try { sent = await send(note); } catch {
        // No net, or the server is being started anew. Every time it waits a little longer.
        tell((await at.all()).length, false);
        if (!signal?.aborted) timer = setTimeout(flush, pause);
        pause = Math.min(LAST, pause * 2);
        return;
      }
      await at.drop(note.id);
      pause = first;
      tell((await at.all()).length, sent !== false);
    }
  }
  const flush = () => (busy ??= run().catch(() => {}).finally(() => (busy = null)));
  const soon = () => { pause = first; return flush(); };
  addEventListener("online", soon, { signal });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) soon(); }, { signal });
  signal?.addEventListener("abort", () => clearTimeout(timer));
  return {
    flush: soon,
    // Resolves as soon as it is put away: from then on it cannot be lost any more.
    async add(note) {
      await at.put(note);
      for (const old of (await at.all()).slice(0, -MOST)) await at.drop(old.id);
      // The one that is being sent right now may have been the last in the box.
      Promise.resolve(busy).then(soon);
    },
    waiting: async () => (await at.all()).length,
  };
}
