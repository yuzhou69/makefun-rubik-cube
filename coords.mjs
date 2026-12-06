// Kociemba coordinates, implemented my own way: orientations as mixed-radix
// numbers, permutations as (combination index, Lehmer code) pairs.
// A permutation coordinate tracks a subset of pieces: which slots they sit in
// (combination index over the slot numbers) and in what order (Lehmer code).
// index = combo * n! + lehmer, where n is the subset size.

function binom(n, k) {
  if (k < 0 || k > n) return 0;
  if (k > n - k) k = n - k;
  let s = 1;
  for (let i = 0; i < k; i++) { s = (s * (n - i)) / (i + 1); }
  return s;
}
function fact(n) { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }

// Combination index of sorted slot numbers p[0] < ... < p[n-1] chosen from 0..N-1.
function comboOf(slots) {
  let a = 0;
  for (let t = 0; t < slots.length; t++) a += binom(slots[t], t + 1);
  return a;
}
// Inverse: the sorted slot numbers whose combination index is a.
function slotsOf(a, n, N) {
  const slots = new Array(n);
  for (let t = n - 1; t >= 0; t--) {
    let p = t;
    while (p + 1 < N && binom(p + 1, t + 1) <= a) p++;
    slots[t] = p;
    a -= binom(p, t + 1);
  }
  return slots;
}
// Lehmer code of `order` (a permutation of `pieces`, both sorted the same way).
function lehmerOf(order, pieces) {
  const rest = pieces.slice();
  let b = 0;
  for (let t = 0; t < order.length; t++) {
    const r = rest.indexOf(order[t]);
    b = b * (order.length - t) + r;
    rest.splice(r, 1);
  }
  return b;
}
// Inverse: the permutation of `pieces` whose Lehmer code is b.
function orderOf(b, pieces) {
  const rest = pieces.slice();
  const order = new Array(pieces.length);
  for (let t = 0; t < pieces.length; t++) {
    const f = fact(pieces.length - 1 - t);
    const r = (b / f) | 0;
    b %= f;
    order[t] = rest.splice(r, 1)[0];
  }
  return order;
}

/** Corner twist: base-3 number of co[0..6]; co[7] follows from the twist sum. */
export const twist = {
  get(c) { let v = 0; for (let i = 0; i < 7; i++) v = 3 * v + c.co[i]; return v; },
  set(c, v) {
    let s = 0;
    for (let i = 6; i >= 0; i--) { c.co[i] = v % 3; s += c.co[i]; v = (v / 3) | 0; }
    c.co[7] = (3 - (s % 3)) % 3;
    return c;
  },
  size: 2187,
};
/** Edge flip: base-2 number of eo[0..10]; eo[11] follows from the flip sum. */
export const flip = {
  get(c) { let v = 0; for (let i = 0; i < 11; i++) v = 2 * v + c.eo[i]; return v; },
  set(c, v) {
    let s = 0;
    for (let i = 10; i >= 0; i--) { c.eo[i] = v % 2; s += c.eo[i]; v = (v / 2) | 0; }
    c.eo[11] = (2 - (s % 2)) % 2;
    return c;
  },
  size: 2048,
};

/**
 * A permutation coordinate for the pieces lo..hi among the corner (8) or edge (12)
 * slots. When `fromEnd` is set, slot numbers are counted from the far end, which
 * makes the solved slice's combination index 0 (handy for phase 2).
 * set() places only the subset pieces; every other slot is left at -1.
 */
export class PermCoord {
  constructor(corners, lo, hi, fromEnd = false, tableSize = null) {
    this.corners = corners;
    this.lo = lo; this.hi = hi;
    this.n = hi - lo + 1;
    this.N = corners ? 8 : 12;
    this.fromEnd = fromEnd;
    this.pieces = [];
    for (let p = lo; p <= hi; p++) this.pieces.push(p);
    // With fromEnd the solved state's pieces appear in reverse order, so the
    // Lehmer reference order is reversed too and the solved index stays 0.
    this.lehmerPieces = fromEnd ? this.pieces.slice().reverse() : this.pieces;
    this.size = binom(this.N, this.n) * fact(this.n);
    // Entries the move table covers: for urToDf only the 20160 states where the
    // six pieces sit in the first eight slots (the phase-2 reachable ones).
    this.tableSize = tableSize ?? this.size;
  }
  slot(j) { return this.fromEnd ? this.N - 1 - j : j; }
  get(c) {
    const perm = this.corners ? c.cp : c.ep;
    const bySlot = [];
    for (let j = 0; j < this.N; j++) {
      const p = perm[j];
      if (p >= this.lo && p <= this.hi) bySlot.push([this.slot(j), p]);
    }
    bySlot.sort((a, b) => a[0] - b[0]);
    const slots = bySlot.map((x) => x[0]);
    const order = bySlot.map((x) => x[1]);
    return comboOf(slots) * fact(this.n) + lehmerOf(order, this.lehmerPieces);
  }
  set(c, idx) {
    const perm = this.corners ? c.cp : c.ep;
    for (let j = 0; j < this.N; j++) perm[j] = -1;
    const b = idx % fact(this.n);
    const a = (idx / fact(this.n)) | 0;
    const slots = slotsOf(a, this.n, this.N);
    const order = orderOf(b, this.lehmerPieces);
    for (let t = 0; t < this.n; t++) {
      const j = this.fromEnd ? this.N - 1 - slots[t] : slots[t];
      perm[j] = order[t];
    }
    return c;
  }
}

export const COORDS = {
  twist,
  flip,
  // Corners 0..5 (URF..DLF) among the 8 corner slots.
  urfToDlf: new PermCoord(true, 0, 5),
  // Edges 0..5 (UR..DF) among the 12 edge slots; phase 2 only reaches the
  // 20160 states with these pieces in the first eight slots.
  urToDf: new PermCoord(false, 0, 5, false, 20160),
  // Edges 0..2 (UR,UF,UL); edges 3..5 (UB,DR,DF); edges 8..11 (FR,FL,BL,BR, from the end).
  urToUl: new PermCoord(false, 0, 2),
  ubToDf: new PermCoord(false, 3, 5),
  frToBr: new PermCoord(false, 8, 11, true),
};

/** Corner parity: 0 for an even corner permutation, 1 for odd. */
export function cornerParity(c) {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (c.cp[j] > c.cp[i]) s++;
  return s % 2;
}
