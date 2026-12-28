#!/usr/bin/env python3
"""Build src/assets/cap.js, the data of the home page's capability demo, from the real compiler.

    scripts/cap_cases.py [KURSAL]      KURSAL defaults to ../kursal/bin/kursal

Each case is a caller program for the standard library's arena, which gates every access by a capability,
and whether the compiler must accept or reject it. The script runs `kursal lower` on every program and
fails if a verdict is not the expected one. The page shows the programs, verdicts and messages this
writes, so what a visitor sees is what the compiler said, and the revision is recorded beside it.
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KURSAL = (Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / "kursal" / "bin" / "kursal").resolve()

def program(body, extra_use=""):
    head = "use std::arena::Arena!;\n" + extra_use + "\nfn caller() -> u32 {\n"
    return head + "".join("    " + l + "\n" for l in body.strip("\n").splitlines()) + "}\n"

SETUP = "var exists 'k. (tag, arena) = Arena!::new();\nlet a = arena.@alloc(@tag, 10u32);\n"
SPLIT = "let exists 'l, 'r. (left, right, split) = tag.split();\n"
JOIN = "let tag = split.discharge((left, right));\narena.dispose(tag);\nsum\n"

# id, label, body, extra `use` lines, accepted, the line to point at when accepted, why
CASES = [
    ("read", "Read through both readers", SETUP + SPLIT + "let sum = a.copy(&left) + a.copy(&right);\n" + JOIN, "", True,
     "let sum = a.copy(&left) + a.copy(&right);",
     "Both readers can read independently. The writer comes back only when the split is joined."),
    ("rejoin", "Write after joining the readers", SETUP + SPLIT + "let sum = a.copy(&left) + a.copy(&right);\nvar tag = split.discharge((left, right));\na.set(@tag, 11u32);\narena.dispose(tag);\nsum\n", "", True,
     "a.set(@tag, 11u32);",
     "Joining the readers returns the writer. Permission is recovered through an ordinary function."),
    ("write", "Write through a reader", SETUP.replace("var exists 'k.", "var exists 'k.") + "var exists 'l, 'r. (left, right, split) = tag.split();\na.set(@left, 11u32);\nlet sum = a.copy(&left) + a.copy(&right);\n" + JOIN, "", False, "a.set(@left, 11u32);",
     "A write needs Tag!['k, 'k]. A reader's node brand was minted fresh by split, so it never matches 'k."),
    ("spare", "Write after splitting", SETUP + SPLIT + "a.set(@tag, 11u32);\nlet sum = a.copy(&left) + a.copy(&right);\n" + JOIN, "", False, "a.set(@tag, 11u32);",
     "split consumed the writer. While readers exist there is no writer to keep."),
    ("dispose", "Dispose while readers are out", SETUP + SPLIT + "arena.dispose(tag);\nlet sum = a.copy(&left) + a.copy(&right);\nlet tag = split.discharge((left, right));\nsum\n", "", False, "arena.dispose(tag);",
     "The arena wants its writer back, and the writer is out as two readers."),
    ("reverse", "Return the readers in reverse order", SETUP + SPLIT + "let sum = a.copy(&left) + a.copy(&right);\nlet tag = split.discharge((right, left));\narena.dispose(tag);\nsum\n", "", False, "let tag = split.discharge((right, left));",
     "Both readers are consumed once and both belong to this arena, so linearity cannot tell this from the right program. Their brands can."),
    ("other", "Read with another arena's capability", SETUP + "var exists 'm. (other_tag, other) = Arena!::new();\nlet sum = a.copy(&other_tag);\narena.dispose(tag);\nother.dispose(other_tag);\nsum\n", "", False, "let sum = a.copy(&other_tag);",
     "A Ref names its own brand, and the other arena's capability carries a different one."),
    ("forge", "Forge a capability", SETUP + "let exists 'f. brand: Brand['f] = fresh();\nlet fake = Tag!.{ marker: brand, node: brand };\nlet sum = a.copy(&fake);\narena.dispose(tag);\nsum\n", "use std::cap::{Brand, Tag!, fresh};\n", False, "let fake = Tag!.{ marker: brand, node: brand };",
     "The shape of Tag! is hidden outside core, so no caller can build one."),
]

def lower(source):
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / "example.kur").write_text(source)
        r = subprocess.run([str(KURSAL), "lower", "example.kur"], cwd=d, capture_output=True, text=True)
    return r.returncode == 0, (r.stderr + r.stdout).strip()

out = {"cases": []}
for cid, label, body, extra, accept, point, why in CASES:
    source = program(body, extra)
    ok, text = lower(source)
    if ok != accept:
        sys.exit(f"{cid}: expected {'accepted' if accept else 'rejected'}, the compiler {'accepted' if ok else 'rejected'} it:\n{text}")
    case = {"id": cid, "label": label, "program": source, "accepted": ok, "why": why}
    lines = source.splitlines()
    if ok:
        case["line"] = next(i for i, l in enumerate(lines, 1) if l.strip() == point)
    else:
        m = re.match(r"^.*?example\.kur:(\d+):\d+: (.*)$", text.splitlines()[0])
        case["line"], case["message"] = int(m.group(1)), re.sub(r"^example::caller: ", "", m.group(2))
        if lines[case["line"] - 1].strip() != point:
            sys.exit(f"{cid}: the compiler points at line {case['line']}, {lines[case['line'] - 1].strip()!r}, not {point!r}")
    out["cases"].append(case)
git = subprocess.run(["git", "-C", str(KURSAL.parent.parent), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
out["revision"] = git
(ROOT / "src/assets/cap.js").write_text("window.CAP = " + json.dumps(out, indent=1) + ";\n")
print(f"{len(CASES)} cases checked against kursal {git}")
