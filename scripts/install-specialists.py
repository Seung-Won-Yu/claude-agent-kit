#!/usr/bin/env python3
"""Install the pinned third-party skills listed in specialists.lock.json.

Dry run by default; pass --apply to write. Every file is fetched with curl from
the pinned commit and its SHA-256 is compared with the lock before anything is
written. Only the listed files are fetched; nothing is executed.

  install-specialists.py                    check every skill, write nothing
  install-specialists.py --apply            install or replace every skill
  install-specialists.py --apply --missing  install only skills not there yet
  install-specialists.py --apply better-layout gestures   only these

A replaced skill is moved to backups/claude-agent-kit-<time>/ first.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
HOME = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude")
APPLY = "--apply" in sys.argv
MISSING = "--missing" in sys.argv
NAMES = [a for a in sys.argv[1:] if not a.startswith("--")]


def plan(name, spec):
    """Yield (path in the source repository, path under HOME, SHA-256)."""
    for rel, sha in spec["files"].items():
        yield f'{spec["path"]}/{rel}', f"skills/{name}/{rel}", sha
    for source, extra in spec.get("also", {}).items():  # license file, agents
        yield source, extra["to"], extra["sha256"]


def download(wanted, folder):
    """Fetch all files in one curl run, so the connection is reused."""
    config = []
    for number, (repo, ref, source, _, _) in enumerate(wanted):
        config.append(f'url = "https://raw.githubusercontent.com/{repo}/{ref}/{quote(source)}"')
        config.append(f'output = "{folder}/{number}"')
    subprocess.run(
        ["curl", "-fsSL", "--retry", "3", "--parallel", "--parallel-max", "16", "-K", "-"],
        input="\n".join(config), text=True, check=False,  # the hashes below decide
    )


def back_up(relative, stamp):
    target = HOME / relative
    if target.exists():
        backup = HOME / "backups" / f"claude-agent-kit-{stamp}" / relative
        backup.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(target), str(backup))


def main():
    lock = json.loads((ROOT / "scripts" / "specialists.lock.json").read_text(encoding="utf-8"))
    unknown = sorted(set(NAMES) - set(lock))
    if unknown:
        sys.exit(f"Not in the lock: {', '.join(unknown)}")
    chosen = {name: spec for name, spec in lock.items() if not NAMES or name in NAMES}
    if MISSING:
        chosen = {name: spec for name, spec in chosen.items() if not (HOME / "skills" / name).exists()}
    wanted = [(spec["repo"], spec["ref"], *item) for name, spec in chosen.items() for item in plan(name, spec)]
    if not wanted:
        print("Every pinned skill is already installed.")
        return

    with tempfile.TemporaryDirectory() as folder:
        download(wanted, folder)
        blobs, bad = {}, []
        for number, (repo, ref, source, target, want) in enumerate(wanted):
            path = Path(folder) / str(number)
            data = path.read_bytes() if path.exists() else b""
            if hashlib.sha256(data).hexdigest() != want:
                bad.append(f"  {repo}@{ref[:7]} {source}: {'SHA-256 mismatch' if path.exists() else 'not downloaded'}")
            blobs[target] = data
    if bad:
        sys.exit("Nothing written.\n" + "\n".join(bad))

    stamp = time.strftime("%Y%m%d-%H%M%S")
    for name, spec in chosen.items():
        targets = [target for _, target, _ in plan(name, spec)]
        print(f"{name}: {len(targets)} files verified at {spec['ref'][:7]}")
        if not APPLY:
            continue
        back_up(f"skills/{name}", stamp)
        for target in targets:
            if not target.startswith(f"skills/{name}/"):
                back_up(target, stamp)
            path = HOME / target
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(blobs[target])
        for rel in spec.get("executable", []):
            (HOME / "skills" / name / rel).chmod(0o755)
        override = spec.get("description_override")
        if override:
            skill = HOME / "skills" / name / "SKILL.md"
            text = re.sub(
                r"^description:.*(?:\n[ \t]+\S.*)*$",  # also folded, multi-line values
                lambda _: "description: " + override,
                skill.read_text(encoding="utf-8"),
                count=1,
                flags=re.M,
            )
            skill.write_text(text, encoding="utf-8")
    print(f"{len(chosen)} skills -> {HOME / 'skills'}" if APPLY else "Dry run. Re-run with --apply to install.")


if __name__ == "__main__":
    main()
