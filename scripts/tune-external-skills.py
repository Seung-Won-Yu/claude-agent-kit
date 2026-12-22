#!/usr/bin/env python3
"""Hide name-only external skills from the per-session skill listing.

Adds `disable-model-invocation: true` to the installed skills listed below, so
their descriptions are not loaded into context and they run only when the user
types `/name`. Dry run by default; pass --apply to write. Skills that are not
installed are skipped. Re-run after updating one of these skills, because an
update restores the upstream frontmatter.
"""
import os
import sys
from pathlib import Path

NAME_ONLY = ["hallmark", "hairline-create", "hairline-adopt", "astryx", "21st", "21st-ai"]
HOME = Path(os.environ.get("CLAUDE_CONFIG_DIR", Path.home() / ".claude"))
APPLY = "--apply" in sys.argv
FLAG = "disable-model-invocation: true"


def main():
    for name in NAME_ONLY:
        skill = HOME / "skills" / name / "SKILL.md"
        if not skill.exists():
            print(f"skip   {name} (not installed)")
            continue
        text = skill.read_text(encoding="utf-8")
        if not text.startswith("---\n") or "\n---" not in text[4:]:
            print(f"skip   {name} (no frontmatter)")
            continue
        end = text.index("\n---", 4)
        if "disable-model-invocation" in text[4:end]:
            print(f"ok     {name}")
            continue
        print(f"{'set' if APPLY else 'would set'}  {name}")
        if APPLY:
            skill.write_text(text[:end] + "\n" + FLAG + text[end:], encoding="utf-8")
    if not APPLY:
        print("Dry run. Re-run with --apply to write.")


if __name__ == "__main__":
    main()
