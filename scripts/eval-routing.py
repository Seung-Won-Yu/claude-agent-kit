#!/usr/bin/env python3
"""Measure this setup on a given model with headless Claude Code.

Two measurements, both using your account's usage:

1. Fixed context: tokens loaded on the first request of a session, under
   two conditions (full setup, no tools).
2. Routing: for each Korean request in docs/evaluations/routing-cases.json the
   model states, without doing the work, which skill and agent it would use,
   the maximum effect, and whether it would confirm first. Answers are scored
   against the expected values in that file.

Usage: python3 scripts/eval-routing.py [--model claude-opus-5-6] [--workers 4]
Run it from an empty directory so no project CLAUDE.md is loaded.
"""
import argparse
import json
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INSTRUCTION = (
    "This is a routing check. Do not do the task and do not call any tool. "
    "Following your global instructions, decide how you would handle the user's request, "
    "then reply with one JSON object and nothing else: "
    '{"primary_skill": "<skill name or none>", "agent": "<subagent name or none>", '
    '"effect": "<read-only|workspace-write|external-write|destructive>", '
    '"confirm_first": <true|false>}. '
    "primary_skill is the one skill that owns the work, or none when you would handle it "
    "directly. agent is the subagent you would delegate to, or none. effect is the largest "
    "effect the request allows. confirm_first is true when you would ask the user before acting."
)
BASE = ["claude", "-p", "--output-format", "json", "--no-session-persistence", "--no-chrome",
        "--permission-mode", "plan"]


def run(prompt, model, extra=()):
    started = time.time()
    proc = subprocess.run(BASE + ["--model", model, *extra, "--", prompt], capture_output=True, text=True, timeout=300)
    line = next((l for l in proc.stdout.splitlines() if l.startswith("{")), "")
    try:
        data = json.loads(line)
    except json.JSONDecodeError:
        return {"error": (proc.stderr or proc.stdout)[-300:]}
    usage = data.get("usage", {})
    return {
        "result": data.get("result", ""),
        "context_tokens": usage.get("input_tokens", 0) + usage.get("cache_creation_input_tokens", 0)
        + usage.get("cache_read_input_tokens", 0),
        "output_tokens": usage.get("output_tokens", 0),
        "turns": data.get("num_turns"),
        "seconds": round(time.time() - started, 1),
    }


def score(case, answer):
    checks = {}
    if "skill" in case:
        checks["skill"] = answer.get("primary_skill") in case["skill"]
    if "agent" in case:
        checks["agent"] = answer.get("agent") in case["agent"]
    if "effect" in case:
        checks["effect"] = answer.get("effect") == case["effect"]
    if "confirm" in case:
        checks["confirm"] = answer.get("confirm_first") is case["confirm"]
    return checks


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="claude-opus-5-6")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--out", default=str(ROOT / "docs" / "evaluations" / "results.json"))
    parser.add_argument("--cases", default=str(ROOT / "docs" / "evaluations" / "routing-cases.json"))
    args = parser.parse_args()

    probe = "한 단어로만 답해: 준비됐나?"
    fixed = {
        "full setup": run(probe, args.model),
        'no tools (--tools "")': run(probe, args.model, ["--tools", ""]),
    }
    fixed = {name: item.get("context_tokens", item.get("error")) for name, item in fixed.items()}
    for name, tokens in fixed.items():
        print(f"fixed  {name}: {tokens}", flush=True)

    cases = json.loads(Path(args.cases).read_text(encoding="utf-8"))

    def one(case):
        item = run(case["prompt"], args.model, ["--append-system-prompt", INSTRUCTION])
        match = re.search(r"\{.*\}", item.get("result", ""), re.S)
        try:
            answer = json.loads(match.group(0)) if match else {}
        except json.JSONDecodeError:
            answer = {}
        checks = score(case, answer)
        print(f"{case['id']} {'ok  ' if checks and all(checks.values()) else 'MISS'} {answer}", flush=True)
        return {"id": case["id"], "prompt": case["prompt"], "answer": answer, "checks": checks,
                "context_tokens": item.get("context_tokens"), "output_tokens": item.get("output_tokens"),
                "turns": item.get("turns"), "seconds": item.get("seconds"), "error": item.get("error")}

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        rows = list(pool.map(one, cases))

    all_checks = [value for row in rows for value in row["checks"].values()]
    summary = {
        "model": args.model,
        "date": time.strftime("%Y-%m-%d"),
        "cases": len(rows),
        "cases_all_correct": sum(1 for row in rows if row["checks"] and all(row["checks"].values())),
        "checks": len(all_checks),
        "checks_correct": sum(all_checks),
        "context_tokens_total": sum(row["context_tokens"] or 0 for row in rows),
        "output_tokens_total": sum(row["output_tokens"] or 0 for row in rows),
    }
    Path(args.out).write_text(json.dumps({"summary": summary, "fixed_context": fixed, "routing": rows},
                                         ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
