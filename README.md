[![make.fun · rubiks-cube-solver-01-run-20261206](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/yuzhou69/makefun-rubik-cube/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/yuzhou69/makefun-rubik-cube/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

# Rubik's Cube solver

A Rubik's Cube solver for make.fun's "Build the best Rubik's Cube solver, 6 December 2026" bounty.

`main.ts` (Node 22, no dependencies, no network) reads the ten scrambled cubes
from `/input/<id>/cube.txt` (54-letter facelet strings, Kociemba order) and writes
one `solution.txt` per cube under `/output/<id>/` — a whitespace-separated move
string in the half-turn metric. The solver is deterministic: it budgets its search
by node count, never by the clock, so two runs write byte-identical outputs.

Local check (from the competition kit directory):

```
node cli/makefun.mjs grade-local --kit . --bot <this repository> --driver process
```
