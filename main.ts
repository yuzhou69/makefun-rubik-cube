// make.fun rubiks-cube-solver-01 entry: solve every cube in the input directory
// with my own two-phase solver (cube.mjs, coords.mjs, tables.mjs, search.mjs).
// Deterministic: the search is budgeted by nodes visited, never by the clock.
// Node 22 runs this .ts file as-is: it uses only erasable TypeScript syntax
// (in fact plain JavaScript) and imports the solver's .mjs modules.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cubeFromFacelets } from './cube.mjs';
import { buildTables } from './tables.mjs';
import { solve } from './search.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
// Search nodes per cube, fixed: calibrated so the practice set averages 19.7
// moves in ~12 s locally (10 cubes + table build). The budget counts nodes,
// never wall time, so repeated runs are byte-identical.
const NODES_PER_CUBE = 25000000;

const T = buildTables();
for (const id of readdirSync(I).sort()) {
  const cube = cubeFromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const { names } = solve(cube, T, { maxLength: 22, nodes: NODES_PER_CUBE });
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (names ?? []).join(' ') + '\n');
}
