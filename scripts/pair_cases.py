#!/usr/bin/env python3
"""Build src/assets/pair.js, the data of the home page's swap experiment, from the real compiler.

    scripts/pair_cases.py [KURSAL]      KURSAL defaults to ../kursal/bin/kursal

Each case is a program, and whether the compiler must accept or reject it. The script runs `kursal lower`
on every program (a file named example.kur, so messages read `example::pair`) and fails if a verdict is
not the one expected. The page shows the programs, verdicts and messages this writes, so what a visitor
sees is what the compiler said, and the revision is recorded beside it.
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KURSAL = (Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / "kursal" / "bin" / "kursal").resolve()

def plain(t, f, e): return f"struct Item {{ id: u32 }}\n\nfn pair(a: Item, b: Item)\n    -> (Item, Item) {{\n    {e}\n}}\n"
def linear(e): return f"struct Item! {{ id: u32 }}\n\nfn pair(a: Item!, b: Item!)\n    -> (Item!, Item!) {{\n    {e}\n}}\n"
def branded(result, e): return f"forall 'k. struct Item! {{ id: u32 }}\n\nforall 'x, 'y.\nfn pair(a: Item!['x], b: Item!['y])\n    -> {result} {{\n    {e}\n}}\n"
XY = "(Item!['x], Item!['y])"
CASES = {
    "plain_keep": (plain(0, 0, "(a, b)"), True), "plain_swap": (plain(0, 0, "(b, a)"), True), "plain_twice": (plain(0, 0, "(a, a)"), True),
    "linear_keep": (linear("(a, b)"), True), "linear_swap": (linear("(b, a)"), True), "linear_twice": (linear("(a, a)"), False),
    "branded_keep": (branded(XY, "(a, b)"), True), "branded_swap": (branded(XY, "(b, a)"), False), "branded_twice": (branded(XY, "(a, a)"), False),
    "reversed": (branded("(Item!['y], Item!['x])", "(b, a)"), True),
    # The two cells of the table that the page does not show as a program of their own.
    "reversed_keep": (branded("(Item!['y], Item!['x])", "(a, b)"), False), "reversed_twice": (branded("(Item!['y], Item!['x])", "(a, a)"), False),
}

def lower(source):
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / "example.kur").write_text(source)
        r = subprocess.run([str(KURSAL), "lower", "example.kur"], cwd=d, capture_output=True, text=True)
    return r.returncode == 0, (r.stderr + r.stdout).strip()

out = {"programs": {}, "errors": {}}
for name, (source, accept) in CASES.items():
    ok, text = lower(source)
    if ok != accept:
        sys.exit(f"{name}: expected {'accepted' if accept else 'rejected'}, the compiler {'accepted' if ok else 'rejected'} it:\n{text}")
    out["programs"][name] = source
    if not ok:
        first = text.splitlines()[0]
        out["errors"][name] = re.sub(r"^.*?example\.kur:\d+:\d+: ", "", first)
git = subprocess.run(["git", "-C", str(KURSAL.parent.parent), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
out["revision"] = git
(ROOT / "src/assets/pair.js").write_text("window.PAIR = " + json.dumps(out, indent=1) + ";\n")
print(f"{len(CASES)} cases checked against kursal {git}")
