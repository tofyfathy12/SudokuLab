"""Flask application factory and API routes for the Sudoku CSP lab"""

from flask import Flask, jsonify, render_template, request

from solver.puzzle import DIFFICULTY_CLUES, generate_puzzle, solve_with_trace


def create_app() -> Flask:
    app = Flask(__name__, template_folder="../templates", static_folder="../static")

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.post("/api/puzzles")
    def create_puzzle():
        data = request.get_json(silent=True) or {}
        difficulty = data.get("difficulty", "easy")
        if difficulty not in DIFFICULTY_CLUES:
            return jsonify({"error": f"Unknown difficulty: {difficulty}"}), 400
        return jsonify({"board": generate_puzzle(difficulty), "difficulty": difficulty})

    @app.post("/api/solve")
    def solve_puzzle():
        data = request.get_json(silent=True) or {}
        board = data.get("board", "")
        if not isinstance(board, str):
            return jsonify({"error": "Board must be an 81-character string"}), 400
        try:
            result = solve_with_trace(board)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        if result is None:
            return jsonify({"error": "This puzzle has no valid solution"}), 422
        return jsonify(result)

    return app
