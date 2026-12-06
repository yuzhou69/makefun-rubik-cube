// Move tables and pruning tables for the two-phase search, all built at run time.
// A move table maps (coordinate, move) -> coordinate after the move. A pruning
// table maps a pair of coordinates to a lower bound on the moves still needed:
// the exact BFS distance in the paired-coordinate graph from the solved pair.

import { Cubie } from './cube.mjs';
import { COORDS, cornerParity } from './coords.mjs';

const N_SLICE = 495;   // C(12,4): where the four slice edges sit
const N_SLICE2 = 24;   // 4!: their order once they sit in the slice
const N_PARITY = 2;

/** Phase 2 moves: U, U2, U', R2, F2, D, D2, D', L2, B2. */
export const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];

/** A quarter turn of any face flips corner parity; a half turn does not. */
export const parityAfter = (parity, m) => (m % 3 === 1 ? parity : parity ^ 1);

function moveTable(coord) {
  const size = coord.tableSize ?? coord.size;
  const table = new Int32Array(size * 18);
  const base = new Cubie();
  for (let i = 0; i < size; i++) {
    coord.set(base, i);
    for (let f = 0; f < 6; f++) {
      const c = base.clone();
      for (let p = 0; p < 3; p++) {
        c.apply(f * 3); // one quarter turn each step: p = 0,1,2 is 1,2,3 turns
        table[i * 18 + f * 3 + p] = coord.get(c);
      }
    }
  }
  return table;
}

/** Merge the UR..UL and UB..DF edge coordinates into the UR..DF coordinate. */
function mergeTable() {
  const table = new Int16Array(336 * 336);
  const a = new Cubie(), b = new Cubie();
  for (let x = 0; x < 336; x++) {
    for (let y = 0; y < 336; y++) {
      COORDS.urToUl.set(a, x);
      COORDS.ubToDf.set(b, y);
      let bad = false;
      for (let i = 0; i < 12; i++) {
        if (a.ep[i] !== -1) {
          if (b.ep[i] !== -1) { bad = true; break; }
          b.ep[i] = a.ep[i];
        }
      }
      const v = bad ? -1 : COORDS.urToDf.get(b);
      table[x * 336 + y] = v >= 20160 ? -1 : v;
    }
  }
  return table;
}

/** Breadth-first distances from index 0 over `size` states, `next(state, move)`. */
function bfsDistances(size, moves, next) {
  const dist = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  dist[0] = 0;
  queue[0] = 0;
  let head = 0, tail = 1, depth = 0;
  while (head < tail) {
    const levelEnd = tail;
    depth++;
    while (head < levelEnd) {
      const s = queue[head++];
      for (let k = 0; k < moves.length; k++) {
        const t = next(s, moves[k]);
        if (dist[t] === 255) { dist[t] = depth; queue[tail++] = t; }
      }
    }
    if (depth > 30) break; // cannot happen for these tables; a guard, not a clock
  }
  return dist;
}

const ALL_MOVES = Array.from({ length: 18 }, (_, m) => m);

/** Build every table once; returns them in one object. */
export function buildTables() {
  const mt = {};
  for (const [name, coord] of Object.entries(COORDS)) mt[name] = moveTable(coord);
  mt.merge = mergeTable();

  // The slice coordinate's own move table (495 x 18), from the FRtoBR table's
  // combo part: row slice*24 is the representative with permutation part 0.
  const sliceMove = new Int16Array(N_SLICE * 18);
  for (let s = 0; s < N_SLICE; s++) {
    for (let m = 0; m < 18; m++) sliceMove[s * 18 + m] = (mt.frToBr[(s * 24) * 18 + m] / 24) | 0;
  }
  // The phase-2 slice order's move table (24 x 18): row s is the FRtoBR index
  // with combination 0 (slice edges home) and permutation part s.
  const slice2Move = new Int16Array(N_SLICE2 * 18);
  for (let s = 0; s < N_SLICE2; s++) {
    for (let m = 0; m < 18; m++) slice2Move[s * 18 + m] = mt.frToBr[s * 18 + m] % 24;
  }

  const flip = mt.flip, twist = mt.twist;
  const sliceFlip = bfsDistances(N_SLICE * 2048, ALL_MOVES, (i, m) =>
    flip[((i / N_SLICE) | 0) * 18 + m] * N_SLICE + sliceMove[(i % N_SLICE) * 18 + m]);
  const sliceTwist = bfsDistances(N_SLICE * 2187, ALL_MOVES, (i, m) =>
    twist[((i / N_SLICE) | 0) * 18 + m] * N_SLICE + sliceMove[(i % N_SLICE) * 18 + m]);

  const urf = mt.urfToDlf, urdf = mt.urToDf;
  const sliceUrfParity = bfsDistances(N_SLICE2 * 20160 * N_PARITY, MOVES2, (i, m) => {
    const parity = i % 2;
    const rest = (i / 2) | 0;
    const slice = rest % N_SLICE2;
    const c = (rest / N_SLICE2) | 0;
    return (urf[c * 18 + m] * N_SLICE2 + slice2Move[slice * 18 + m]) * 2 + parityAfter(parity, m);
  });
  const sliceUrDfParity = bfsDistances(N_SLICE2 * 20160 * N_PARITY, MOVES2, (i, m) => {
    const parity = i % 2;
    const rest = (i / 2) | 0;
    const slice = rest % N_SLICE2;
    const c = (rest / N_SLICE2) | 0;
    return (urdf[c * 18 + m] * N_SLICE2 + slice2Move[slice * 18 + m]) * 2 + parityAfter(parity, m);
  });

  return { move: mt, sliceFlip, sliceTwist, sliceUrfParity, sliceUrDfParity };
}

export { cornerParity };
