#!/usr/bin/env python3
"""Install the pinned third-party skills listed in specialists.lock.json.

Dry run by default; pass --apply to write. Each file is fetched from the pinned
commit with the GitHub CLI and its SHA-256 is compared with the lock before
anything is written. Only the listed files are fetched; nothing is executed.
"""
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOME = Path(os.environ.get("CLAUDE_CONFIG_DIR", Path.home() / ".claude"))
APPLY = "--apply" in sys.argv


def fetch(repo, ref, path):
    out = subprocess.check_output(
        ["gh", "api", f"repos/{repo}/contents/{path}?ref={ref}", "--jq", ".content"],
        text=True,
    )
    return base64.b64decode(out)


def main():
    lock = json.loads((ROOT / "scripts" / "specialists.lock.json").read_text())
    stamp = time.strftime("%Y%m%d-%H%M%S")
    for name, spec in lock.items():
        blobs = {}
        for rel, want in spec["files"].items():
            data = fetch(spec["repo"], spec["ref"], f'{spec["path"]}/{rel}')
            got = hashlib.sha256(data).hexdigest()
            if got != want:
                sys.exit(
                    f"{name}/{rel}: SHA-256 mismatch "
                    f"(lock {want[:12]}, got {got[:12]}). Nothing written."
                )
            blobs[rel] = data
        dest = HOME / "skills" / name
        print(f"{name}: {len(blobs)} files verified at {spec['ref'][:7]} -> {dest}")
        if not APPLY:
            continue
        if dest.exists():
            backup = HOME / "backups" / f"claude-agent-kit-{stamp}" / "skills" / name
            backup.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(dest), str(backup))
        for rel, data in blobs.items():
            target = dest / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
        override = spec.get("description_override")
        if override:
            skill = dest / "SKILL.md"
            text = re.sub(
                r"^description:.*(?:\n[ \t]+\S.*)*$",  # also folded, multi-line values
                lambda _: "description: " + override,
                skill.read_text(encoding="utf-8"),
                count=1,
                flags=re.M,
            )
            skill.write_text(text, encoding="utf-8")
    if not APPLY:
        print("Dry run. Re-run with --apply to install.")


if __name__ == "__main__":
    main()
