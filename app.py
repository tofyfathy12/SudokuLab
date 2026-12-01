"""Flask entry point: run with ``python app.py`` or ``flask run``"""

from solver import create_app

app = create_app()


def main() -> None:
    app.run()


if __name__ == "__main__":
    main()
