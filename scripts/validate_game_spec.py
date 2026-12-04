#!/usr/bin/env python3
"""Validate GameForge AI game-spec JSON files against the shared schema."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--schema", default="schemas/game-spec.schema.json")
    parser.add_argument("specs", nargs="+")
    args = parser.parse_args()

    schema_path = Path(args.schema)
    try:
        schema = json.loads(schema_path.read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(schema)
    except Exception as exc:
        print(f"Invalid schema {schema_path}: {exc}", file=sys.stderr)
        return 2

    validator = Draft202012Validator(schema)
    failed = False
    for raw_path in args.specs:
        path = Path(raw_path)
        try:
            instance = json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"FAIL {path}: invalid JSON: {exc}", file=sys.stderr)
            failed = True
            continue

        errors = sorted(validator.iter_errors(instance), key=lambda error: list(error.absolute_path))
        if errors:
            failed = True
            for error in errors:
                location = ".".join(str(part) for part in error.absolute_path) or "<root>"
                print(f"FAIL {path} at {location}: {error.message}", file=sys.stderr)
        else:
            print(f"PASS {path}")

    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
