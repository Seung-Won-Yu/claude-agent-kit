#!/usr/bin/env python3
"""Build the three page fonts, each reduced to the characters the page uses.

  kit-sans.woff2     body     Pretendard Variable, weight 400-800
  kit-display.woff2  titles   Paperlogy 8 ExtraBold, also the 3D letters
  kit-mono.woff2     commands JetBrains Mono Variable, no ligatures

All sources are SIL OFL 1.1; see the LICENSE files next to the fonts. The
subsets are renamed ("Pretendard" is a reserved font name). Needs fonttools
and brotli.

Usage: python3 scripts/build-font.py [--sans FILE] [--display FILE] [--mono FILE]
Run again with all three after changing any text on the page.
"""
import argparse
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["index.html", "assets/data.js", "assets/samples.js", "assets/site.js", "assets/glass.js", "assets/guard.js"]
ASCII = set(range(0x20, 0x7F))

text = "".join((ROOT / p).read_text(encoding="utf-8") for p in PAGES)
used = {ord(c) for c in text if ord(c) >= 0x20} | ASCII


def build(source, name, chars, features, weights=None):
    font = TTFont(source)
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = features
    options.name_IDs = [0, 1, 2, 4, 6, 13, 14]
    cut = subset.Subsetter(options)
    cut.populate(unicodes=chars)
    cut.subset(font)
    if weights:
        font = instancer.instantiateVariableFont(font, {"wght": weights})
    for record in font["name"].names:
        if record.nameID in (1, 4):
            record.string = name
        elif record.nameID == 6:
            record.string = name.replace(" ", "")
    out = ROOT / "assets" / (name.lower().replace(" ", "-") + ".woff2")
    subset.save_font(font, str(out), options)
    missing = "".join(chr(c) for c in sorted(chars - set(font.getBestCmap())))
    print(f"{out.name}: {out.stat().st_size // 1024} KB" + (f", not in source: {missing}" if missing else ""))


args = argparse.ArgumentParser()
for flag in ("--sans", "--display", "--mono"):
    args.add_argument(flag)
args = args.parse_args()
marks = ["kern", "ccmp", "mark", "mkmk"]
if args.sans:
    build(args.sans, "Kit Sans", used, marks + ["liga", "calt", "tnum"], (400, 800))
if args.display:
    build(args.display, "Kit Display", used, marks + ["tnum"])
if args.mono:
    build(args.mono, "Kit Mono", ASCII, marks, (400, 600))
