#!/usr/bin/env python3
"""Check that the kit is internally consistent. No network, no model calls.

1. Every skill folder has a SKILL.md whose frontmatter name matches the folder
   and has a description.
2. Every agent has name, description and a model.
3. Every skill or agent that CLAUDE.md section 7 routes to exists in this
   repository, in the pinned lock, in the documented external list, or is a
   Claude Code built-in.
4. No personal paths or account names are left in the tree.
5. Every Korean letter on the page is in the page fonts, and the fonts that
   load before the first screen stay small.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILTIN = {
    "code-review", "claude-api", "dataviz", "general-purpose", "Explore", "Plan",
    "frontend-design:frontend-design",
    "anthropic-skills:docx", "anthropic-skills:pptx", "anthropic-skills:xlsx",
    "anthropic-skills:pdf", "anthropic-skills:deep-research",
}
NOT_NAMES = {"file:line", "opus", "sonnet", "haiku", "primary"}
PERSONAL = re.compile(r"/Users/[a-z]|@naver\.com|yu-reka|aica-site")
errors = []


def frontmatter(path):
    text = path.read_text(encoding="utf-8")
    match = re.match(r"---\n(.*?)\n---", text, re.S)
    if not match:
        errors.append(f"{path.relative_to(ROOT)}: no frontmatter")
        return {}
    fields = {}
    for line in match.group(1).splitlines():
        key = re.match(r"^([A-Za-z_-]+):\s*(.*)$", line)
        if key:
            fields[key.group(1)] = key.group(2)
    return fields


skills = set()
for folder in sorted((ROOT / "skills").iterdir()):
    if not folder.is_dir():
        continue
    fields = frontmatter(folder / "SKILL.md")
    skills.add(folder.name)
    if fields.get("name", "").strip("'\"") != folder.name:
        errors.append(f"skills/{folder.name}: frontmatter name does not match folder")
    if "description" not in fields:
        errors.append(f"skills/{folder.name}: no description")

agents = set()
for path in sorted((ROOT / "agents").glob("*.md")):
    fields = frontmatter(path)
    agents.add(path.stem)
    for key in ("name", "description", "model"):
        if key not in fields:
            errors.append(f"agents/{path.name}: no {key}")

lock = set(json.loads((ROOT / "scripts" / "specialists.lock.json").read_text()))
external = set(re.findall(r"^\| `([a-z0-9-]+)` \|", (ROOT / "docs" / "external-skills.md").read_text(encoding="utf-8"), re.M))

claude_md = (ROOT / "CLAUDE.md").read_text(encoding="utf-8")
section = claude_md.split("## 7.", 1)[1].split("\n## 8.", 1)[0]
known = skills | agents | lock | external | BUILTIN
for name in sorted(set(re.findall(r"`([A-Za-z][A-Za-z0-9:-]+)`", section))):
    if name in NOT_NAMES or name.startswith(("anthropic-skills:", "/")):
        continue
    if name not in known and re.search(r"→[^\n]*`" + re.escape(name) + "`", section):
        errors.append(f"CLAUDE.md §7 routes to `{name}`, which this kit does not provide or document")

assets = ROOT / "assets"
css = "".join((assets / f).read_text(encoding="utf-8") for f in ("site.css", "type.css"))
drawn = set()
for low, high in re.findall(r"U\+([0-9A-F]+)(?:-([0-9A-F]+))?", css):
    drawn |= set(range(int(low, 16), int(high or low, 16) + 1))
page = (ROOT / "index.html").read_text(encoding="utf-8") + "".join((assets / f).read_text(encoding="utf-8") for f in ("data.js", "samples.js", "site.js"))
missing = sorted({c for c in page if "가" <= c <= "힣" and ord(c) not in drawn})
if missing:
    errors.append(f"assets: letters missing from the page fonts, run scripts/build-font.py: {''.join(missing)}")
first_load = sum((assets / f).stat().st_size for f in ("kit-display.woff2", "kit-sans.woff2"))
if first_load > 50_000:
    errors.append(f"assets: first-screen fonts are {first_load // 1000} KB, over the 50 KB budget")

for path in ROOT.rglob("*"):
    if path.is_file() and ".git" not in path.parts and path.suffix in {".md", ".json", ".py", ".sh", ".txt"}:
        if path.name == "validate.py":
            continue
        for number, line in enumerate(path.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
            if PERSONAL.search(line):
                errors.append(f"{path.relative_to(ROOT)}:{number}: personal path or account name")

print(f"skills {len(skills)}, agents {len(agents)}, pinned {len(lock)}, external {len(external)}")
if errors:
    print("\n".join(errors))
    sys.exit(1)
print("OK")
