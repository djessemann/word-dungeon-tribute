// word dungeon: the map and the rules. no drawing in here.
// . floor   # wall   k key   g gem   d door   * star door   s sword   M boss mouth   b B boss body   J E W L D chest letters
const MAP = [
"   ..                  ","  .....                "," ...#..                "," .k.#.E                "," ...#.                 ",
"  ....                 ","   d   g               "," .......               "," ....##.               "," J...k..               ",
" .....                 ","    d                  ","  g...W                ","   ..#.  g             "," g...k.  .             ",
"   ...   . E           ","g.....g  * .           ","   ..   ..k...         ","   ...d...##..         ","        .....k         ",
"        d              ","       ...             ","       ...L D...       ","  g...d.... ..#.       ","  .... ...k ....       ",
"  .#.          * g  g  ","  ...L   g..   . .  .  ",".....    ... ..........",".#k......... d  .......","...#.        .  .....#k",
"E.......d.....   ..M...","    .... .....   ..b.. ","      .. k       .sBs. "];
// which room each square is in. 9 and a are the two star rooms
const ROOMS = [
"   11                  ","  11111                "," 111 11                "," 111 11                "," 111 1                 ",
"  1111                 ","   1   2               "," 2222222               "," 2222  2               "," 2222222               ",
" 22222                 ","    2                  ","  33333                ","   33 3  9             "," 333333  9             ",
"   333   9 4           ","3333333  4 4           ","   33   444444         ","   3333444  44         ","        444444         ",
"        4              ","       555             ","       5555 aaaa       ","  666655555 aa a       ","  6666 5555 aaaa       ",
"  6 6          8 8  8  ","  6666   666   8 8  8  ","66666    666 8888888888","6 6666666666 7  8888888","666 6        7  88888 8",
"66666666677777   888888","    6666 77777   88888 ","      66 7       88888 "];
// row, column, from room, to room
const DOORS = [[6,3,1,2],[11,4,2,3],[18,6,3,4],[20,8,4,5],[23,6,5,6],[30,8,6,7],[28,13,7,8],[16,9,4,9],[25,15,8,10]];
const MONSTERS = [["ogre",1],["lich",2],["dragon",3],["hydra",2],["oni",1]];
const RANKS = ["lost for words","pathfinder","word weaver","mythic speller","word dungeoneer"];
const H = 33, W = 23, NB = [[0,1],[1,0],[0,-1],[-1,0]];

const id = (r, c) => r * W + c, rc = i => [Math.floor(i / W), i % W];
const tile = i => { const [r, c] = rc(i); return MAP[r][c]; };
const roomOf = i => { const [r, c] = rc(i); return parseInt(ROOMS[r][c], 16) || 0; };
const inside = (r, c) => r >= 0 && c >= 0 && r < H && c < W;
const doorAt = i => DOORS.find(d => id(d[0], d[1]) === i);
const isSquare = i => !" #".includes(tile(i));
const canWrite = i => ".kgd*s".includes(tile(i));

function readWords(text) {            // unpack words.js
  const set = new Set(); let p = "";
  for (const m of text.matchAll(/([A-Z])([a-z]*)/g)) { p = p.slice(0, m[1].charCodeAt(0) - 65) + m[2]; set.add(p); }
  return set;
}

function newGame() {
  const g = { path: {}, printed: {}, room: 1, star: [], keys: [], mon: [1,0,1,0,1], gems: {}, scored: {}, chests: 0, doors: 0, swords: 0, won: false, words: [] };
  "doom".split("").forEach((ch, r) => g.path[id(r, 3)] = ch);
  for (let i = 0; i < H * W; i++) { const t = tile(i); if ("JEWLD".includes(t)) g.printed[i] = t.toLowerCase(); if (t === "M") g.printed[i] = "t"; }
  return g;
}
const letterAt = (g, i) => g.path[i] || g.printed[i];

// the line of letters through square i. dir 0 across, 1 down
function line(g, i, dir, put) {
  const at = (r, c) => inside(r, c) ? put[id(r, c)] || letterAt(g, id(r, c)) : undefined;
  let [r, c] = rc(i); const dr = dir, dc = 1 - dir;
  while (at(r - dr, c - dc)) { r -= dr; c -= dc; }
  const cells = []; let word = "";
  while (at(r, c)) { word += at(r, c); cells.push(id(r, c)); r += dr; c += dc; }
  return { word, cells, key: cells[0] + ":" + dir };
}
function plural(a, b) {
  if (a.length > b.length) [a, b] = [b, a];
  if (a.length < 3) return false;
  return (b === a + "s" && !a.endsWith("s")) || (b === a + "es" && "sxzho".includes(a.at(-1)));
}

// try a word. placed = [[square, letter], ...] in order. gives {err} or {next, word, events}
function tryWord(g, placed, dir, words) {
  if (!placed.length) return { err: "none" };
  const put = Object.fromEntries(placed), fresh = new Map();
  const main = line(g, placed[0][0], dir, put);
  if (main.word.length > 1) fresh.set(main.key, main);
  for (const [i] of placed) { const l = line(g, i, 1 - dir, put); if (l.word.length > 1) fresh.set(l.key, l); }
  const list = [...fresh.values()], word = list.length ? list[0].word : "";
  if (!list.length) return { err: "short" };
  for (const l of list) if (!words.has(l.word)) return { err: "word", word: l.word };
  const all = new Map();
  for (const i of new Set([...Object.keys(g.path), ...Object.keys(g.printed), ...Object.keys(put)].map(Number)))
    for (const d of [0, 1]) { const l = line(g, i, d, put); if (l.word.length > 1) all.set(l.key, l.word); }
  for (const l of list) for (const [k, w] of all) if (k !== l.key && (w === l.word || plural(w, l.word))) return { err: "used", word: l.word };
  if (!placed.some(([i]) => { const [r, c] = rc(i); return NB.some(([a, b]) => inside(r + a, c + b) && g.path[id(r + a, c + b)]); })) return { err: "touch" };
  const loot = new Set(list.flatMap(l => l.cells).filter(i => g.printed[i]));
  if (g.swords < 2 && [...loot].some(i => tile(i) === "M")) return { err: "swords" };

  const n = structuredClone(g), opened = new Set();
  for (const [i, ch] of placed) if (tile(i) === "k") n.keys.push(ch);
  for (let again = true; again;) {
    again = false;
    for (const [i, ch] of placed) {
      const d = doorAt(i);
      if (!d || opened.has(i)) continue;
      const [, , from, to] = d;
      if (from === n.room || (to > 8 && from < n.room)) {
        const k = n.keys.indexOf(ch);
        if (k < 0) return { err: "key" };
        n.keys.splice(k, 1); opened.add(i); again = true; n.doors++; n.scored[i] = 1;
        if (to > 8) n.star.push(to); else n.room = to;
      }
    }
  }
  for (const [i, ch] of placed) {
    if (opened.has(i)) continue;
    const rm = roomOf(i);
    if (doorAt(i)) return { err: "sealed" };
    if (rm > 8 ? !n.star.includes(rm) : rm < g.room || rm > n.room) return { err: "sealed" };
    if (rm === 8 && ch === "t") return { err: "t" };
  }
  for (const [i, ch] of placed) {
    n.path[i] = ch;
    if (tile(i) === "g" && !Object.values(n.gems).includes(ch)) { n.gems[i] = ch; n.scored[i] = 1; }
    if (tile(i) === "s") n.swords++;
  }
  for (const i of loot) {
    n.path[i] = n.printed[i]; delete n.printed[i];
    if (tile(i) === "M") n.won = true; else { n.chests++; n.scored[i] = 1; }
  }
  n.words.push(word);
  return { next: n, word };
}

// monsters this word can still hit
const hittable = (mon, left) => MONSTERS.flatMap(([name], m) => mon[m] < name.length && left.includes(name[mon[m]]) ? [m] : []);
function hit(mon, left, m) {
  const ch = MONSTERS[m][0][mon[m]], i = left.indexOf(ch);
  return [mon.map((v, k) => k === m ? v + 1 : v), left.slice(0, i) + left.slice(i + 1)];
}
// if every order of hits ends the same way there is nothing to choose: returns the hits, else null
function onlyWay(mon, word) {
  const ends = new Set(), seen = new Set(); let first = null;
  (function go(mo, left, log) {
    const k = mo + "|" + [...left].sort().join("");
    if (seen.has(k)) return; seen.add(k);
    const h = hittable(mo, left);
    if (!h.length) { ends.add("" + mo); first = first || log; return; }
    for (const m of h) { const [a, b] = hit(mo, left, m); go(a, b, [...log, m]); }
  })(mon, word, []);
  return ends.size === 1 ? first : null;
}
const slain = g => MONSTERS.reduce((s, [name, p], m) => s + (g.mon[m] === name.length ? p : 0), 0);
const score = g => 2 * (g.chests + g.doors + Object.keys(g.gems).length) + slain(g);
const rank = g => RANKS[Math.min(4, Math.floor(score(g) / 20))];

if (typeof module !== "undefined") module.exports = { MAP, ROOMS, DOORS, MONSTERS, id, rc, tile, roomOf, readWords, newGame, letterAt, tryWord, hittable, hit, onlyWay, score, rank, canWrite };
