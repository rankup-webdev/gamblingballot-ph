// Lower bound of the 95% Wilson interval: 28 of 30 must not outrank 900 of 1000.
export function wilson(up, total) {
  if (!total) return 0;
  const z = 1.96, p = up / total, z2 = z * z;
  return (p + z2 / (2 * total) - z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / (1 + z2 / total);
}
export function rank(brands, tally, min) {
  const all = brands.map((b) => { const [up, total] = tally[b.id] ?? [0, 0]; return { b, up, total, score: wilson(up, total) }; });
  return {
    ranked: all.filter((x) => x.total >= min).sort((a, c) => c.score - a.score || c.total - a.total || a.b.name.localeCompare(c.b.name)),
    waiting: all.filter((x) => x.total < min).sort((a, c) => c.total - a.total || a.b.name.localeCompare(c.b.name)),
  };
}
