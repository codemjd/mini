import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GENERATOR = ROOT / "scripts" / "generate_game.py"

class GeneratorTests(unittest.TestCase):
    def run_generator(self, spec_path, output):
        return subprocess.run([sys.executable, str(GENERATOR), "--spec", str(spec_path.relative_to(ROOT)),
            "--output", str(output.relative_to(ROOT))], cwd=ROOT, text=True, capture_output=True)

    def test_selects_both_templates_and_writes_metadata(self):
        for spec_name, game_id, template_id in [
            ("game-spec.example.json", "crystal-runner", "platformer_2d"),
            ("game-spec.top-down.example.json", "crystal-quest-topdown", "top_down_2d")]:
            with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
                output = Path(tmp) / "generated"
                result = self.run_generator(ROOT / "templates" / spec_name, output)
                self.assertEqual(result.returncode, 0, result.stderr)
                project = output / game_id
                self.assertTrue((project / "project.godot").is_file())
                self.assertTrue((project / "scripts" / "components" / "health_component.gd").is_file())
                self.assertTrue((project / "scripts" / "components" / "chase_brain.gd").is_file())
                saved = json.loads((project / "gameforge" / "game_spec.json").read_text())
                self.assertEqual(saved["game"]["template_id"], template_id)
                self.assertIn('config/name="' + saved["game"]["title"] + '"', (project / "project.godot").read_text())

    def test_refuses_to_overwrite(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            output = Path(tmp) / "generated"
            self.assertEqual(self.run_generator(ROOT / "templates/game-spec.example.json", output).returncode, 0)
            self.assertEqual(self.run_generator(ROOT / "templates/game-spec.example.json", output).returncode, 3)

    def test_rejects_invalid_spec(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            bad = Path(tmp) / "invalid.json"
            bad.write_text('{"schema_version":"1.0"}')
            self.assertEqual(self.run_generator(bad, Path(tmp) / "generated").returncode, 2)

if __name__ == "__main__":
    unittest.main()
