#!/usr/bin/env python3
"""Keep external skills cheap in the per-session skill listing.

Adds `disable-model-invocation: true` to the NAME_ONLY skills, so their
descriptions are not loaded into context and they run only when the user types
`/name`. Replaces the long descriptions of the SHORTER skills with a shorter one. Dry run by default; pass --apply to write. Skills that are not
installed are skipped. Re-run after updating one of these skills, because an
update restores the upstream frontmatter.
"""
import json
import os
import re
import sys
from pathlib import Path

NAME_ONLY = ["hallmark"]
SHORTER = {
    "unslop": "Rework an existing screen that looks AI-generated so it has its own character: spacing, color, icons, "
              "copy, type, layout, motion. Use when the user asks to unslop or fix the AI look, not for audit-only work.",
}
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
    for name, text_new in SHORTER.items():
        skill = HOME / "skills" / name / "SKILL.md"
        if not skill.exists():
            print(f"skip   {name} (not installed)")
            continue
        text = skill.read_text(encoding="utf-8")
        line = "description: " + json.dumps(text_new, ensure_ascii=False)
        if line in text:
            print(f"ok     {name}")
            continue
        print(f"{'shorten' if APPLY else 'would shorten'}  {name}")
        if APPLY:
            text = re.sub(r"^description:.*(?:\n[ \t]+\S.*)*$", lambda _: line, text, count=1, flags=re.M)
            skill.write_text(text, encoding="utf-8")
    if not APPLY:
        print("Dry run. Re-run with --apply to write.")


if __name__ == "__main__":
    main()
