// My own cubie model for the make.fun solver, written from the cube's geometry.
// Facelet order is Kociemba's: faces U,R,F,D,L,B, nine facelets each, row by row.
// Corner slots: 0 URF, 1 UFL, 2 ULB, 3 UBR, 4 DFR, 5 DLF, 6 DBL, 7 DRB.
// Edge slots:   0 UR, 1 UF, 2 UL, 3 UB, 4 DR, 5 DF, 6 DL, 7 DB, 8 FR, 9 FL, 10 BL, 11 BR.
// A move is a number 0..17: face * 3 + power, power 0 = quarter turn, 1 = half, 2 = prime.
// A face turn T says, for each slot, which slot's cubie moves into it
// (next[slot] = cur[T[slot]]) and how much orientation is added at that slot.

export const FACES = 'URFDLB';
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

const FACE_TURNS = [
  // U: U corners cycle URF -> UFL -> ULB -> UBR; U edges cycle the same way; no twist.
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // R: corners URF -> UBR -> DRB -> DFR; edges UR -> BR -> DR -> FR; twists on the R face.
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // F: corners URF -> DFR -> DLF -> UFL; edges UF -> FR -> DF -> FL; F-face twists and flips.
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  // D: D corners cycle DFR -> DRB -> DBL -> DLF; D edges cycle the same way; no twist.
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // L: corners UFL -> DLF -> DBL -> ULB; edges UL -> FL -> DL -> BL; twists on the L face.
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // B: corners UBR -> ULB -> DBL -> DRB; edges UB -> BL -> DB -> BR; B-face twists and flips.
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

// The 18 moves as cubie maps, built by repeating each face turn 1, 2 or 3 times.
function composeTurns(first, second) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[i] = first.cp[second.cp[i]];
    co[i] = (first.co[second.cp[i]] + second.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[i] = first.ep[second.ep[i]];
    eo[i] = (first.eo[second.ep[i]] + second.eo[i]) % 2;
  }
  return { cp, co, ep, eo };
}
export const MOVES = [];
for (let f = 0; f < 6; f++) {
  let acc = FACE_TURNS[f];
  for (let p = 0; p < 3; p++) {
    MOVES.push(acc);
    acc = composeTurns(acc, FACE_TURNS[f]);
  }
}

/** A cube as cubie permutation + orientation: cp/co (8 corners), ep/eo (12 edges). */
export class Cubie {
  constructor() {
    this.cp = [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  clone() {
    const c = new Cubie();
    c.cp = this.cp.slice(); c.co = this.co.slice();
    c.ep = this.ep.slice(); c.eo = this.eo.slice();
    return c;
  }
  /** Apply move number m (0..17) in place. */
  apply(m) {
    const t = MOVES[m];
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let i = 0; i < 8; i++) { cp[i] = this.cp[t.cp[i]]; co[i] = (this.co[t.cp[i]] + t.co[i]) % 3; }
    for (let i = 0; i < 12; i++) { ep[i] = this.ep[t.ep[i]]; eo[i] = (this.eo[t.ep[i]] + t.eo[i]) % 2; }
    this.cp = cp; this.co = co; this.ep = ep; this.eo = eo;
    return this;
  }
  applyAll(moves) { for (const m of moves) this.apply(m); return this; }
  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }
}

// Facelet indices (0..53, faces U,R,F,D,L,B) of each corner slot's three stickers,
// listed in the order of the corner's colour name (e.g. URF -> U, R, F stickers).
const CORNER_FACELETS = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
// Facelet indices of each edge slot's two stickers, in colour-name order.
const EDGE_FACELETS = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];
const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

/** The 54-letter facelet string of this cube. */
Cubie.prototype.toFacelets = function () {
  const out = new Array(54);
  for (let f = 0; f < 6; f++) out[9 * f + 4] = FACES[f];
  for (let i = 0; i < 8; i++) {
    for (let n = 0; n < 3; n++) out[CORNER_FACELETS[i][(n + this.co[i]) % 3]] = CORNER_NAMES[this.cp[i]][n];
  }
  for (let i = 0; i < 12; i++) {
    for (let n = 0; n < 2; n++) out[EDGE_FACELETS[i][(n + this.eo[i]) % 2]] = EDGE_NAMES[this.ep[i]][n];
  }
  return out.join('');
};

/** The cube a 54-letter facelet string names, or null when no cube can look like it. */
export function cubeFromFacelets(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let f = 0; f < 6; f++) if (s[9 * f + 4] !== FACES[f]) return null;
  const c = new Cubie();
  const seenC = new Set(), seenE = new Set();
  for (let i = 0; i < 8; i++) {
    // The orientation is where the U/D sticker of this corner sits.
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELETS[i][ori]] !== 'U' && s[CORNER_FACELETS[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const a = s[CORNER_FACELETS[i][ori]];
    const b = s[CORNER_FACELETS[i][(ori + 1) % 3]];
    const d = s[CORNER_FACELETS[i][(ori + 2) % 3]];
    const j = CORNER_NAMES.findIndex((name) => name[0] === a && name[1] === b && name[2] === d);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j);
    c.cp[i] = j; c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELETS[i][0]], b = s[EDGE_FACELETS[i][1]];
    let j = EDGE_NAMES.findIndex((name) => name[0] === a && name[1] === b);
    let o = 0;
    if (j < 0) { j = EDGE_NAMES.findIndex((name) => name[0] === b && name[1] === a); o = 1; }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j);
    c.ep[i] = j; c.eo[i] = o;
  }
  if (c.toFacelets() !== s) return null;
  return c;
}

/** A move string (space-separated tokens like "R U' F2") as move numbers, or null. */
export function parseMoves(text) {
  const out = [];
  for (const tok of text.split(/\s+/)) {
    if (tok === '') continue;
    const m = /^([URFDLB])([2']?)$/.exec(tok);
    if (m === null) return null;
    out.push(FACES.indexOf(m[1]) * 3 + (m[2] === '' ? 0 : m[2] === '2' ? 1 : 2));
  }
  return out;
}
