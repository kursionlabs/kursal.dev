#!/usr/bin/env python3
"""Compile, run and compare every complete Kursal program on kursal.dev against the current compiler.

    scripts/check_site.py [SITE_SRC] [--verbose] [--diff]      (KURSAL_REPO names the kursal checkout)

A complete program is a ```kursal block that declares `fn main`. Each is built alone, and run, as an executable
package named `demo` (so messages read `demo::main`) whose source file is `lib.kur`, depending on std
(and toml if it names it).

A program that exits with a status other than 0 (or runs past 20 seconds) fails, unless `<!-- kursal-exit N -->` says what it exits with.

If the block is followed directly (only blank lines between) by a ```text block, that block is what the
program should produce:
- if the build fails, the text must equal the compiler's message (the temporary path stripped);
- if it builds, the program is run and the text must equal its standard output.

Two HTML comments, placed directly before a ```kursal block (blank lines allowed), steer the check;
Markdown renders neither:

    <!-- kursal-prelude
    struct Ticket! { seat: u32 }
    -->                      code put before the block, for declarations the page states in prose
                             (line numbers in messages count it)

    <!-- kursal-skip -->     do not build this block (a sketch, or one file of several)
    <!-- kursal-exit N -->    the program is expected to exit with status N (default 0), after the output quoted

Statuses: OK (built, and matched any quoted output), ERROR-OK (a quoted error, matched exactly),
OUTPUT-DIFF / ERROR-DIFF (quoted text differs: actual and quoted are printed with --diff),
FAIL (did not build, and no error is quoted), SKIP.
"""
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

# The kursal checkout: $KURSAL_REPO, or the directory beside this site's.
KURSAL = Path(os.environ.get("KURSAL_REPO") or Path(__file__).resolve().parent.parent.parent / "kursal")
args = [a for a in sys.argv[1:] if not a.startswith("--")]
verbose = "--verbose" in sys.argv
show_diff = "--diff" in sys.argv
site = Path(args[0]) if args else Path(__file__).resolve().parent.parent / "src"

FENCE = re.compile(r"^```(\w*)[^\n]*\n(.*?)^```[ \t]*$", re.S | re.M)
PRELUDE = re.compile(r"<!--\s*kursal-prelude\s*\n(.*?)-->\s*$", re.S)
SKIP = re.compile(r"<!--\s*kursal-skip\s*-->\s*$")
EXIT = re.compile(r"<!--\s*kursal-exit\s+(\d+)\s*-->")
ENV = {"KURSAL_LIB": str(KURSAL / "lib"), "PATH": "/usr/bin:/bin"}


def build_and_run(source: str, status: int = 0) -> tuple[bool, str, str]:
    """(built, text, run_error): the compiler's message if the build failed, else the program's stdout;
    run_error says how a run that built went wrong (a timeout, or an exit status other than `status`), or is empty."""
    with tempfile.TemporaryDirectory(prefix="kursal-site-") as d:
        pkg = Path(d)
        (pkg / "lib.kur").write_text(source)
        deps = f'[dependencies.std]\npath="{KURSAL}/lib/std"\n'
        if "toml::" in source:
            deps += f'[dependencies.toml]\npath="{KURSAL}/lib/toml"\n'
        (pkg / "kur.toml").write_text(
            f'[package]\nname="demo"\nsource_root="."\nkind="executable"\nentry="main"\n{deps}')
        r = subprocess.run(["timeout", "120", str(KURSAL / "bin/kursal"), "build", str(pkg), "-o", str(pkg / "a.out")],
                           capture_output=True, text=True, env=ENV, cwd=pkg)
        if r.returncode != 0:
            return False, (r.stderr + r.stdout).replace(str(pkg) + "/", "").strip("\n"), ""
        p = subprocess.run(["timeout", "20", str(pkg / "a.out")], capture_output=True, text=True, cwd=pkg, stdin=subprocess.DEVNULL)
        if p.returncode != status:
            why = "timed out after 20 seconds" if p.returncode == 124 else f"exited with status {p.returncode}, not {status}"
            return True, p.stdout.rstrip("\n"), f"the program {why}"
        return True, p.stdout.rstrip("\n"), ""


counts: dict[str, int] = {}
for md in sorted(site.rglob("*.md")):
    text = md.read_text()
    fences = list(FENCE.finditer(text))
    for i, m in enumerate(fences):
        if m.group(1) != "kursal":
            continue
        body = m.group(2)
        # Only what lies between the previous block and this one can steer it.
        before = text[fences[i - 1].end() if i > 0 else 0:m.start()]
        line = text.count("\n", 0, m.start()) + 2
        rel = f"{md.relative_to(site)}:{line}"
        if SKIP.search(before):
            counts["SKIP"] = counts.get("SKIP", 0) + 1
            if verbose:
                print(f"SKIP        {rel}")
            continue
        expected = None
        if i + 1 < len(fences):
            n = fences[i + 1]
            if n.group(1) == "text" and text[m.end():n.start()].strip() == "":
                expected = n.group(2).rstrip("\n")
        has_main = re.search(r"^\s*fn main\b", body, re.M)
        # A fragment without `fn main` is checked only when it quotes a compiler error (`lib.kur:L:C: ...`):
        # an empty `main` goes after it, so the quoted line numbers are unchanged.
        if not has_main:
            if expected is None or not expected.startswith("lib.kur:"):
                continue
            body = body + "\nfn main() {}\n"
        prelude = PRELUDE.search(before)
        source = (prelude.group(1) if prelude else "") + body
        exit_note = EXIT.search(before)
        built, actual, run_error = build_and_run(source, status=int(exit_note.group(1)) if exit_note else 0)
        if built and run_error:
            status = "RUN-FAIL"
            actual = run_error
        elif expected is None:
            status = "OK" if built else "FAIL"
        elif built:
            status = "OK" if actual == expected else "OUTPUT-DIFF"
        else:
            status = "ERROR-OK" if actual == expected else "ERROR-DIFF"
        counts[status] = counts.get(status, 0) + 1
        if status in ("OK", "ERROR-OK") and not verbose:
            continue
        first = actual.splitlines()[0] if actual else ""
        print(f"{status:<11} {rel}" + (f": {first}" if status == "FAIL" or (status == "ERROR-DIFF" and not show_diff) or status == "RUN-FAIL" else ""))
        if show_diff and status.endswith("DIFF"):
            print("    actual:\n" + "\n".join("      | " + l for l in actual.splitlines()))
            print("    quoted:\n" + "\n".join("      | " + l for l in expected.splitlines()))
print("  ".join(f"{k} {v}" for k, v in sorted(counts.items())))
sys.exit(1 if any(k in counts for k in ("OUTPUT-DIFF", "ERROR-DIFF", "FAIL", "RUN-FAIL")) else 0)
