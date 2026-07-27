"""Fetch the three source datasets into ``data/raw/``.

The raw files are small (under 100 KB in total) and are committed to the
repository so a clone is immediately runnable offline. This module exists so
the provenance of each file is executable rather than folklore: running it
reproduces exactly what is checked in, from the canonical upstream URL.

Usage::

    python -m risklens.data.download          # skip files already present
    python -m risklens.data.download --force  # re-fetch everything
"""

from __future__ import annotations

import argparse
import hashlib
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from ..config import RAW_DATA_DIR, ensure_dirs


@dataclass(frozen=True)
class Source:
    filename: str
    url: str
    description: str
    #: Number of data rows expected after download, used as a sanity check.
    expected_rows: int
    has_header: bool


SOURCES: tuple[Source, ...] = (
    Source(
        filename="pima_diabetes.csv",
        url="https://raw.githubusercontent.com/plotly/datasets/master/diabetes.csv",
        description="Pima Indians Diabetes Database (768 records, 8 features)",
        expected_rows=768,
        has_header=True,
    ),
    Source(
        filename="heart_cleveland.csv",
        url=(
            "https://archive.ics.uci.edu/ml/machine-learning-databases/"
            "heart-disease/processed.cleveland.data"
        ),
        description="UCI Heart Disease, Cleveland subset (303 records, 13 features)",
        expected_rows=303,
        has_header=False,
    ),
    Source(
        filename="parkinsons.csv",
        url=(
            "https://archive.ics.uci.edu/ml/machine-learning-databases/parkinsons/parkinsons.data"
        ),
        description="Oxford Parkinson's Disease Detection Dataset (195 recordings)",
        expected_rows=195,
        has_header=True,
    ),
)


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def fetch(source: Source, dest_dir: Path, force: bool = False) -> Path:
    dest = dest_dir / source.filename

    if dest.exists() and not force:
        print(f"  = {source.filename:<24} already present ({dest.stat().st_size:,} bytes)")
        return dest

    print(f"  > {source.filename:<24} downloading from {source.url}")
    try:
        with urllib.request.urlopen(source.url, timeout=60) as response:
            payload = response.read()
    except (urllib.error.URLError, TimeoutError) as exc:
        raise RuntimeError(f"Could not download {source.url}: {exc}") from exc

    text = payload.decode("utf-8")
    rows = [line for line in text.splitlines() if line.strip()]
    if source.has_header:
        rows = rows[1:]

    if len(rows) != source.expected_rows:
        raise RuntimeError(
            f"{source.filename}: expected {source.expected_rows} data rows, "
            f"got {len(rows)}. Upstream file may have changed; inspect before using."
        )

    dest.write_text(text, encoding="utf-8")
    print(f"    {len(rows)} rows, sha256 {sha256(dest)[:16]}...")
    return dest


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="re-download files that already exist")
    parser.add_argument("--dest", type=Path, default=RAW_DATA_DIR, help="destination directory")
    args = parser.parse_args(argv)

    ensure_dirs()
    args.dest.mkdir(parents=True, exist_ok=True)

    print(f"Fetching {len(SOURCES)} datasets into {args.dest}")
    for source in SOURCES:
        try:
            fetch(source, args.dest, force=args.force)
        except RuntimeError as exc:
            print(f"    FAILED: {exc}", file=sys.stderr)
            return 1
    print("Done.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
