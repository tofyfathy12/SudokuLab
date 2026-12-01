# Assignment 2 (Part B): Sudoku Solver Report

### Yousef Walid: 23011017
### Mostafa Fathy: 23010849 

## 1. Problem Representation & Data Structures

Each cell in the 9×9 Sudoku grid is modeled as a 0-indexed variable from `0` to `80` (`row * 9 + col`).

- **Domains (`dict[int, int]`)**: Each variable maps to a 9-bit integer bitmask where bit `d - 1` represents digit `d` (`1` through `9`). Empty cells start with `0b111111111` (all 9 digits allowed), and given clues start with `1 << (d - 1)`. Using bitmasks makes domain size checks (`mask.bit_count()`), membership tests (`mask & bit`), and value removal (`mask &= ~bit`) constant-time bitwise operations.
- **Arcs (`list[tuple[int, int]]`)**: `get_neighbor_arcs(node)` loops over a cell's row, column, and 3×3 box (`(row // 3) * 3`, `(col // 3) * 3`), deduplicating peers to return 20 directed `(neighbour, node)` arcs per cell (`1,620` total arcs across 81 cells).
- **AC-3 Queue (`deque` + `set`)**: `ac3()` stores pending arcs in a `collections.deque` paired with an `in_queue` set so an arc `(xk, xi)` is not pushed again if it is already waiting in the queue.

## 2. Algorithms

1. **AC-3 & `REVISE`** ([`solver/csp.py`](solver/csp.py)):
   - `ac3()` seeds the queue with all 1,620 arcs and pops `(xi, xj)` until empty.
   - `revise(domains, xi, xj)` checks every candidate bit in `domains[xi]`. For the binary constraint `xi != xj`, a consistent value exists in `domains[xj]` iff `(domains[xj] & ~bit) != 0`. Any inconsistent bit is cleared from `domains[xi]`.
   - If `domains[xi]` becomes `0`, `ac3()` returns `False` (unsolvable). Otherwise, neighbor arcs `(xk, xi)` (`xk != xj`) not already in `in_queue` are appended.
2. **Backtracking Search with Inference & Heuristics** ([`solver/search.py`](solver/search.py)):
   - **MRV (`select_unassigned_variable`)**: Picks the unassigned variable with the smallest `domains[v].bit_count()`, forcing singleton cells and tightest constraints first.
   - **LCV (`order_domain_values`)**: Sorts candidate digits by how few unassigned neighbours still allow that digit, trying the least restrictive choices first.
   - **Forward Checking (`forward_checking`)**: After assigning `var = value_bit`, strips `value_bit` from every unassigned neighbour's domain and restores only the pruned bits on backtrack (or returns `None` immediately if any neighbour's domain hits `0`).
3. **Puzzle Generation** ([`solver/puzzle.py`](solver/puzzle.py)):
   - `generate_puzzle(difficulty)` fills the three diagonal 3×3 boxes (`(0,0)`, `(3,3)`, `(6,6)`) with independent random permutations of `1–9`, solves the rest of the board with `solve_board()`, and removes clues down to the target count (`easy`: 40, `intermediate`: 24, `hard`: 17).

## 3. Assumptions & Clarifications

- **Guaranteed solvability vs. unique solution**: Seeding diagonal boxes and solving before removing clues guarantees every generated board has at least one valid solution, though it does not run an extra uniqueness check after carving clues.

## 4. Sample Runs & AC-3 Trace Excerpts

Measured with `random.seed(42)`

### Sample 1 — Easy (40 clues)
- **Result**: `10.43 ms` (`10.75 ms` in browser run), `328` AC-3 prunes, `0` backtracks (`2,854` total trace entries including no-op arcs)

**Initial state:**

![Easy sample initial state](screenshots/sample-easy-before.png)

**Solved state and AC-3 trace:**

![Easy sample solved in SudukoLab](screenshots/sample-easy.png)

- **First 5 AC-3 reductions**:
  ```text
  cell 2  (R1C3): removed [2] -> [1, 3, 4, 5, 6, 7, 8, 9] via cell 0  (R1C1), enqueued 0 arcs
  cell 18 (R3C1): removed [2] -> [1, 3, 4, 5, 6, 7, 8, 9] via cell 0  (R1C1), enqueued 0 arcs
  cell 27 (R4C1): removed [2] -> [1, 3, 4, 5, 6, 7, 8, 9] via cell 0  (R1C1), enqueued 0 arcs
  cell 4  (R1C5): removed [2] -> [1, 3, 4, 5, 6, 7, 8, 9] via cell 0  (R1C1), enqueued 0 arcs
  cell 36 (R5C1): removed [2] -> [1, 3, 4, 5, 6, 7, 8, 9] via cell 0  (R1C1), enqueued 0 arcs
  ```

### Sample 2 — Intermediate (24 clues)
- **Result**: `7.46 ms` (`8 ms` in browser run), `246` AC-3 prunes, `0` backtracks (`2,608` total trace entries)

**Initial state:**

![Intermediate sample initial state](screenshots/sample-intermediate-before.png)

**Solved state and AC-3 trace:**

![Intermediate sample solved in SudukoLab](screenshots/sample-intermediate.png)

- **First 5 AC-3 reductions + first 5 search assignments**:
  ```text
  AC-3   cell 0  (R1C1): removed [8] -> [1, 2, 3, 4, 5, 6, 7, 9] via cell 3 (R1C4), enqueued 19 arcs
  AC-3   cell 1  (R1C2): removed [8] -> [1, 2, 3, 4, 5, 6, 7, 9] via cell 3 (R1C4), enqueued 19 arcs
  AC-3   cell 12 (R2C4): removed [8] -> [1, 2, 3, 4, 5, 6, 7, 9] via cell 3 (R1C4), enqueued 0 arcs
  AC-3   cell 2  (R1C3): removed [8] -> [1, 2, 3, 4, 5, 6, 7, 9] via cell 3 (R1C4), enqueued 19 arcs
  AC-3   cell 21 (R3C4): removed [8] -> [1, 2, 3, 4, 5, 6, 7, 9] via cell 3 (R1C4), enqueued 0 arcs
  Assign cell 50 (R6C6) = 3
  Assign cell 69 (R8C7) = 7
  Assign cell 60 (R7C7) = 6
  Assign cell 1  (R1C2) = 1
  Assign cell 6  (R1C7) = 4
  ```

### Sample 3 — Hard (17 clues)
- **Result**: `8.15 ms` (`16.13 ms` in browser run), `257` AC-3 prunes, `0` backtracks (`2,667` total trace entries)

**Initial state:**

![Hard sample initial state](screenshots/sample-hard-before.png)

**Solved state and AC-3 trace:**

![Hard sample solved in SudukoLab](screenshots/sample-hard.png)

- **First 5 AC-3 reductions + first 5 search assignments**:
  ```text
  AC-3   cell 0  (R1C1): removed [7] -> [1, 2, 3, 4, 5, 6, 8, 9] via cell 5 (R1C6), enqueued 19 arcs
  AC-3   cell 1  (R1C2): removed [7] -> [1, 2, 3, 4, 5, 6, 8, 9] via cell 5 (R1C6), enqueued 19 arcs
  AC-3   cell 2  (R1C3): removed [7] -> [1, 2, 3, 4, 5, 6, 8, 9] via cell 5 (R1C6), enqueued 19 arcs
  AC-3   cell 23 (R3C6): removed [7] -> [1, 2, 3, 4, 5, 6, 8, 9] via cell 5 (R1C6), enqueued 0 arcs
  AC-3   cell 3  (R1C4): removed [7] -> [1, 2, 3, 4, 5, 6, 8, 9] via cell 5 (R1C6), enqueued 19 arcs
  Assign cell 58 (R7C5) = 5
  Assign cell 59 (R7C6) = 2
  Assign cell 67 (R8C5) = 3
  Assign cell 32 (R4C6) = 3
  Assign cell 23 (R3C6) = 9
  ```

![Hard sample solved in SudukoLab](screenshots/sample-hard.png)

## 5. Difficulty Comparison (20 Generated Boards Each)

| Difficulty | Clues | Avg Time (ms) | Min / Max (ms) | Avg AC-3 Prunes | Avg Backtracks | Avg Total Steps |
|---|---:|---:|---:|---:|---:|---:|
| Easy | 40 | 9.04 | 7.10 / 19.10 | 313.9 | 0.0 | 2,824.7 |
| Intermediate | 24 | 69.27 | 7.72 / 1,191.97 | 272.8 | 801.5 | 4,244.9 |
| Hard | 17 | 11.31 | 8.11 / 30.19 | 257.1 | 12.9 | 2,594.1 |

Notice that fewer clues does not always mean slower search: one outlier among the 20 intermediate boards required heavy backtracking (pushing max time to `1,191.97 ms` and average backtracks to `801.5`), whereas the 20 hard boards averaged `12.9` backtracks (`11.31 ms`) because MRV + LCV + forward checking pruned their search space earlier.

## 6. Extra Work

- **Play mode & timer**: Pressing `Play` locks the current clues (`readOnly`), starts a user-configured countdown timer, detects completion or timeout, and highlights row/column/box peers plus all matching digits for the focused cell.
- **Live conflict check & audio feedback**: Entering a duplicate digit in a row, column, or 3×3 box highlights both conflicting cells and plays synthesized Web Audio tones (with a `Sound` toggle).
- **Trace visualization**: Each AC-3 step renders a `1–9` domain strip showing remaining digits, struck-through removals, deduced singletons, and an expandable list of enqueued arcs, with selectable playback speed (`250 ms`, `90 ms`, `25 ms`, `Instant`).
