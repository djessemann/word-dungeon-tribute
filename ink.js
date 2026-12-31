// weathered pen lines, made in code. same seed, same line, so nothing shimmers
const rng = seed => { let s = (seed * 2654435761 % 2147483647) || 7; s = Math.abs(s); return () => (s = s * 16807 % 2147483647) / 2147483647; };
const n1 = v => Math.round(v * 10) / 10;
// one stroke as a filled shape: wanders a little, swells and thins, blunt ends
function inkLine(x0, y0, x1, y1, w, seed, wob = .7) {
  const r = rng(seed), len = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / len, uy = (y1 - y0) / len, n = Math.max(2, Math.round(len / 6));
  const a = [], b = []; let off = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n * len; off = off * .7 + (r() - .5) * wob;
    const nick = r() < .06 ? .45 : 1, h = w / 2 * (.72 + r() * .55) * (i === 0 || i === n ? .7 : 1), h2 = h * nick;
    a.push([x0 + ux * t - uy * (off + h), y0 + uy * t + ux * (off + h)]); b.push([x0 + ux * t - uy * (off - h2), y0 + uy * t + ux * (off - h2)]);
  }
  return "M" + [...a, ...b.reverse()].map(p => n1(p[0]) + " " + n1(p[1])).join("L") + "z";
}
// a solid block with worn edges
function inkBlock(x, y, w, h, seed, amp = 1) {
  const r = rng(seed), p = [], j = () => (r() - .5) * 2 * amp, side = (x0, y0, x1, y1) => { const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 6)); for (let i = 0; i < n; i++) p.push([x0 + (x1 - x0) * i / n + j(), y0 + (y1 - y0) * i / n + j()]); };
  side(x, y, x + w, y); side(x + w, y, x + w, y + h); side(x + w, y + h, x, y + h); side(x, y + h, x, y);
  return "M" + p.map(q => n1(q[0]) + " " + n1(q[1])).join("L") + "z";
}
const inkFrame = (x, y, w, h, t, s, o = 1.4) => inkLine(x - o, y, x + w + o, y, t, s) + inkLine(x + w, y - o, x + w, y + h + o, t, s + 1) + inkLine(x + w + o, y + h, x - o, y + h, t, s + 2) + inkLine(x, y + h + o, x, y - o, t, s + 3);
// little flecks where the ink did not take
function flecks(x, y, w, h, n, seed) {
  const r = rng(seed); let d = "";
  for (let i = 0; i < n; i++) { const e = r() < .7, px = x + (e && r() < .5 ? (r() < .5 ? r() * 6 : w - r() * 6) : r() * w), py = y + (e ? (r() < .5 ? r() * 5 : h - r() * 5) : r() * h), s = .4 + r() * 1.1; d += `M${n1(px)} ${n1(py - s)}l${n1(s * 1.3)} ${n1(s * .8)}l${n1(-s * .9)} ${n1(s)}l${n1(-s * 1.1)} ${n1(-s * .9)}z`; }
  return d;
}
// the same lines as css backgrounds, for buttons, keys and rules
{
  const INK = "#111", RED = "#E8261C", root = document.documentElement.style;
  const uri = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${body}</svg>`)}")`;
  const open = (w, h, t, s, fill = "#fff") => uri(w, h, `<path fill="${fill}" d="${inkBlock(2, 2, w - 4, h - 4, s, .4)}"/><path fill="${INK}" d="${inkFrame(2.2, 2.2, w - 4.4, h - 4.4, t, s, .8)}"/>`);
  const solid = (w, h, c, s, f) => uri(w, h, `<path fill="${c}" d="${inkBlock(2, 2, w - 4, h - 4, s, 1.1)}"/><path fill="#EFEFEA" d="${flecks(2, 2, w - 4, h - 4, f, s)}"/>`);
  for (let i = 0; i < 5; i++) root.setProperty("--key" + i, open(34, 46, 1.7, 40 + i * 9));
  root.setProperty("--keyx", solid(34, 46, INK, 3, 5)); root.setProperty("--big", open(56, 46, 1.7, 77)); root.setProperty("--bigx", solid(56, 46, INK, 5, 9));
  root.setProperty("--btn", solid(340, 56, INK, 21, 60)); root.setProperty("--btno", open(340, 56, 2.6, 31)); root.setProperty("--btnr", solid(340, 56, RED, 23, 60));
  root.setProperty("--tab", open(66, 46, 2.4, 61, "#EFEFEA")); root.setProperty("--frame", open(350, 320, 3, 91)); root.setProperty("--mon", open(76, 96, 2.4, 51));
  root.setProperty("--rule", uri(400, 6, `<path fill="${INK}" d="${inkLine(1, 3, 399, 3, 2.6, 71)}"/>`)); root.setProperty("--rule2", uri(400, 6, `<path fill="${INK}" d="${inkLine(1, 3, 399, 3, 2.4, 113)}"/>`));
  root.setProperty("--slash", uri(16, 16, `<path fill="${INK}" d="${inkLine(1, 14, 15, 2, 1.7, 9)}"/>`)); root.setProperty("--slashr", uri(16, 16, `<path fill="${RED}" d="${inkLine(1, 14, 15, 2, 1.7, 9)}"/>`));
}
