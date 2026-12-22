#!/usr/bin/env python3
"""Build assets/kit-sans.woff2: the page font reduced to the characters it uses.

Source is Pretendard Variable (SIL OFL 1.1). The subset is renamed because
"Pretendard" is a reserved font name. Needs fonttools and brotli.

Usage: python3 scripts/build-font.py path/to/PretendardVariable.woff2
Run again after changing any text on the page.
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["index.html", "assets/data.js", "assets/samples.js", "assets/site.js", "assets/glass.js", "assets/guard.js"]

text = "".join((ROOT / p).read_text(encoding="utf-8") for p in PAGES)
chars = {ord(c) for c in text if ord(c) >= 0x20} | set(range(0x20, 0x7F))

font = instancer.instantiateVariableFont(TTFont(sys.argv[1]), {"wght": (400, 800)})
options = subset.Options()
options.flavor = "woff2"
options.layout_features = ["kern", "liga", "calt", "ccmp", "tnum", "mark", "mkmk"]
options.name_IDs = [0, 1, 2, 4, 6, 13, 14]
cut = subset.Subsetter(options)
cut.populate(unicodes=chars)
cut.subset(font)
for record in font["name"].names:
    if record.nameID in (1, 4):
        record.string = "Kit Sans"
    elif record.nameID == 6:
        record.string = "KitSans"
out = ROOT / "assets/kit-sans.woff2"
subset.save_font(font, str(out), options)
print(f"{len(chars)} characters, {out.stat().st_size // 1024} KB")
