+++
layout = "page.html"
section = "book"
title = "Getting started"
eyebrow = "Book · Part 1 · Chapter 1"
intro = "A package is a directory with a kur.toml. Every .kur file in it is a module, and the entry is a function called main."
permalink = "/book/start/"
+++

## A first program

```kursal
// A first program.
use std::io::{Error!, print};
use std::option::Result;

fn main() -> Result[(), Error!] {
    print("Hello, world!\n")
}
```

`use` brings a name into scope. `std::io::print` is the standard library's way to write a string literal to standard output. Nothing is in scope by default beyond the primitive types and a few core names (`Never`, `Copy`, `Exposed` and `Sized`). Types you might expect to be built in, such as `Option`, `Result`, `Str` and `Buffer!`, are imported like everything else:

```kursal
use std::option::{Option, Result};
```

Leave the import out and the compiler tells you `unknown name Option`.

## Building

A package is a directory with a `kur.toml`:

```toml
[package]
name = "hello"
kind = "executable"
entry = "main"
source_root = "."

[dependencies.std]
```

- `kind` is `executable` or `library`.
- `entry` names the function the executable starts in.
- `source_root` is the directory the sources live under. It defaults to `src`.
- `[dependencies.NAME]` is a dependency. `[dependencies.std]` alone is the standard library, found beside the compiler. Another package's directory is given as a `path`, or left out to find it by name (chapter 11). kursal has no registry or versions yet, so a dependency is always a directory.

Build and run it:

```sh
kursal build hello -o hello/prog && hello/prog
```

```text
Hello, world!
```

Without `-o`, the build writes `a.out` and `a.out.build/` into the current directory. A single `.kur` file builds on its own, with `std` added for you:

```sh
kursal build hello.kur -o hello && ./hello
```

A library has no executable. To check that one compiles, ask for its C and throw it away: `kursal build inventory --emit-c > /dev/null`.

## What main can look like

The entry function is `fn main() -> R` or `fn main(args: A) -> R`. The runtime makes the argument from C's `argc` and `argv`, and turns the result into the exit status, through two library traits, `FromArgs` and `ExitStatus`, in `core::process` and re-exported by `std::process`. The compiler knows no library type by name: whatever has an instance may be an entry's argument or result. The library gives these:

- `fn main()` returns nothing.
- `fn main() -> i32` returns the exit status.
- `fn main() -> Result[(), std::io::Error!]` returns success or an error. On an error the program prints it to standard error and exits with status 1. A `Result[T, E]` in general exits with what its `T` or `E` exits as, so `Result[i32, Error!]` works too.

The argument may be `std::process::Args`, and a package can give `FromArgs` and `ExitStatus` instances for its own types.

<!-- kursal-skip -->
```kursal
use std::io::{Error!, print, stdout};
use std::fmt::Write;
use std::fs::read;
use std::option::Result;

fn main() -> Result[(), Error!] {
    // `&()` is the context that can read 'static text, such as this literal.
    let contents = read(&(), "/no/such/file")?;
    stdout().put(contents).dispose()?;
    print("done\n")
}
```

```text
error: No such file or directory (error 2)
```

`?` ends the function early with the error, and chapter 8 covers it. The `&()` lends the file reader a context that is allowed to read the path, without giving it away. Contexts are the subject of Part 2, and for now this is only a pattern to recognise.

`Args` works like this:

```kursal
use std::io::printf;
use std::process::Args;

fn main(args: Args) -> i32 {
    let n = args.len();
    printf(f"{n} argument(s)\n");
    0
}
```

`args.len()` counts the program's own name too. The `f"..."` is a string with values spliced in, written by the call it is passed to, which chapter 10 explains.

A shape no instance covers is rejected before anything is built:

```kursal
fn main() -> u32 {
    0
}
```

```text
lib.kur:1:1: the entry demo::main returns u32, for which no instance of core::process::ExitStatus holds
  1 | fn main() -> u32 {
    | ^
```

## Standard output

All output through `stdout()` goes into one buffer that the runtime keeps for the whole program, shared by every thread, so bytes appear in the order they were written. On a terminal the buffer is flushed at every newline, and before the program reads standard input, so a prompt shows before the program waits. Redirected to a file or a pipe it is flushed when full and at the end. `stderr()` is not buffered at all.

## Files are modules

Every `.kur` file under the source root is a module, named by its path. `src/text/shout.kur` is the module `text::shout`. A directory can have a `lib.kur`, which is the module for the directory itself: `src/text/lib.kur` is `text`. The package's own root is `src/lib.kur`. You refer to modules in the current package with the prefix `package::`:

<!-- kursal-skip -->
```kursal
//! The root module of the package.
use std::io::stdout;
use std::fmt::Write;
use package::text::shout::exclaim;  // the module src/text/shout.kur

fn main() {
    stdout().put(exclaim(3)).dispose().ignore();
}
```

```kursal
// src/text/shout.kur
use std::buffer::Buffer!;
use std::fmt::Write;

/// A line of `n` exclamation marks.
fn exclaim(n: usize) -> Buffer! {
    var out = Buffer!::new();
    var i = 0usize;
    while i < n {
        out = out.write_byte(b'!');
        i = i + 1;
    }
    out.write_byte(b'\n')
}
```

```text
!!!
```

There is no `mod` declaration. A module exists because its file does. `Buffer!` is the standard library's growable byte buffer. The `!` marks it as a type that has to be used exactly once, which is chapter 6.

## Comments

`//` runs to the end of the line. `/* */` spans lines and does not nest. `///` documents the item after it and `//!` documents the enclosing module, and the `kursal doc` command reads both.

```kursal
/* outer /* inner */ still outer? */
fn main() {}
```

```text
lib.kur:1:22: syntax error
  1 | /* outer /* inner */ still outer? */
    |                      ^
```

The first `*/` ends the comment, so the rest is parsed as code.

## Source text

Source is ASCII outside strings and comments. A name is ASCII letters, digits and `_`, and does not start with a digit. Whitespace is space, tab and the line breaks. Any other character in code is an error, for example a non-breaking space: `U+00A0 is not ASCII, which source is outside strings and comments`. Strings and comments may hold any text.

## Check by hand

The only thing to check in this chapter is the entry's signature: one of the three results, with or without `args`.

Next: [Values and operators →](/book/values/)
