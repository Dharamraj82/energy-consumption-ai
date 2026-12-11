"""Unified entry point to verify, test, train, tune, or serve the ML service."""

import argparse
import subprocess
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent
HOURLY_DATASET = PROJECT_ROOT / "data" / "processed" / "hourly_consumption.csv"
RAW_DATASET = PROJECT_ROOT / "data" / "raw" / "household_power_consumption.txt"
TUNED_MODEL = PROJECT_ROOT / "models" / "random_forest_tuned.joblib"
LEGACY_CLEANED_DATASET = PROJECT_ROOT / "data" / "processed" / "cleaned_dataset.csv"
LEGACY_NOTEBOOKS = (
    "notebooks/04_eda.ipynb",
    "notebooks/05_feature_engineering.ipynb",
    "notebooks/06_baseline_models.ipynb",
)


def run_step(name: str, command: list[str]) -> None:
    """Run one workflow step and stop immediately if it fails."""
    print(f"\n=== {name} ===", flush=True)
    subprocess.run(command, cwd=PROJECT_ROOT, check=True)


def check_artifacts() -> None:
    """Verify required dataset and trained model artifacts for the hourly pipeline."""
    if not HOURLY_DATASET.is_file() and not RAW_DATASET.is_file():
        raise FileNotFoundError(
            f"Hourly dataset not found at {HOURLY_DATASET} and raw UCI file missing at {RAW_DATASET}."
        )
    print(f"Dataset ready : {HOURLY_DATASET if HOURLY_DATASET.is_file() else RAW_DATASET}")
    if TUNED_MODEL.is_file():
        size_mb = TUNED_MODEL.stat().st_size / (1024 * 1024)
        print(f"Tuned model   : {TUNED_MODEL} ({size_mb:.2f} MB)")
    else:
        print(
            f"Warning: Tuned model missing at {TUNED_MODEL}. "
            "Run `python start.py --tune` to generate it."
        )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run ML service tests, training, tuning, or launch the FastAPI server."
    )
    parser.add_argument("--serve", action="store_true", help="Start the FastAPI server on 127.0.0.1:8000")
    parser.add_argument("--host", default="127.0.0.1", help="Host for --serve (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port for --serve (default: 8000)")
    parser.add_argument("--train", acion="store_true", help="Run scripts/train_model.py benchmark")
    parser.add_argument("--tune", action="store_true", help="Run scripts/tune_model.py hyperparameter search")
    parser.add_argument(
        "--legacy-notebooks",
        action="store_true",
        help="Execute legacy Milestone 2 notebooks (requires data/processed/cleaned_dataset.csv)",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    check_artifacts()

    if args.serve:
        run_step(
            f"Start FastAPI server on http://{args.host}:{args.port}",
            [
                sys.executable,
                "-m",
                "uvicorn",
                "src.api.main:app",
                "--host",
                args.host,
                "--port",
                str(args.port),
            ],
        )
        return

    if args.train:
        run_step("Train and benchmark models", [sys.executable, "scripts/train_model.py"])

    if args.tune:
        run_step("Run Random Forest hyperparameter tuning", [sys.executable, "scripts/tune_model.py"])

    if args.legacy_notebooks:
        if not LEGACY_CLEANED_DATASET.is_file():
            raise FileNotFoundError(
                f"Legacy cleaned dataset not found: {LEGACY_CLEANED_DATASET}. "
                "Run `python -m src.data.validate_data` and `python -m src.data.clean_data` first."
            )
        import tempfile

        with tempfile.TemporaryDirectory(prefix="energy-ml-notebooks-") as output_dir:
            for notebook in LEGACY_NOTEBOOKS:
                run_step(
                    f"Execute {notebook}",
                    [
                        sys.executable,
                        "-m",
                        "jupyter",
                        "nbconvert",
                        "--to",
                        "notebook",
                        "--execute",
                        "--output-dir",
                        output_dir,
                        notebook,
                    ],
                )

    run_step(
        "Run unit and API tests",
        [sys.executable, "-u", "-m", "unittest", "discover", "-s", "tests", "-v"],
    )
    print("\nAll checks passed. Start the API anytime with: python start.py --serve", flush=True)


if __name__ == "__main__":
    main()
