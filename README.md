# SudukoLab

A Flask app for solving and playing 9×9 Sudoku puzzles using Constraint Satisfaction (AC-3 arc consistency and backtracking search with MRV, LCV, and forward checking).

![SudukoLab solved board and AC-3 trace](static/images/solver-trace.png)

## How the solver works

- **Variables and domains** ([`solver/csp.py`](solver/csp.py)): Each cell is an integer from `0` to `80`, mapped in a `dict` to a 9-bit domain bitmask (`0b111111111` for empty cells, `1 << (d - 1)` for given clues).
- **Arc consistency** ([`solver/csp.py`](solver/csp.py)): `ac3()` builds directed `(neighbour, node)` arcs across each cell's row, column, and 3×3 box, then runs `revise()` with queue deduplication (`in_queue`). Every popped arc is recorded in `trace`, including pruned digits, remaining domains, and re-enqueued arcs.
- **Backtracking search** ([`solver/search.py`](solver/search.py)): When AC-3 alone leaves unassigned cells, `backtrack()` picks the next cell using Minimum Remaining Values (MRV), orders candidate digits with Least Constraining Value (LCV), and prunes neighbours via forward checking.
- **Puzzle generation** ([`solver/puzzle.py`](solver/puzzle.py)): `generate_puzzle()` seeds the three diagonal 3×3 boxes with random permutations of `1–9`, solves the grid, and removes clues based on difficulty (`easy`: 40 clues, `intermediate`: 24, `hard`: 17).

## Features

- **Play mode**: Locks the current clues, starts a configurable countdown timer, highlights row/column/box peers and matching digits when you select a cell, checks for conflicts as you type, and plays synthesized Web Audio sound effects.
- **AI Solver**: Solves any valid board at selectable playback speeds (`250 ms`, `90 ms`, `25 ms`, or `Instant`) and logs each AC-3 reduction with a `1–9` domain strip and expandable enqueued-arc list.

## Run locally

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
flask run
```

Open `http://127.0.0.1:5000` in your browser.