{
const $ = s => document.getElementById(s);
const S = 40;                                   // size of one square in map units

// ---- drawings live in art.js. each becomes a symbol so it can be reused cheaply ----
document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(ART).map(([n, [paper, ink]]) => { const v = n.startsWith("boss") ? 224 : 108; return `<symbol id="i-${n}" viewBox="0 0 ${v} ${v}"><path d="${paper}" fill="#fff"/><path d="${ink}" fill="currentColor" fill-rule="evenodd"/></symbol>`; }).join("")}</svg>`);
const pic = (n, px) => `<svg class="gl" width="${px}" height="${px}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const put1 = (n, x, y, w, c = "") => `<use href="#i-${n}" x="${n1(x)}" y="${n1(y)}" width="${w}" height="${w}" ${c}/>`;
const caps = t => t.toUpperCase();

// ---- state ----
let words = null, hist = [], typed = "", sel = null, dir = 0, fight = null, shown = null, view = null, whole = false, scr = "home", from = "home", note = "", busy = 0;
const g = () => hist.at(-1);
const KEY = "word-dungeon";
const pack = () => ({ v: 1, hist, typed, sel, dir, fight, scr });
const save = () => { try { hist.length && scr !== "over" ? localStorage.setItem(KEY, JSON.stringify(pack())) : localStorage.removeItem(KEY); } catch {} };
const load = d => { if (d?.v !== 1 || !d.hist?.length) return; ({ hist, typed, sel, dir, fight } = d); shown = fight ? fight.mon : g().mon; };

// lay the typed letters from the chosen square. letters already on the map are used or stepped over
function lay(start = sel, d = dir, text = typed) {
  let [r, c] = rc(start); const placed = [], step = () => { r += d; c += 1 - d; };
  const ok = () => inside(r, c) && isSquare(id(r, c)), have = () => ok() && letterAt(g(), id(r, c));
  let n = 0;
  for (const ch of text) {
    while (have() && have() !== ch) step();
    if (!ok() || (!have() && !canWrite(id(r, c)))) break;
    if (!have()) placed.push([id(r, c), ch]);
    n++; step();
  }
  return { placed, n, next: ok() && (have() || canWrite(id(r, c))) ? id(r, c) : null };
}
const reach = (i, d) => { let [r, c] = rc(i), n = 0; const go = s => { let a = r, b = c; while (inside(a += s * d, b += s * (1 - d)) && isSquare(id(a, b)) && n < 20) n++; }; go(1); go(-1); return n; };
const live = i => { const rm = roomOf(i), s = g(); return rm > 8 ? s.star.includes(rm) : rm === s.room; };

const WHY = {
  none: "tap a square, then type", short: "too short", touch: "it has to touch your path", used: "you already used that word",
  sealed: "that room is sealed", key: "you need that letter as a key", t: "no other t in this room", swords: "get both swords first" };
const TIP = { k: "key: write a letter to take it", d: "door: needs a matching key", "*": "star door: opens a side room", g: "gem: needs a new letter", s: "sword: write on it", c: "chest: use its letter in a word" };

// ---- motion ----
// the map is redrawn often, so each letter remembers when it started moving and picks up where it was
const moving = new Map(), ghosts = []; let landed = false, lit = null, lastScore = null, lastKeys = null, lastDir = null;
const move = (i, cls, delay = 0) => moving.set(i, { cls, t: performance.now() + delay });
const motion = i => { const m = moving.get(i); if (!m) return ""; const d = m.t - performance.now(); if (d < -500) { moving.delete(i); return ""; } return `class="${m.cls}" style="animation-delay:${Math.round(d)}ms"`; };
const rubOut = (i, ch, look) => { ghosts.push({ i, ch, look, t: performance.now() }); moving.delete(i); };
const calm = () => { moving.clear(); ghosts.length = 0; lastScore = lastKeys = null; };
const press = b => { b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 110); };   // quick taps still show

// ---- map drawing ----
// everything that never changes is inked once per room: floor, hairline grid, walls, crosshatched rock
const ROOM = {};
{
  const sq = (r, c) => inside(r, c) && isSquare(id(r, c)), isDoor = (r, c) => !!doorAt(id(r, c));
  for (let i = 0; i < H * W; i++) if (isSquare(i)) (ROOM[roomOf(i)] ??= { squares: [] }).squares.push(i);
  for (const [k, room] of Object.entries(ROOM)) {
    const seed = +k * 1000, r = rng(seed + 5), has = new Set(room.squares), edge = { h: {}, v: {} }, thin = { h: {}, v: {} };
    let floor = "", shade = "", hatch = "", specks = ""; const strokes = [];
    const mark = (o, a, b) => (o[a] ??= []).push(b);
    // a woven bundle of short strokes on the rock side of an edge
    const bundle = (x, y, nx, ny, flip) => {
      const a = Math.atan2(ny, nx) + (flip ? .75 : -.75), px = -Math.sin(a), py = Math.cos(a), n = 5;
      for (let j = 0; j < n; j++) {
        const o = (j - (n - 1) / 2) * 3.500 + (r() - .5) * .7, s = 1.500 + r(), l = 11 + r() * 5, x0 = x + px * o + Math.cos(a) * s, y0 = y + py * o + Math.sin(a) * s, x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l;
        if (sq(Math.floor(y1 / S), Math.floor(x1 / S)) || sq(Math.floor((y0 + y1) / 2 / S), Math.floor((x0 + x1) / 2 / S))) continue;
        // stop short of any stroke already there, so bundles weave instead of crossing
        let cut = 1; const dx = x1 - x0, dy = y1 - y0;
        for (const [ax, ay, bx, by] of strokes) {
          if (Math.abs(ax - x0) > 34 || Math.abs(ay - y0) > 34) continue;
          const ex = bx - ax, ey = by - ay, det = dx * ey - dy * ex; if (Math.abs(det) < 1e-6) continue;
          const u = ((ax - x0) * ey - (ay - y0) * ex) / det, v = ((ax - x0) * dy - (ay - y0) * dx) / det;
          if (u > -.12 && u < cut && v > -.12 && v < 1.120) cut = u - 1.300 / l;
        }
        if (cut * l < 3) continue;
        const s0 = [x0, y0, x0 + dx * cut, y0 + dy * cut]; strokes.push(s0);
        hatch += `M${n1(s0[0])} ${n1(s0[1])}L${n1(s0[2])} ${n1(s0[3])}`;
      }
    };
    for (const i of room.squares) {
      const [y, x] = rc(i), X = x * S, Y = y * S, door = isDoor(y, x);
      if (!door) floor += `M${X} ${Y}h${S}v${S}h${-S}z`;
      for (const [dy, dx] of NB) {
        const out = !sq(y + dy, x + dx), ex = X + (dx > 0 ? S : 0), ey = Y + (dy > 0 ? S : 0);
        if (out) {
          if (!door) dy ? mark(edge.h, ey, x) : mark(edge.v, ex, y);
          if (!door && dy < 0) shade += `M${X} ${Y}h${S}v5h${-S}z`; if (!door && dx < 0) shade += `M${X} ${Y}h5v${S}h-5z`;
          for (let t = 0; t < 4; t++) bundle(dy ? X + 5 + t * 10 + (r() - .5) * 2 : ex, dy ? ey : Y + 5 + t * 10 + (r() - .5) * 2, dx, dy, t % 2);
          if (r() < .4) { const u = r() * S, v = 17 + r() * 7, qx = dy ? X + u : ex + dx * v, qy = dy ? ey + dy * v : Y + u; if (!sq(Math.floor(qy / S), Math.floor(qx / S))) specks += `M${n1(qx)} ${n1(qy)}l${n1(1 + r() * 2)} ${n1(-1 - r())}l${n1(1 + r())} ${n1(1 + r() * 1.5)}l${n1(-1.500 - r())} ${n1(1 + r())}z`; }
        } else if (!door && has.has(id(y + dy, x + dx)) && !isDoor(y + dy, x + dx) && (dy > 0 || dx > 0)) dy ? mark(thin.h, ey, x) : mark(thin.v, ex, y);
      }
    }
    // join neighbouring edges into one long pen stroke
    const runs = (o, fn) => { for (const [a, l] of Object.entries(o)) { l.sort((p, q) => p - q); let s0 = l[0], p = l[0]; for (const q of [...l.slice(1), 1e9]) { if (q > p + 1) { fn(+a, s0 * S, (p + 1) * S); s0 = q; } p = q; } } };
    let wall = "", grid = "", n = 0;
    runs(edge.h, (y, a, b) => wall += inkLine(a - 1.800, y, b + 1.800, y, 3.900, seed + ++n, 1.100)); runs(edge.v, (x, a, b) => wall += inkLine(x, a - 1.800, x, b + 1.800, 3.900, seed + ++n, 1.100));
    const hair = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l; let t = 2 + r() * 3; while (t < l - 5) { const e = Math.min(l - 2, t + 22 + r() * 60), m = (t + e) / 2, w = (r() - .5) * 2.200; grid += `M${n1(x0 + ux * t)} ${n1(y0 + uy * t)}Q${n1(x0 + ux * m - uy * w)} ${n1(y0 + uy * m + ux * w)} ${n1(x0 + ux * e)} ${n1(y0 + uy * e)}`; t = e + 2 + r() * 4; } };
    runs(thin.h, (y, a, b) => hair(a, y, b, y)); runs(thin.v, (x, a, b) => hair(x, a, x, b));
    Object.assign(room, { floor, shade, hatch, specks, wall, grid });
  }
}
const baseMarkup = (live, plain, wet = []) => Object.entries(ROOM).map(([k, m]) => { const on = live(m.squares[0]); return `<g class="${on ? "on" : "off"}${wet.includes(k) ? " wet" : ""}">${on ? `<path d="${m.floor}" fill="#fff"/><path d="${m.shade}" fill="#111" opacity=".16"/>` : ""}${plain ? "" : `<path d="${m.hatch}" fill="none" stroke="currentColor" stroke-width="1.400" stroke-linecap="round"/><path d="${m.specks}" fill="none" stroke="currentColor" stroke-width="1"/>`}<path d="${m.grid}" fill="none" stroke="currentColor" stroke-width=".9" stroke-linecap="round" opacity="${on ? .55 : .8}"/><path d="${m.wall}" fill="currentColor"/></g>`; }).join("");
// letters and things standing on the map
function topMarkup(s, live, put = {}) {
  let t = "";
  for (let i = 0; i < H * W; i++) {
    if (!isSquare(i)) continue;
    const [r, c] = rc(i), x = c * S, y = r * S, k = tile(i), on = live(i) || (k === "*" && s.room >= 4), got = s.path[i], ch = got || put[i], pr = s.printed[i], chest = "JEWLD".includes(k);
    if (k === "M" || k === "b" || k === "B") continue;
    const red = got && s.scored[i], pend = !got && put[i], cls = `class="${on ? "on" : "off"}"`;
    const word = (l, size, dy, fill) => `<text x="${x + S / 2}" y="${y + dy}" font-size="${l === "q" ? size * .8 : size}" text-anchor="middle" fill="${fill}">${caps(l)}</text>`;
    if (!ch) {
      if (chest) t += `<g ${cls}>${put1("chest", x - 1.500, y - 2, 43)}${word(pr, 21, 34.500, "currentColor")}</g>`;
      else if (k === "d" || k === "*") t += `<g ${cls}>${put1(k === "d" ? "door" : "star", x - 3, y - 3.500, 46)}</g>`;
      else if (k !== ".") t += `<g ${cls}>${put1({ k: "key", g: "gem", s: "sword" }[k], x + (k === "k" ? 7 : 3.500), y + (k === "k" ? 7 : 3.500), k === "k" ? 26 : 33)}</g>`;
      continue;
    }
    t += `<g${pend ? " data-p" : ""} ${motion(i)}>` + (pend || red ? `<path d="${inkBlock(x + 1.500, y + 1.500, S - 3, S - 3, i + 3, 1.100)}" fill="${pend ? "var(--ink)" : "var(--red)"}"/><path d="${flecks(x + 2, y + 2, S - 4, S - 4, 7, i + 9)}" fill="#fff"/>` : "") + word(ch, 31, 30.500, pend || red ? "#fff" : "var(--ink)") + `</g>`;
  }
  const z = .580, bx = 19 * S + 20 - 62 * z, by = 30 * S + 20 - 42 * z;
  return t + `<g class="${live(id(30, 17)) || s.won ? "on" : "off"}">${put1(s.won ? "bossx" : "boss", bx, by, n1(224 * z))}</g><text x="${19 * S + 20}" y="${30 * S + 28.500}" font-size="25" text-anchor="middle" fill="${s.won ? "var(--red)" : "#fff"}">T</text>`;
}
let baseKey = "";
function drawMap() {
  const s = g(), l = sel == null ? null : lay(), put = l ? Object.fromEntries(l.placed) : {}, k = s.room + ":" + s.star;
  if (k !== baseKey) {
    const now = Object.keys(ROOM).filter(r => live(ROOM[r].squares[0]));
    $("base").innerHTML = baseMarkup(live, false, lit ? now.filter(r => !lit.includes(r)) : []); baseKey = k; lit = now;
  }
  let m = topMarkup(s, live, put);
  if (l && !fight) {
    const i = l.next ?? (typed ? null : sel);
    if (i != null) {
      const [r, c] = rc(i), x = c * S, y = r * S;
      m += `<g class="cur${landed ? " land" : ""}" fill="var(--red)"><path d="${inkFrame(x + 2, y + 2, S - 4, S - 4, 4, i + 500, 1.800)}"/><path d="${dir ? `M${x + 11} ${y + S + 4}l9 1 9-.6-8.400 9.600z` : `M${x + S + 4} ${y + 11}l1 9-.6 9 9.600-8.400z`}"/></g>`;
    }
  }
  const now = performance.now(); while (ghosts.length && now - ghosts[0].t > 400) ghosts.shift();
  for (const { i, ch, look, t } of ghosts) {
    const [r, c] = rc(i), x = c * S, y = r * S;
    m += `<g class="rubbed" style="animation-delay:${Math.round(t - now)}ms">${look ? `<path d="${inkBlock(x + 1.5, y + 1.5, S - 3, S - 3, i + 3, 1.1)}" fill="${look}"/>` : ""}<text x="${x + S / 2}" y="${y + 30.5}" font-size="${ch === "q" ? 25 : 31}" text-anchor="middle" fill="${look ? "#fff" : "var(--ink)"}">${caps(ch)}</text></g>`;
  }
  $("top").innerHTML = m; landed = false;
}

// ---- camera ----
const size = () => { const e = $("map"); return [e.clientWidth || 1, e.clientHeight || 1]; };
function fitBox(squares, pad, most = Math.min(innerWidth, innerHeight) >= 600 ? 92 : 54) {   // tablets get bigger squares
  const p = squares.map(rc), r0 = Math.min(...p.map(q => q[0])) - pad, r1 = Math.max(...p.map(q => q[0])) + 1 + pad, c0 = Math.min(...p.map(q => q[1])) - pad, c1 = Math.max(...p.map(q => q[1])) + 1 + pad;
  const [w, h] = size(), k = Math.min(w / (c1 - c0), h / (r1 - r0), most);
  return { k, x: (c0 + c1) / 2, y: (r0 + r1) / 2 };           // k = pixels per square, x y = centre in squares
}
const allSquares = [...Array(H * W).keys()].filter(isSquare);
function target() {
  if (whole) return fitBox(allSquares, .4);
  const s = g(), sq = allSquares.filter(i => roomOf(i) === s.room || (s.room === 4 && roomOf(i) === 9 && s.star.includes(9)) || (s.room === 8 && roomOf(i) === 10 && s.star.includes(10)));
  return fitBox(sq, .75);
}
function setView(v) {
  view = v; const [w, h] = size(), u = S / v.k;
  $("svg").setAttribute("viewBox", `${v.x * S - w * u / 2} ${v.y * S - h * u / 2} ${w * u} ${h * u}`);
}
let flying = 0;
function fly(to, ms = 420) {
  cancelAnimationFrame(flying);
  if (!view || matchMedia("(prefers-reduced-motion:reduce)").matches) return setView(to);
  const a = view, t0 = performance.now();
  (function step(t) {
    const p = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - p) ** 3;
    setView({ k: a.k * (to.k / a.k) ** e, x: a.x + (to.x - a.x) * e, y: a.y + (to.y - a.y) * e });
    if (p < 1) flying = requestAnimationFrame(step);
  })(t0);
}
// keep the typing square on screen
function follow() {
  const i = lay().next; if (i == null || !view) return;
  const [r, c] = rc(i), [w, h] = size(), hw = w / view.k / 2, hh = h / view.k / 2, v = { ...view };
  if (c < v.x - hw + .3) v.x = c + hw - .5; if (c + 1 > v.x + hw - .3) v.x = c + 1.500 - hw;
  if (r < v.y - hh + .3) v.y = r + hh - .5; if (r + 1 > v.y + hh - .3) v.y = r + 1.500 - hh;
  if (v.x !== view.x || v.y !== view.y) fly(v, 200);
}

// ---- the rest of the game screen ----
function drawMons(can = [], ow = -1) {
  $("mons").innerHTML = MONSTERS.map(([n], m) => {
    const k = shown[m], d = k === n.length;
    return `<button data-m="${m}" class="${d ? "dead" : ""} ${can.includes(m) ? "can" : ""} ${ow === m ? "ow" : ""}" ${can.includes(m) ? "" : "tabindex=-1"} aria-label="${n}, ${k} of ${n.length} letters hit">${pic(d ? n + "x" : n, 62)}<span>${[...caps(n)].map((c, i) => `<b class="${i < k ? (ow === m && i === k - 1 ? "x cut" : "x") : i === k ? "n" : ""}">${c}</b>`).join("")}</span></button>`;
  }).join("");
}
function drawTop() {
  const s = g();
  $("keys").innerHTML = s.keys.map((k, i) => `<span${lastKeys != null && i >= lastKeys ? ` class="stamp"` : ""}>${pic("key", 30)}${caps(k)}</span>`).join("");
  $("keys").className = s.keys.length > 2 ? "many" : "";
  const p = score({ ...s, mon: shown }); $("score").textContent = p || "";
  if (lastScore != null && p > lastScore) { const e = $("score"); e.classList.remove("up"); void e.offsetWidth; e.classList.add("up"); }
  lastScore = p; lastKeys = s.keys.length;
}
function tryNow() { return sel == null || !typed ? { err: "none" } : lay().n < typed.length ? { err: "sealed" } : tryWord(g(), lay().placed, dir, words || new Set()); }
function drawLine() {
  const say = $("say"), t = sel == null ? null : tryNow();
  let text = note, cls = note ? "no" : "";
  if (!note && typed && sel != null) {
    const p = lay().placed; text = p.length ? line(g(), p[0][0], dir, Object.fromEntries(p)).word : typed; cls = t.next ? "w ok" : "w";
  } else if (!note && sel != null) { const k = tile(sel); text = g().path[sel] ? "" : k === "M" ? (g().swords < 2 ? WHY.swords : "boss: finish a word on its t") : TIP["JEWLD".includes(k) ? "c" : k] || ""; }
  else if (!note) text = g().won ? "" : WHY.none;
  say.className = cls; say.textContent = cls.startsWith("w") ? caps(text) : text;
  $("enter").className = "big" + (t?.next ? " go" : "");
  $("undo").disabled = hist.length < 2; if (dir !== lastDir) { $("turn").innerHTML = pic(dir ? "down" : "across", 30); $("turn").className = lastDir == null ? "" : dir ? "cw" : "ccw"; lastDir = dir; }
}
function draw() { drawMap(); drawLine(); save(); }
function drawAll() {
  if (fight && $("kb").offsetHeight) $("pick").style.height = $("kb").offsetHeight + $("line").offsetHeight + "px";   // no jump
  $("game").classList.toggle("fight", !!fight);
  $("all").textContent = whole ? "room" : "map";
  drawTop(); drawMons(fight ? hittable(fight.mon, fight.left) : []);
  if (fight) { let l = fight.left; $("left").innerHTML = [...fight.word].map(c => { const i = l.indexOf(c); if (i < 0) return `<i class="u">${caps(c)}</i>`; l = l.slice(0, i) + l.slice(i + 1); return `<i>${caps(c)}</i>`; }).join(""); }
  draw();
}

// ---- playing ----
function pick(i) {
  if (fight || busy) return;
  note = "";
  if (i === sel) return turn();
  sel = i; landed = true; const a = reach(i, 0), b = reach(i, 1);
  if (!typed && !a !== !b) dir = a ? 0 : 1;
  draw();
}
function turn() { if (sel == null || fight) return; dir = 1 - dir; note = ""; draw(); follow(); }
function type(ch) {
  if (fight || busy) return;
  note = "";
  if (sel == null) { note = WHY.none; return drawLine(); }
  const had = lay().placed.length; typed += ch;
  if (lay().n < typed.length) { typed = typed.slice(0, -1); note = "no room there"; }
  else { const p = lay().placed; if (p.length > had) move(p.at(-1)[0], "stamp"); }
  draw(); follow();
}
function rub() { if (!typed || fight) return; const was = lay().placed; typed = typed.slice(0, -1); for (const [i, ch] of was.slice(lay().placed.length)) rubOut(i, ch, "var(--ink)"); note = ""; draw(); follow(); }
const wait = ms => new Promise(r => setTimeout(r, ms));
async function enter() {
  if (fight || busy) return;
  if (!words) { note = "loading the dictionary"; return drawLine(); }
  const t = tryNow();
  if (t.err) { note = t.err === "word" ? `“${t.word}” isn’t a word` : t.err === "used" ? `“${t.word}” is used up` : WHY[t.err]; $("say").className = ""; void $("say").offsetWidth; for (const e of $("top").querySelectorAll("[data-p]")) { e.removeAttribute("class"); void e.getBoundingClientRect(); e.removeAttribute("style"); e.setAttribute("class", "no"); } return drawLine(); }
  busy = 1;
  const n = t.next, moved = n.room !== g().room, star = n.star.length !== g().star.length, last = lay().placed.at(-1)[0];
  lay().placed.forEach(([i], k) => move(i, "pop", k * 45));
  const hits = onlyWay(n.mon, t.word); let mon = n.mon;
  if (hits) { let left = t.word; for (const m of hits) [mon, left] = hit(mon, left, m); }
  shown = n.mon; hist.push({ ...n, mon }); typed = ""; sel = null; note = "";
  fight = hits ? null : { mon: n.mon, left: t.word, word: t.word };
  if (moved || star) whole = false;
  drawAll(); if (moved || star) fly(target(), 700);
  if (hits) for (const m of hits) { await wait(170); if (!busy) return; shown = shown.map((v, k) => k === m ? v + 1 : v); drawMons([], m); drawTop(); }
  busy = 0;
  if (hits && g().won) return finish();
  if (!fight && !n.won) { sel = last; draw(); }
}
function strike(m) {
  if (!fight || !hittable(fight.mon, fight.left).includes(m)) return;
  [fight.mon, fight.left] = hit(fight.mon, fight.left, m); shown = fight.mon;
  if (!hittable(fight.mon, fight.left).length) { stop(); return drawMons([], m); }
  drawAll(); drawMons(hittable(fight.mon, fight.left), m);
}
function stop() {
  if (!fight) return;
  g().mon = fight.mon; shown = fight.mon; fight = null; drawAll();
  if (g().won) finish();
}
function undo() {
  if (hist.length < 2) return;
  busy = 0; const rm = g().room, was = hist.pop();
  for (const [i, ch] of Object.entries(was.path)) if (!g().path[i] && !g().printed[i]) rubOut(+i, ch, was.scored[i] ? "var(--red)" : "");
  fight = null; typed = ""; note = ""; sel = null; shown = g().mon; drawAll();
  if (rm !== g().room) fly(target());
}
async function finish() { busy = 1; await wait(1100); busy = 0; over(); }

// ---- screens ----
function show(id) { scr = id; for (const e of document.querySelectorAll(".scr")) e.classList.toggle("on", e.id === id); $("sheet").classList.remove("on"); }
function begin() { hist = [newGame()]; typed = ""; note = ""; sel = null; fight = null; whole = false; shown = g().mon; dir = 0; open(); }
function open() { show("game"); busy = 0; calm(); lit = null; baseKey = ""; shown = fight ? fight.mon : g().mon; drawAll(); setView(target()); }
function home() {
  show("home"); from = "home"; const saved = hist.length > 0;
  $("art").innerHTML = pic("title", "100%"); $("go").textContent = saved ? "continue" : "play"; $("go").dataset.go = saved ? "resume" : "play"; $("fresh").style.visibility = saved ? "" : "hidden";
}
// ---- how to ----
// a small worked example. rows: . floor  # rock  a letter already there  A letter just played.
// things: [name, row, col, chest letter]. red: squares that just scored, "row,col"
function example(rows, things = [], red = "") {
  const h = rows.length, w = rows[0].length, open = (r, c) => r >= 0 && c >= 0 && r < h && c < w && rows[r][c] !== "#", scored = new Set(red.split(" "));
  let floor = "", grid = "", wall = "", hatch = "", top = "", n = 0;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (!open(r, c)) continue;
    const x = c * S, y = r * S, ch = rows[r][c], thing = things.find(t => t[1] === r && t[2] === c), fresh = /[A-Z]/.test(ch), hot = scored.has(r + "," + c);
    floor += `M${x} ${y}h${S}v${S}h${-S}z`;
    if (open(r + 1, c)) grid += `M${x + 3} ${y + S}h${S - 6}`; if (open(r, c + 1)) grid += `M${x + S} ${y + 3}v${S - 6}`;
    for (const [dr, dc] of NB) {
      if (open(r + dr, c + dc)) continue;
      const ex = x + (dc > 0 ? S : 0), ey = y + (dr > 0 ? S : 0), s = r * 31 + c * 7 + ++n;
      wall += dr ? inkLine(x - 2, ey, x + S + 2, ey, 4, s, 1.1) : inkLine(ex, y - 2, ex, y + S + 2, 4, s, 1.1);
      for (let k = 0; k < 4; k++) { const o = 5 + k * 10; hatch += dr ? `M${x + o} ${ey + dr * 3}l${k % 2 ? 5 : 7} ${dr * (k % 2 ? 7 : 9)}` : `M${ex + dc * 3} ${y + o}l${dc * (k % 2 ? 7 : 9)} ${k % 2 ? 5 : 7}`; }
    }
    const text = (l, size, dy, fill) => `<text x="${x + S / 2}" y="${y + dy}" font-size="${size}" text-anchor="middle" fill="${fill}">${caps(l)}</text>`;
    if (ch !== ".") top += (fresh || hot ? `<path d="${inkBlock(x + 1.5, y + 1.5, S - 3, S - 3, n + 3, 1.1)}" fill="${hot ? "var(--red)" : "var(--ink)"}"/>` : "") + text(ch, 31, 30.5, fresh || hot ? "#fff" : "var(--ink)");
    else if (thing) top += thing[0] === "chest" ? put1("chest", x - 1.5, y - 2, 43) + text(thing[3], 21, 34.5, "currentColor") : thing[0] === "door" ? put1("door", x - 3, y - 3.5, 46) : thing[0] === "key" ? put1("key", x + 7, y + 7, 26) : thing[0].startsWith("boss") ? "" : put1(thing[0], x + 3.5, y + 3.5, 33);
  }
  const boss = things.find(t => t[0].startsWith("boss"));      // the boss covers more than one square, so it goes on last
  if (boss) { const x = boss[2] * S + 20, y = boss[1] * S + 20; top += put1(boss[0], n1(x - 36), n1(y - 24.4), 130) + `<text x="${x}" y="${y + 8.5}" font-size="25" text-anchor="middle" fill="${boss[0] === "bossx" ? "var(--red)" : "#fff"}">T</text>`; }
  return `<svg viewBox="-13 -13 ${w * S + 26} ${h * S + 26}" style="max-width:${w * S + 26}px" aria-hidden="true"><path d="${floor}" fill="#fff"/><path d="${hatch}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="${grid}" fill="none" stroke="currentColor" stroke-width=".9" opacity=".55"/><path d="${wall}" fill="currentColor"/>${top}</svg>`;
}
// the monster list with some letters crossed off
const foes = hits => `<div class="foes" aria-hidden="true">${MONSTERS.map(([n, p], m) => `<span class="${hits[m] === n.length ? "dead" : ""}">${pic(hits[m] === n.length ? n + "x" : n, 34)}<em>${[...caps(n)].map((c, i) => `<b class="${i < hits[m] ? "x" : ""}">${c}</b>`).join("")}</em></span>`).join("")}</div>`;
const steps = (...list) => `<div class="eg n${list.length}">${list.map(([art, t]) => `<figure>${art}<figcaption>${t}</figcaption></figure>`).join("")}</div>`;
const part = (icon, title, body) => `<section><h3>${title}${icon ? pic(icon, 34) : ""}</h3>${body}</section>`;
const howTo = () =>
  `<h2>how to play</h2><p>spell a path of linked words from the entrance to the boss. pick up keys, open doors, take the treasure and kill monsters on the way.</p><p>in the examples, black squares are the letters you just played. red squares just scored.</p>` +
  part("", "playing a word", `<p>tap a square, type a word, then press enter. to switch between across and down, tap the square again or tap the arrow.</p><p>doom is already on the map. your first word has to touch it. every word after that has to touch your path, side to side or up and down. corners don’t count.</p>` +
    steps([example(["d..##", "o....", "o....", "m....", ".....", "....."]), "doom is there when you start."],
      [example(["d..##", "o....", "o....", "mOAT.", ".....", "....."]), "play o, a and t to make moat."],
      [example(["d..##", "o....", "o....", "moat.", "...R.", "...Y."]), "play r and y to make try."]) +
    `<p>you can use letters already on the map. for moat, tap the m and type the whole word, or tap the next square and type oat.</p>`) +
  part("", "what counts as a word", `<p>every line of two or more letters has to be a real word. that includes any side words you make.</p>` +
    steps([example(["moat.", "....."]), "moat is on the map."], [example(["moat.", "..SO."]), "play so. it also makes as and to, so all three have to be words."]) +
    `<p>use each word once. you can’t use a word and its plural either. you can add to a word, though: doom can become dooms.</p>`) +
  part("key", "keys and doors", `<p>a locked door blocks the way out of each room. write any letter on a key to pick it up. then play a word that puts the same letter on the door.</p>` +
    steps([example(["pit##.", "...#..", "......", "...#.."], [["key", 3, 0], ["door", 2, 3]]), "the key is in the corner. the door is on the right."],
      [example(["pit##.", "L..#..", "A.....", "N..#.."], [["door", 2, 3]]), "play plan. its n lands on the key, so you hold an n."],
      [example(["pit##.", "l..#..", "aGING.", "n..#.."], [], "2,3"), "play aging. its n lands on the door and opens it."]) +
    `<p>each key opens one door. you can pick up a key and use it in the same word. the keys you hold are at the top of the screen.</p><p>once you open a door to the next room, you can’t play in the room you left. take what you want first.</p>`) +
  part("star", "star doors", `<p>two doors have a star. each opens a small side room and needs a key like any other door. you don’t have to open them to reach the boss. opening one doesn’t close the room you’re in, and the side room stays open.</p>`) +
  part("chest", "chests", `<p>each chest has a letter in it. use that letter in a word to loot the chest.</p>` +
    steps([example([".....", ".....", "sand."], [["chest", 1, 3, "e"]]), "the chest has an e in it."], [example(["...R.", "...e.", "sand."], [], "1,3"), "play r above it to make red. the chest is yours."])) +
  part("gem", "gems", `<p>write a letter on a gem to steal it. each gem needs a different letter. if you repeat one, that gem scores nothing.</p>` +
    steps([example(["cold", "U...", "T..."], [["gem", 2, 3]], "2,0"), "play cut. the first gem gets a t."],
      [example(["cold", "u..O", "t..T"]), "dot puts a second t on a gem. no points."],
      [example(["cold", "u..I", "t..G"], [], "2,3"), "dig puts a g there instead. that scores."])) +
  part("dragon", "monsters", `<p>each word you play also hits the monsters. use its letters to cross off their names from left to right. each letter hits once, and you can use the letters in any order.</p>` +
    steps([foes([1, 0, 1, 0, 1]), "doom hits three monsters before you start."], [foes([2, 0, 3, 0, 3]), "play grain. g hits the ogre, r and a hit the dragon, n and i kill the oni."]) +
    `<p>if a letter could hit more than one monster, you choose. tap the monster you want. tap done to skip the rest.</p><p>only the main word hits, not its side words. you score a monster when its whole name is crossed off.</p>`) +
  part("sword", "the boss", `<p>the boss is in the last room, with a t in its mouth. first write on both swords. then play a word through the t. you can’t write any other t in this room.</p>` +
    steps([example(["cabin", ".....", ".....", ".....", "....."], [["sword", 4, 0], ["sword", 4, 4], ["boss", 2, 2]]), "the swords are in the corners."],
      [example(["cabin", "H...U", "A...R", "S...S", "E...E"], [["boss", 2, 2]]), "play chase, then nurse. now you have both swords."],
      [example(["cabin", "h...u", "aC.Or", "s...s", "e...e"], [["bossx", 2, 2]]), "play c and o to make actor. the boss is dead."]) +
    `<p>killing the boss ends the game, so finish everything else first.</p>`) +
  part("", "scoring", `<dl><span>8 chests</span><b>2 each</b><span>10 gems, all different letters</span><b>2 each</b><span>9 doors</span><b>2 each</b>${MONSTERS.map(([n, p]) => `<span>${n}</span><b>${p}</b>`).join("")}<span class="s">top score</span><b class="s">63</b></dl><p class="gap">your score gives you a rank at the end.</p><dl>${RANKS.slice(0, 4).map((r, i) => `<span>${r}</span><b>${i * 20} to ${Math.min(63, i * 20 + 19)}</b>`).join("")}</dl>`) +
  part("", "good to know", `<p>the back arrow takes back your last word. use it as often as you like.</p><p>map shows the whole dungeon. you can also drag to move and pinch to zoom.</p><p>menu shows what you’ve found so far. your game saves by itself.</p>`);
$("steps").innerHTML = howTo();
function over() {
  const s = g(); show("over");
  $("rank").textContent = rank(s); $("bosses").textContent = s.won ? "the boss is dead." : "you left the dungeon.";
  const n = Object.keys(s.gems).length;
  $("tot").innerHTML = [["chests", s.chests * 2], ["gems", n * 2], ["doors", s.doors * 2], ["monsters", score(s) - 2 * (s.chests + n + s.doors)]].map(([a, b], i) => `<span style="--i:${i}">${a}</span><b style="--i:${i}">${b}</b>`).join("") + `<span class="s" style="--i:4">score</span><b class="s" style="--i:4">${score(s)}</b>`;
  $("pic").innerHTML = `<svg viewBox="-4 -4 ${W * S + 8} ${H * S + 8}">${baseMarkup(() => false, true)}${topMarkup(s, () => false)}</svg>`;
  hist = []; typed = ""; sel = null; save();
}
function menu() {
  const s = g(), row = (a, t, v) => `${pic(a, 40)}<span>${t}</span><b>${v}</b>`;
  $("sheet").innerHTML = `<dl>${row("chest", "chests", s.chests + "/8")}${row("gem", "gems", Object.keys(s.gems).length + "/10")}${row("door", "doors", s.doors + "/9")}${row("sword", "swords", s.swords + "/2")}</dl>` +
    `<button class="btn" data-go="close">keep playing</button><button class="btn out" data-go="how">how to</button><button class="btn out" data-go="end">end game</button><button class="btn out" data-go="home">home</button>`;
  $("sheet").classList.add("on");
}
const sure = go => { $("sheet").innerHTML = `<p style="font-size:40px;margin:0 0 16px">sure?</p><button class="btn" data-go="${go}">yes</button><button class="btn out" data-go="close">no</button>`; $("sheet").classList.add("on"); };
document.addEventListener("click", e => {
  const go = e.target.closest("[data-go]")?.dataset.go; if (!go) return;
  if (go === "play") return hist.length > 1 ? sure("new") : begin();
  if (go === "new") return begin();
  if (go === "resume") return open();
  if (go === "home") return home();
  if (go === "close") return $("sheet").classList.remove("on");
  if (go === "how") { from = scr; show("how"); $("steps").parentNode.scrollTop = 0; $("how").querySelector(".btn").hidden = from === "game"; $("how").querySelector(".btn").style.display = from === "game" ? "none" : ""; return; }
  if (go === "back") return from === "game" ? open() : home();
  if (go === "end") return sure("endyes");
  if (go === "endyes") return over();
});

// ---- controls ----
$("undo").innerHTML = pic("undo", 30);
$("kb").innerHTML = ["qwertyuiop", "asdfghjkl", "zxcvbnm"].map((r, i) => `<div>${i === 2 ? `<button class="big" id="enter">enter</button>` : ""}${[...r].map(c => `<button data-k="${c}">${caps(c)}</button>`).join("")}${i === 2 ? `<button class="big" id="rub" aria-label="delete">${pic("rub", 32)}</button>` : ""}</div>`).join("");
$("kb").addEventListener("pointerdown", e => { const b = e.target.closest("button"); if (!b) return; e.preventDefault(); press(b); if (b.dataset.k) type(b.dataset.k); else if (b.id === "rub") rub(); });
$("kb").addEventListener("click", e => { if (e.target.closest("#enter")) enter(); else if (!e.detail) { const b = e.target.closest("button"); b?.dataset.k ? type(b.dataset.k) : b?.id === "rub" && rub(); } });
$("undo").onclick = undo; $("turn").onclick = turn; $("menu").onclick = menu; $("stop").onclick = stop;
$("all").onclick = () => { whole = !whole; $("all").textContent = whole ? "room" : "map"; fly(target()); };
$("mons").onclick = e => { const b = e.target.closest(".can"); if (b) strike(+b.dataset.m); };
addEventListener("keydown", e => {
  if (scr !== "game" || e.metaKey || e.ctrlKey || e.altKey || $("sheet").classList.contains("on")) return;
  if (/^[a-z]$/i.test(e.key)) type(e.key.toLowerCase());
  else if (e.key === "Backspace") rub(); else if (e.key === "Enter") { if (e.target.closest?.("button")) return; enter(); }
  else if (e.key === " ") { e.preventDefault(); turn(); }
  else if (e.key.startsWith("Arrow") && !fight) {
    let [r, c] = rc(sel ?? id(3, 3)); const [a, b] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (inside(r + a, c + b) && isSquare(id(r + a, c + b))) { pick(id(r + a, c + b)); follow(); } e.preventDefault();
  }
});
{ // drag to pan, pinch to zoom, tap to choose
  const box = $("map"), pts = new Map(); let start = null, moved = 0;
  const at = (x, y) => { const b = box.getBoundingClientRect(); return [view.x + (x - b.left - b.width / 2) / view.k, view.y + (y - b.top - b.height / 2) / view.k]; };
  const mid = () => { const p = [...pts.values()], n = p.length; return { x: p.reduce((s, q) => s + q[0], 0) / n, y: p.reduce((s, q) => s + q[1], 0) / n, d: n > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 }; };
  const grab = () => { const m = mid(); start = { m, v: view, w: at(m.x, m.y) }; };
  box.addEventListener("pointerdown", e => { if (e.target.closest("button")) return; cancelAnimationFrame(flying); box.setPointerCapture(e.pointerId); if (!pts.size) moved = 0; pts.set(e.pointerId, [e.clientX, e.clientY]); grab(); });
  box.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    const m = mid(); moved = Math.max(moved, Math.hypot(m.x - start.m.x, m.y - start.m.y), pts.size > 1 ? 99 : 0); if (moved < 8) return;
    const k = Math.min(120, Math.max(9, start.v.k * (start.m.d ? m.d / start.m.d : 1))), b = box.getBoundingClientRect();
    setView({ k, x: Math.min(W, Math.max(0, start.w[0] - (m.x - b.left - b.width / 2) / k)), y: Math.min(H, Math.max(0, start.w[1] - (m.y - b.top - b.height / 2) / k)) });
  });
  const end = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) return grab(); if (moved < 8 && e.type === "pointerup") {
    const [x, y] = at(e.clientX, e.clientY), i = inside(Math.floor(y), Math.floor(x)) ? id(Math.floor(y), Math.floor(x)) : -1;
    if (i >= 0 && isSquare(i) && !"bB".includes(tile(i))) { if (whole) { whole = false; $("all").textContent = "map"; fly({ k: target().k, x: x, y: y }); } pick(i); }
  } };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
  box.addEventListener("wheel", e => { e.preventDefault(); const [x, y] = at(e.clientX, e.clientY), k = Math.min(120, Math.max(9, view.k * Math.exp(-e.deltaY / 400))); setView({ k, x: x - (x - view.x) * view.k / k, y: y - (y - view.y) * view.k / k }); }, { passive: false });
}
let wide = 0;
new ResizeObserver(() => { if (scr === "game") { const w = $("map").clientWidth + "x" + $("map").clientHeight; if (w !== wide) { wide = w; setView(target()); } } }).observe($("app"));
new ResizeObserver(() => { if (scr === "game" && view) setView(view); }).observe($("map"));

// ---- start ----
const list = document.createElement("script"); list.src = "words.js";
list.onload = () => { words = readWords(window.WORD_LIST); window.WORD_LIST = ""; if (note.startsWith("loading")) note = ""; if (scr === "game") drawLine(); };
list.onerror = () => { note = "the dictionary didn’t load. reload the page"; if (scr === "game") drawLine(); };
document.head.append(list);
const start = d => { let s = d?.v ? d : null; if (!s) try { s = JSON.parse(localStorage.getItem(KEY)); } catch {} load(s); s?.scr === "game" && hist.length ? open() : home(); };
window.claude?.hot?.snapshot?.(pack);
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
