// An explicit zero is assessed; an absent value is not.
export function assessedSkills(board, mastery, query = "") {
  const q = String(query).trim().toLocaleLowerCase();
  const values = mastery && typeof mastery === "object" ? mastery : {};
  return (board?.nodes || []).filter(node =>
    node.kind === "skill" && !node.archived &&
    Object.hasOwn(values, node.id) && Number.isFinite(values[node.id]) &&
    (!q || [node.title, node.de, node.description].join(" ").toLocaleLowerCase().includes(q))
  ).sort((a, b) => a.x - b.x || a.y - b.y || a.title.localeCompare(b.title, "ru"));
}
