#!/usr/bin/env python3
"""Create an isolated Godot project from a validated GameForge AI game spec."""
from __future__ import annotations
import argparse, json, re, shutil, sys
from pathlib import Path
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
TEMPLATES = {"platformer_2d": "godot-2d", "top_down_2d": "godot-top-down-2d"}

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--spec", default="templates/game-spec.example.json")
    parser.add_argument("--template", help="Optional explicit template override.")
    parser.add_argument("--output", default="build/generated")
    args = parser.parse_args()
    spec_path = (ROOT / args.spec).resolve()
    output_root = (ROOT / args.output).resolve()
    try:
        schema = json.loads((ROOT / "schemas/game-spec.schema.json").read_text(encoding="utf-8"))
        spec = json.loads(spec_path.read_text(encoding="utf-8"))
        Draft202012Validator(schema).validate(spec)
    except Exception as exc:
        print(f"Cannot generate project: specification validation failed: {exc}", file=sys.stderr)
        return 2
    game = spec["game"]
    game_id, title, template_id = game["id"], game["title"], game["template_id"]
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", game_id):
        print("Invalid game id.", file=sys.stderr); return 2
    template_name = args.template or TEMPLATES.get(template_id)
    if template_name not in TEMPLATES.values():
        print(f"Unsupported template: {template_name}", file=sys.stderr); return 2
    if args.template and args.template != TEMPLATES[template_id]:
        print("Template override conflicts with game.template_id.", file=sys.stderr); return 2
    template_path = ROOT / "templates" / template_name
    if not template_path.is_dir():
        print(f"Template directory not found: {template_path}", file=sys.stderr); return 2
    output_root.mkdir(parents=True, exist_ok=True)
    destination = output_root / game_id
    if destination.exists():
        print(f"Refusing to overwrite existing project: {destination}", file=sys.stderr); return 3
    shutil.copytree(template_path, destination)
    shared_components = ROOT / "scripts" / "components"
    if shared_components.is_dir():
        shutil.copytree(shared_components, destination / "scripts" / "components", dirs_exist_ok=True)
    project_file = destination / "project.godot"
    project_text, replacements = re.subn(r'^config/name=.*$', "config/name=" + json.dumps(title, ensure_ascii=False),
        project_file.read_text(encoding="utf-8"), count=1, flags=re.MULTILINE)
    if replacements != 1:
        shutil.rmtree(destination)
        print("Template project.godot is missing config/name.", file=sys.stderr); return 4
    project_file.write_text(project_text, encoding="utf-8")
    metadata_dir = destination / "gameforge"; metadata_dir.mkdir()
    (metadata_dir / "game_spec.json").write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    platforms = ", ".join(spec["target"]["platforms"])
    (destination / "README.md").write_text(
        f"# {title}\n\n{game['summary']}\n\n- Game ID: `{game_id}`\n- Template: `{template_id}`\n"
        f"- Dimension: {spec['target']['dimension']}\n- Target platforms: {platforms}\n\n"
        "Generated from a validated GameForge AI specification. The selected template is a playable foundation, "
        "not an arbitrary-mechanics generator. Only documented template types are currently supported.\n",
        encoding="utf-8")
    print(f"Generated {template_id} project: {destination}")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
