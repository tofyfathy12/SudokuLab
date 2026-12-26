<div align="center">

# SudokuLab

**Interactive 9×9 Sudoku CSP Solver & Lab**

Web app for playing and solving Sudoku puzzles using AC-3 arc consistency and backtracking search with MRV, LCV, and forward checking.

<p>
  <img src="https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.10+" />
  <img src="https://img.shields.io/badge/Flask-3.1-000000?style=flat-square&logo=flask&logoColor=white" alt="Flask 3.1" />
  <img src="https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript ES6+" />
  <img src="https://img.shields.io/badge/CSS-3-1572B6?style=flat-square&logo=css3&logoColor=white" alt="CSS3" />
</p>

<p>
  <a href="#screenshots">Screenshots</a> ·
  <a href="#architecture-and-stack">Architecture</a> ·
  <a href="#solver-design">Solver design</a> ·
  <a href="#features">Features</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#api-overview">API</a> ·
  <a href="#benchmarks">Benchmarks</a> ·
  <a href="#documentation">Docs</a>
</p>

</div>

Generate playable puzzles across three difficulties, solve any valid 9×9 board in real time, and step through every constraint-propagation reduction. The backend models Sudoku as a finite-domain Constraint Satisfaction Problem using 9-bit integer bitmasks and returns a full execution trace covering both AC-3 arc revisions and backtracking search decisions.

## Screenshots

| Difficulty | Before | Solved |
| :--- | :---: | :---: |
| Easy | <img src="docs/screenshots/sample-easy-before.png" alt="Easy initial state" width="320" /> | <img src="docs/screenshots/sample-easy.png" alt="Easy solved state" width="320" /> |
| Intermediate | <img src="docs/screenshots/sample-intermediate-before.png" alt="Intermediate initial state" width="320" /> | <img src="docs/screenshots/sample-intermediate.png" alt="Intermediate solved state" width="320" /> |
| Hard | <img src="docs/screenshots/sample-hard-before.png" alt="Hard initial state" width="320" /> | <img src="docs/screenshots/sample-hard.png" alt="Hard solved state" width="320" /> |

## Architecture and stack

A Flask application factory (`create_app()`) serves the single-page frontend and exposes two JSON endpoints for puzzle generation and solving. All constraint propagation, heuristic search, and trace recording run synchronously in pure Python with no external solver dependencies.

| Layer | Technology |
| :--- | :--- |
| Backend | Python 3.10+, Flask `>=3.1,<4` (application factory, JSON API) |
| Solver | Pure Python (`collections.deque`, 9-bit domain bitmasks, AC-3, MRV, LCV, forward checking) |
| Frontend | Jinja2 HTML template, vanilla JavaScript (ES6+), CSS3, Web Audio API |

<details>
<summary>Repository layout</summary>

```text
Sudoku-Game/
├── app.py             Flask entry point (`python app.py` or `flask run`)
├── requirements.txt   Python dependencies (Flask)
├── solver/
│   ├── __init__.py    Application factory (`create_app`) and HTTP routes
│   ├── csp.py         9-bit domain bitmasks, arc builder, `revise()`, `ac3()`
│   ├── search.py      Backtracking search with MRV, LCV, and forward checking
│   └── puzzle.py      Difficulty presets, `solve_with_trace()`, `generate_puzzle()`
├── templates/
│   └── index.html     Main UI layout
├── static/
│   ├── css/app.css    Board and trace styling
│   ├── js/app.js      Play mode, timer, conflict checks, trace playback, audio
│   └── images/        Preview screenshot assets
└── docs/
    ├── REPORT.md      Technical report and sample runs (Markdown)
    └── screenshots/   Before/after screenshots for Easy, Intermediate, and Hard
```

</details>

## Solver design

Each cell in the 9×9 grid is represented as a 0-indexed variable from `0` to `80` (`row * 9 + col`):

- **Variables and domains** ([`solver/csp.py`](solver/csp.py)): Variables map in a `dict[int, int]` to 9-bit domain bitmasks (`0b111111111` for empty cells, `1 << (d - 1)` for given clues). Size checks (`bit_count()`), membership tests, and value removal are constant-time bitwise operations.
- **Arc consistency (AC-3)** ([`solver/csp.py`](solver/csp.py)): `get_neighbor_arcs()` emits 20 deduplicated directed `(neighbour, node)` arcs per cell (1,620 total). `ac3()` processes arcs from a `collections.deque` with an `in_queue` set for deduplication, calling `revise()` on each pair. When a domain shrinks, affected neighbor arcs are re-enqueued and every popped arc is recorded in `trace` (pruned digits, remaining domain, deduced singleton, and enqueued arcs).
- **Backtracking search** ([`solver/search.py`](solver/search.py)): If AC-3 alone leaves unassigned cells, `backtrack()` selects the next cell using **Minimum Remaining Values (MRV)**, orders candidate digits with **Least Constraining Value (LCV)**, and prunes unassigned neighbors via **forward checking**, restoring only modified bits on backtrack.
- **Puzzle generation** ([`solver/puzzle.py`](solver/puzzle.py)): `generate_puzzle()` fills the three diagonal 3×3 boxes with independent random permutations of `1–9`, solves the grid via `solve_board()`, and removes clues to match the target difficulty (`easy`: 40 clues, `intermediate`: 24, `hard`: 21). Seeding diagonal boxes guarantees solvability without running a uniqueness check after carving clues.

## Features

- **Play mode**: Locks given clues (`readOnly`), starts a configurable countdown timer, highlights row/column/box peers and matching digits for the focused cell, and detects completion or timeout.
- **Live conflict check and audio**: Highlights duplicate digits across rows, columns, and 3×3 boxes as you type, with synthesized Web Audio sound effects and a sound toggle.
- **AI Solver trace playback**: Solves any valid board at selectable speeds (`250 ms`, `90 ms`, `25 ms`, or `Instant`) and renders each AC-3 step with a `1–9` domain strip, struck-through removals, deduced singletons, and an expandable enqueued-arc list.

## Quick start

### 1. Create a virtual environment and install dependencies

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Run the app

```bash
flask run
```

You can also start it directly with `python app.py`. Open `http://127.0.0.1:5000` in your browser.

## API overview

| Method | Endpoint | Request body | Response / errors |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | — | Renders `templates/index.html` |
| `POST` | `/api/puzzles` | `{"difficulty": "easy" \| "intermediate" \| "hard"}` (defaults to `"easy"`) | `200`: `{"board": "<81 chars>", "difficulty": "..."}`<br>`400`: unknown difficulty |
| `POST` | `/api/solve` | `{"board": "<81 chars>"}` (`1–9` for clues, `.` or `0` for empty) | `200`: `{"board", "elapsed_ms", "ac3_pruned", "backtracks", "steps"}`<br>`400`: invalid board type, length, or character<br>`422`: unsolvable puzzle |

## Benchmarks

Results below are across 20 generated boards per difficulty:

| Difficulty | Clues | Avg Time (ms) | Min / Max (ms) | Avg AC-3 Prunes | Avg Backtracks | Avg Total Steps |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Easy | 40 | 9.04 | 7.10 / 19.10 | 313.9 | 0.0 | 2,824.7 |
| Intermediate | 24 | 69.27 | 7.72 / 1,191.97 | 272.8 | 801.5 | 4,244.9 |
| Hard\* | 17 | 11.31 | 8.11 / 30.19 | 257.1 | 12.9 | 2,594.1 |