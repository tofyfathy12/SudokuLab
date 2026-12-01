import random
import time

from solver.csp import ac3, assignment_to_board, init_domains
from solver.search import backtracking_search

DIFFICULTY_CLUES = {"easy": 40, "intermediate": 24, "hard": 21}


def solve_board(board: str) -> str | None:
    domains = init_domains(board)
    if not ac3(domains):
        return None
    solution = backtracking_search(domains)
    return assignment_to_board(solution) if solution is not None else None


def solve_with_trace(board: str) -> dict | None:
    trace: list[dict] = []
    start = time.perf_counter()
    domains = init_domains(board)
    if not ac3(domains, trace):
        return None
    solution = backtracking_search(domains, trace)
    elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
    if solution is None:
        return None
    return {
        "board": assignment_to_board(solution),
        "elapsed_ms": elapsed_ms,
        "ac3_pruned": sum(1 for step in trace if step["phase"] == "ac3" and step.get("revised")),
        "backtracks": sum(1 for step in trace if step["phase"] == "backtrack"),
        "steps": trace,
    }


def generate_puzzle(difficulty: str = "easy") -> str:
    if difficulty not in DIFFICULTY_CLUES:
        raise ValueError(f"Unsupported difficulty: {difficulty!r}")

    cells = ["."] * 81
    # diagonal 3x3 boxes share no rows or columns so random permutations never conflict
    for box in (0, 3, 6):
        digits = random.sample("123456789", 9)
        idx = 0
        for r in range(box, box + 3):
            for c in range(box, box + 3):
                cells[r * 9 + c] = digits[idx]
                idx += 1

    solved = solve_board("".join(cells))
    assert solved is not None
    puzzle = list(solved)
    for pos in random.sample(range(81), 81 - DIFFICULTY_CLUES[difficulty]):
        puzzle[pos] = "."
    return "".join(puzzle)
