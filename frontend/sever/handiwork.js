// Stand-in until the real one comes from the branch claude/sever-i-hands: he builds with his own hands, seen through his eyes.
export function createHandiwork() { return { on: false, open(id, level, { done }) { done(1); }, close() {}, tick() {} }; }
