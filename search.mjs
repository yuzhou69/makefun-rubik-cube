// Herbert Kociemba's two-phase search, written my own way: iterative-deepening
// phase 1 down to the subgroup <U, D, R2, F2, L2, B2>, then phase 2 inside it.
// The search is budgeted by nodes visited, never by the clock, so two runs on
// the same input produce byte-identical output. It keeps the shortest solution
// found within maxLength moves (default 22); with `first` it stops at the first.

import { COORDS, cornerParity } from './coords.mjs';
import { MOVES2, parityAfter } from './tables.mjs';
import { moveName } from './cube.mjs';

const N_SLICE = 495;
const N_SLICE2 = 24;

/** Moves allowed after a move of face `last` (6 = start of a phase). */
function allowedMoves(last, phase2) {
  const pool = phase2 ? MOVES2 : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
  const out = [];
  for (const m of pool) {
    const face = (m / 3) | 0;
    // No face twice running; opposite faces only in the order U D, R L, F B.
    if (last !== 6 && (face === last || face === last - 3)) continue;
    out.push(m);
  }
  return out;
}
const NEXT1 = Array.from({ length: 7 }, (_, last) => allowedMoves(last, false));
const NEXT2 = Array.from({ length: 7 }, (_, last) => allowedMoves(last, true));
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

export function solve(cube, T, { maxLength = 22, nodes = Infinity, first = false } = {}) {
  const mt = T.move;
  // The node budget caps improving on a solution already found; finding the
  // first solution is never cut short by it (a hard cap far above anything a
  // 16-18 move scramble needs keeps the worst case bounded). Node counts only.
  const HARD_CAP = 100000000;
  const flip0 = COORDS.flip.get(cube);
  const twist0 = COORDS.twist.get(cube);
  const frtobr0 = COORDS.frToBr.get(cube);
  const slice0 = (frtobr0 / 24) | 0;
  const parity0 = cornerParity(cube);
  const urftodlf0 = COORDS.urfToDlf.get(cube);
  const urtoul0 = COORDS.urToUl.get(cube);
  const ubtodf0 = COORDS.ubToDf.get(cube);

  const path = new Int8Array(64);
  let best = null;
  let bestLen = maxLength + 1;
  let spent = 0;
  let stop = false;

  const dist1 = (flip, twist, slice) =>
    Math.max(T.sliceFlip[flip * N_SLICE + slice], T.sliceTwist[twist * N_SLICE + slice]);
  const dist2 = (urtodf, urftodlf, slice2, parity) =>
    Math.max(
      T.sliceUrDfParity[(urtodf * N_SLICE2 + slice2) * 2 + parity],
      T.sliceUrfParity[(urftodlf * N_SLICE2 + slice2) * 2 + parity],
    );

  function phase2(depth, togo, urtodf, urftodlf, slice2, parity, last) {
    if (++spent > (best === null ? HARD_CAP : nodes)) { stop = true; return false; }
    if (togo === 0) return dist2(urtodf, urftodlf, slice2, parity) === 0;
    if (dist2(urtodf, urftodlf, slice2, parity) > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      const s2 = (mt.frToBr[slice2 * 18 + m] % 24 + 24) % 24;
      if (phase2(depth + 1, togo - 1,
        mt.urToDf[urtodf * 18 + m], mt.urfToDlf[urftodlf * 18 + m],
        s2, parityAfter(parity, m), (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1) {
    let urftodlf = urftodlf0;
    let frtobr = frtobr0;
    let parity = parity0;
    let urtoul = urtoul0;
    let ubtodf = ubtodf0;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      urftodlf = mt.urfToDlf[urftodlf * 18 + m];
      frtobr = mt.frToBr[frtobr * 18 + m];
      parity = parityAfter(parity, m);
      urtoul = mt.urToUl[urtoul * 18 + m];
      ubtodf = mt.ubToDf[ubtodf * 18 + m];
    }
    const urtodf = mt.merge[urtoul * 336 + ubtodf];
    const slice2 = frtobr % 24;
    const last = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    const d2min = dist2(urtodf, urftodlf, slice2, parity);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, urtodf, urftodlf, slice2, parity, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        if (first) stop = true;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, last) {
    if (++spent > (best === null ? HARD_CAP : nodes)) { stop = true; return; }
    if (togo === 0) {
      // A phase-1 path ending in a phase-2 move is the same solution with that
      // move counted in phase 2, so only try phase 2 when it does not.
      if (dist1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth);
      return;
    }
    if (dist1(flip, twist, slice) > togo) return;
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(depth + 1, togo - 1,
        mt.flip[flip * 18 + m], mt.twist[twist * 18 + m],
        (mt.frToBr[slice * 24 * 18 + m] / 24) | 0, (m / 3) | 0);
      if (stop) return;
    }
  }

  for (let d1 = 0; d1 < bestLen && !stop; d1++) phase1(0, d1, flip0, twist0, slice0, 6);
  return { moves: best, nodes: spent, names: best === null ? null : best.map(moveName) };
}
