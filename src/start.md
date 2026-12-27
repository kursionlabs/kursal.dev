+++
layout = "page.html"
section = "start"
title = "Quick start"
eyebrow = "Quick start"
intro = "Build the compiler, run a program, and watch it refuse a bad one."
permalink = "/start/"
+++

kursal is pre-1.0 and runs on **Linux** and, on the main branch, **macOS** (Apple silicon, macOS 26 or later, with Xcode's command line tools). Expect rough edges and breaking changes.

## Install a release

Release 0.1.0 has tarballs for Linux on x86_64 and on aarch64 on the [Releases page](https://github.com/kursionlabs/kursal/releases), with its `SHA256SUMS`. macOS tarballs will come with the next release; until then, build from source on a Mac. Unpack it anywhere. Its `bin/kursal` finds the standard library in the `lib/` beside it:

```sh
tar -xzf kursal-0.1.0-x86_64-linux.tar.gz
cat > hello.kur <<'EOF'
use std::io::{Error!, print};
use std::option::Result;

fn main() -> Result[(), Error!] {
    print("Hello, world!\n")
}
EOF
kursal-0.1.0-x86_64-linux/bin/kursal build hello.kur
./a.out
```

```text
Hello, world!
```

It needs glibc 2.35 or later, and clang (or the C compiler `$KURSAL_CC` names) with a linker that does link-time optimization. If you would rather build the compiler yourself, or work on it, read on. The [status page](https://github.com/kursionlabs/kursal/blob/main/STATUS.md) lists the supported platforms and what to expect.

## Build from source

### What you need

- [uv](https://docs.astral.sh/uv/), which supplies Python 3.12. The first bootstrap stage runs the Python reference compiler.
- Clang, or another C compiler named in `KURSAL_CC`. kursal emits C, and your C compiler does the code generation. The build uses link-time optimization, which needs a linker that supports it (with GNU ld, LLVM's gold plugin `LLVMgold.so`).
- The [kursal repository](https://github.com/kursionlabs/kursal). Run everything below from its root.

### Build the compiler

```sh
scripts/bootstrap.sh
```

This takes a few minutes. The Python reference compiler builds kursal's own compiler once, then that compiler builds itself into `bin/kursal`, and clang compiles the generated C each time.

### Run hello world

```sh
bin/kursal build examples/hello -o /tmp/hello
/tmp/hello
```

```text
Hello, world!
```

The program is [examples/hello/lib.kur](https://github.com/kursionlabs/kursal/blob/main/examples/hello/lib.kur):

```kursal
use std::io::{Error!, print};
use std::option::Result;

fn main() -> Result[(), Error!] {
    print("Hello, world!\n")
}
```

## Look at what the compiler wrote

`kursal build` leaves the C next to the executable, in a directory with a file per module. With the command above that is `/tmp/hello.build/`. To print the generated C without building a binary:

```sh
bin/kursal build examples/hello --emit-c
```

The compiler can also print its intermediate stages: resolved names, inferred types, lowered KURS, and readable KURS. Run `bin/kursal --help` for the current commands. The [compiler page](/compiler/) explains what each stage is.

## Try breaking something

The repository keeps programs the compiler must reject in `examples/bad/`. Build one and read the error:

```sh
bin/kursal build examples/bad/leaked_handle.kur
```

```text
…/examples/bad/leaked_handle.kur:15:5: leaked_handle::leaks_a_handle: linear value 'h' is not consumed before return
  15 |     5u32
```

The build exits with status 1 and writes no executable. The path is shown shortened here, and the compiler prints a caret under the source line. Errors have the form `FILE:LINE:COL: message`. Each file in `examples/bad/` fails with the message quoted in its own comments. Then open `examples/linear` for the version that gets it right.

## Where next

- The [quick guide](/guide/) builds the central ideas in eight short steps, each driven by a problem a program has to solve.
- The [book](/book/) covers the whole language, chapter by chapter.
- [Why kursal](/why/) says what the language is for and what it costs.
