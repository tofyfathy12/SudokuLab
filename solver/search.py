from solver.csp import get_neighbor_arcs


def select_unassigned_variable(assignment: dict[int, int], domains: dict[int, int]) -> int:
    unassigned = (v for v in range(81) if v not in assignment)
    return min(unassigned, key=lambda v: domains[v].bit_count())


def order_domain_values(
    var: int, assignment: dict[int, int], domains: dict[int, int]
) -> list[int]:
    mask = domains[var]
    candidates = [1 << d for d in range(9) if mask & (1 << d)]
    unassigned_neighbours = [
        neighbour for neighbour, _ in get_neighbor_arcs(var) if neighbour not in assignment
    ]
    return sorted(
        candidates,
        key=lambda bit: sum(1 for neighbour in unassigned_neighbours if domains[neighbour] & bit),
    )


def forward_checking(
    domains: dict[int, int], var: int, value_bit: int, assignment: dict[int, int]
) -> dict[int, int] | None:
    pruned: dict[int, int] = {}
    for neighbour, _ in get_neighbor_arcs(var):
        if neighbour not in assignment and (domains[neighbour] & value_bit):
            domains[neighbour] &= ~value_bit
            pruned[neighbour] = value_bit
            if domains[neighbour] == 0:
                for restored_neighbour, bit in pruned.items():
                    domains[restored_neighbour] |= bit
                return None
    return pruned


def backtracking_search(
    domains: dict[int, int], trace: list[dict] | None = None
) -> dict[int, int] | None:
    return backtrack({}, domains, trace)


def backtrack(
    assignment: dict[int, int],
    domains: dict[int, int],
    trace: list[dict] | None = None,
) -> dict[int, int] | None:
    if len(assignment) == 81:
        return assignment

    var = select_unassigned_variable(assignment, domains) # MRV
    for value_bit in order_domain_values(var, assignment, domains): # LCV
        assignment[var] = value_bit
        saved_domain = domains[var]
        domains[var] = value_bit
        if trace is not None:
            trace.append({
                "phase": "assign",
                "cell": var,
                "value": value_bit.bit_length(),
            })

        pruned = forward_checking(domains, var, value_bit, assignment)
        if pruned is not None:
            result = backtrack(assignment, domains, trace)
            if result is not None:
                return result
            for neighbour, bit in pruned.items():
                domains[neighbour] |= bit

        if trace is not None:
            trace.append({"phase": "backtrack", "cell": var, "value": None})
        domains[var] = saved_domain
        del assignment[var]

    return None
