#!/usr/bin/env python3
"""Build the page fonts, each reduced to the characters it has to draw.

  kit-display.woff2    titles and 3D letters  Paperlogy 8 ExtraBold
  kit-sans.woff2       first screen           Pretendard Variable, weight 400-800
  kit-sans-rest.woff2  everything below it    Pretendard Variable, weight 400-800
  kit-mono.woff2       commands               JetBrains Mono Variable, no ligatures

The first two are preloaded. The other two are declared in assets/type.css,
which site.js adds once the 3D is running, so they never delay the first
screen. This script writes type.css and the first @font-face in site.css.

All sources are SIL OFL 1.1; see the LICENSE files next to the fonts. The
subsets are renamed ("Pretendard" is a reserved font name). Needs fonttools
and brotli.

Usage: python3 scripts/build-font.py [--sans FILE] [--display FILE] [--mono FILE]
Run again with all three after changing any text on the page.
"""
import argparse
import re
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["index.html", "assets/data.js", "assets/samples.js", "assets/site.js", "assets/glass.js", "assets/guard.js"]
ASCII = set(range(0x20, 0x7F))
page = {p: (ROOT / p).read_text(encoding="utf-8") for p in PAGES}


def chars(text):
    return {ord(c) for c in text if ord(c) >= 0x20}


def plain(html):
    return re.sub(r"<[^>]+>", "", html).replace("&nbsp;", " ")


used = chars("".join(page.values())) | ASCII
# titles: h1-h3, the brand, and what site.js and glass.js set in Kit Display
titles = "".join(plain(m) for m in re.findall(r"<h[123][^>]*>.*?</h[123]>", page["index.html"], re.S))
titles += "".join(re.findall(r'"(?:bins|group)":\s*(\[[^\]]*\]|"[^"]*")', page["assets/data.js"]))
titles += "".join(re.findall(r"TEXTS = \{.*?\} \};", page["assets/glass.js"], re.S)) + "명령을 기다립니다 막았습니다 지나갑니다 새 세션 지금 대화 배"
titles = chars(titles) | ASCII
# first screen: from the header to the end of the first scene
first = chars(plain(page["index.html"].split("<header", 1)[1].split("</section>", 1)[0])) | ASCII


def ranges(points):
    points, out = sorted(points), []
    for p in points:
        if out and p == out[-1][1] + 1:
            out[-1][1] = p
        else:
            out.append([p, p])
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in out)


def build(source, name, chars, features, weights=None, file=None):
    font = TTFont(source)
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = features
    options.name_IDs = [0, 1, 2, 4, 6, 13, 14]
    cut = subset.Subsetter(options)
    cut.populate(unicodes=chars)
    cut.subset(font)
    if weights and "fvar" in font and any(a.axisTag == "wght" and (a.minValue, a.maxValue) != weights for a in font["fvar"].axes):
        font = instancer.instantiateVariableFont(font, {"wght": weights})
    for record in font["name"].names:
        if record.nameID in (1, 4):
            record.string = name
        elif record.nameID == 6:
            record.string = name.replace(" ", "")
    out = ROOT / "assets" / ((file or name.lower().replace(" ", "-")) + ".woff2")
    subset.save_font(font, str(out), options)
    missing = "".join(chr(c) for c in sorted(chars - set(font.getBestCmap())))
    print(f"{out.name}: {out.stat().st_size // 1024} KB" + (f", not in source: {missing}" if missing else ""))


args = argparse.ArgumentParser()
for flag in ("--sans", "--display", "--mono"):
    args.add_argument(flag)
args = args.parse_args()
marks = ["kern", "ccmp", "mark", "mkmk"]
if args.sans:
    build(args.sans, "Kit Sans", used - first, marks + ["liga", "calt", "tnum"], (400, 800), "kit-sans-rest")
    build(args.sans, "Kit Sans", first, marks + ["liga", "calt", "tnum"], (400, 800))
    face = '@font-face { font-family: "Kit Sans"; src: url(%s) format("woff2"); font-weight: 400 800; font-display: swap; unicode-range: %s; }'
    css = ROOT / "assets/site.css"
    css.write_text(re.sub(r"(/\* first:start \*/\n).*?(/\* first:end \*/)", lambda m: m[1] + face % ("kit-sans.woff2", ranges(first)) + "\n" + m[2], css.read_text(encoding="utf-8"), flags=re.S), encoding="utf-8")
    (ROOT / "assets/type.css").write_text("/* scripts/build-font.py가 쓴다 */\n" + face % ("kit-sans-rest.woff2", ranges(used - first)) + '\n@font-face { font-family: "Kit Mono"; src: url(kit-mono.woff2) format("woff2"); font-weight: 400 600; font-display: swap; }\n', encoding="utf-8")
if args.display:
    build(args.display, "Kit Display", titles, marks + ["tnum"])
if args.mono:
    build(args.mono, "Kit Mono", ASCII, marks, (400, 600))
