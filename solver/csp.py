from collections import deque

# 9-bit mask: bit (d - 1) represents digit d in 1..9
ALL_DIGITS = 0b111111111

def init_domains(board: str) -> dict[int, int]:
    """Map variables 0..80 to 9-bit domain bitmasks from an 81-char board string"""
    if len(board) != 81:
        raise ValueError(f"Expected 81-character board, got {len(board)}")
    domains: dict[int, int] = {}
    for var, ch in enumerate(board):
        if "1" <= ch <= "9":
            domains[var] = 1 << (int(ch) - 1)
        elif ch in (".", "0"):
            domains[var] = ALL_DIGITS
        else:
            raise ValueError(f"Invalid board character {ch!r} at index {var}")
    return domains


def get_neighbor_arcs(node: int) -> list[tuple[int, int]]:
    row, col = divmod(node, 9)
    box_row = (row // 3) * 3
    box_col = (col // 3) * 3

    seen: set[int] = set()
    arcs: list[tuple[int, int]] = []

    def add_neighbor(neighbour: int) -> None:
        if neighbour != node and neighbour not in seen:
            seen.add(neighbour)
            arcs.append((neighbour, node))

    for i in range(9):
        add_neighbor(row * 9 + i)
        add_neighbor(i * 9 + col)

    for r in range(box_row, box_row + 3):
        for c in range(box_col, box_col + 3):
            add_neighbor(r * 9 + c)

    return arcs


def revise(domains: dict[int, int], xi: int, xj: int) -> bool:
    """remove values in domain of xi with no consistent value in domain of xj"""
    revised = False
    di = domains[xi]
    dj = domains[xj]
    for d in range(9):
        bit = 1 << d
        if di & bit:
            # binary constraint xi != xj is consistent y exists iff dj has another bit set
            if (dj & ~bit) == 0:
                domains[xi] &= ~bit
                revised = True
    return revised


def mask_to_digits(mask: int) -> list[int]:
    return [d + 1 for d in range(9) if mask & (1 << d)]


def ac3(domains: dict[int, int], trace: list[dict] | None = None) -> bool:
    queue: deque[tuple[int, int]] = deque()
    for var in range(81):
        queue.extend(get_neighbor_arcs(var))
    # track queued arcs so unchanged duplicates aren't re-added during initial pass
    in_queue: set[tuple[int, int]] = set(queue)

    while queue:
        xi, xj = queue.popleft()
        in_queue.remove((xi, xj))
        before = domains[xi]
        if revise(domains, xi, xj):
            enqueued = (
                [(xk, xi) for xk, _ in get_neighbor_arcs(xi) if xk != xj and (xk, xi) not in in_queue]
                if domains[xi]
                else []
            )
            if trace is not None:
                digits = mask_to_digits(domains[xi])
                trace.append({
                    "phase": "ac3",
                    "revised": True,
                    "cell": xi,
                    "peer": xj,
                    "removed": mask_to_digits(before & ~domains[xi]),
                    "domain": digits,
                    "value": digits[0] if len(digits) == 1 else None,
                    "enqueued": enqueued,
                })
            if domains[xi] == 0:
                return False
            queue.extend(enqueued)
            in_queue.update(enqueued)
        elif trace is not None:
            trace.append({
                "phase": "ac3",
                "revised": False,
                "cell": xi,
                "peer": xj,
                "value": None,
                "enqueued": [],
            })
    return True


def assignment_to_board(assignment: dict[int, int]) -> str:
    return "".join(str(assignment[v].bit_length()) for v in range(81))
