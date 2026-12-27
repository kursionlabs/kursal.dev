+++
title = "Packages"
eyebrow = "Specification · Part I · 3"
intro = "The unit of compilation: manifests, package roots, dependencies, trust, the runtime and heap hooks, and the program entry."
permalink = "/spec/packages/"
draft = true
+++

## Packages and modules

A package is a directory with a manifest, `kur.toml`, and its sources. Every `.kur` file under the source root is a module, named by its path (`a/lib.kur` and `a.kur` are both module `a`), except in a directory reached through a symbolic link, which is not followed. `lib.kur` at the root is the package's root module. A single `.kur` file also builds on its own, as a package that depends on the standard library `std`.

## The manifest

```toml
[package]
name = "app"
kind = "executable"
entry = "main"
source_root = "."

[dependencies.std]

[dependencies.util]
path = "../util"
```

| Key | Meaning |
|---|---|
| `name` | the package's name; required |
| `kind` | `"library"` (the default) or `"executable"` |
| `entry` | an executable's entry function; required for one and not allowed in a library. A path in the package, bare (`"main"`) or from `package` (`"package::server::main"`) |
| `source_root` | the directory of the sources, relative to the manifest; the default is `"src"` |
| `link_flags` | an array of nonempty strings, each passed as one argument to the C compiler after the generated C and C sources, without a shell. The flags of every dependency are passed too |
| `c_sources` | an array of C source paths, relative to the package, compiled with the generated C into every executable that depends on the package |
| `[package.runtime]` | the C functions an executable's C `main` calls, each optional: `start` first; `exit`, called with the exit status instead of returning it; `trap`, called when a check fails, instead of the trap instruction alone. At most one package of a build has one |
| `[package.heap]` | the C functions `alloc` allocates, resizes and frees with: `allocate`, `reallocate` and `free`, all three, called as C's `malloc`, `realloc` and `free` are. At most one package of a build has one |
| `trusted` | `false` gives up trust: the package is untrusted in every build, its own included; `true` is not allowed |
| `[dependencies.NAME]` | a dependency, imported as `NAME` (`use NAME::module::Item;`). `path` is its directory or its `kur.toml`, relative to the manifest; without it the package is found by name. `trusted = true` trusts it, and is not allowed for a toolchain package |
| `[packages]` `roots` | directories, relative to the manifest, where dependencies written by name are found; read only from the manifest of the package a build is given |

A manifest is checked when it is read, before its sources or its dependencies. These are errors: any other key (`unknown manifest key version`), a `kind` other than the two, and an `entry` in a library.

## Finding a dependency

A dependency without a `path` is the package of its name. `core`, `alloc`, `libc` and `std` are the toolchain's library, in `lib/` (or `$KURSAL_LIB`), and nothing else may take those names. Any other name `NAME` is the directory `ROOT/NAME` that holds a `kur.toml`, looked for first in the directories of `$KURSAL_PATH` (separated by `:`), then in the `roots` of the manifest the build is given.

Every package of a build finds its names in the same roots, those of the build's own manifest, so a name is one package throughout a build. These are errors: a name in two roots, a name found nowhere, and a package whose name is not the one it was found by.

Dependencies may form a cycle. A build reads the manifests it reaches from the package it is given, each directory once, and compiles every package it reaches into one program. Each package keeps its own namespace: it sees another's items only through that package's exports. Rules that cross packages apply as they do within one: two structs that hold each other by value are an infinite layout, and constants that refer to each other are rejected.

## Trust

A package is trusted or untrusted. Only a trusted package may contain the `unsafe` or `extern` token anywhere in its source (not in a comment or a string's text, but in an f-string's interpolation), or use the C hooks of a manifest: `[package.runtime]`, `[package.heap]`, `link_flags` and `c_sources`. The hooks name C functions the generated C calls, and the last two go to the C compiler of every executable that depends on the package, after the flags the compiler itself passes. The checker sees none of this, so it is what a reviewer of a trusted package reads.

A build trusts:

- the package it is given, unless its manifest says `trusted = false`;
- the toolchain packages `core`, `alloc`, `libc` and `std` (another library installed beside them, such as `toml`, is not part of the toolchain);
- each dependency that a trusted package's manifest trusts with `trusted = true`, unless the dependency gives up trust.

Trust belongs to a package, not to the dependency that reaches it: a package that two others depend on is trusted when either trusted package trusts it. An untrusted package's `trusted = true` counts for nothing.

The first `unsafe` or `extern` in an untrusted package, or its first hook, is an error that names the manifest that would trust it:

```text
fastmap/lib.kur:3:9: package fastmap is not trusted, so it cannot use `unsafe`; set trusted = true under [dependencies.fastmap] in app/kur.toml
```

Trust is a boundary of memory safety, not a sandbox. An untrusted package cannot break what the checker proves, but it can still read files, start processes or threads, allocate and exit, through safe APIs. Whether a caller may do those things is decided by the capabilities those APIs ask for. `kursal trust PATH` prints a build's packages as a tree, with why each is trusted or not and what in it needs trust.

## The program entry

An executable's entry is a safe, non-generic function without premises, `fn main(args: A) -> R` or `fn main() -> R`. The compiler wraps it in a function that makes the `A` from C's `argc` and `argv` through `core::process::FromArgs`, calls the entry, and makes the `R` into the exit status through `core::process::ExitStatus`. An `i32` is the status itself and `()` is 0. The compiler knows no library type by name: the instances decide what an entry may take and return. An entry of another shape, or one whose types no instance holds for, is an error:

```text
the entry app::main must be safe, not generic and without premises, and take nothing or one argument by value
the entry app::main returns u32, for which no instance of core::process::ExitStatus holds
```

`core` and `std` provide these entries (each with or without a parameter `args: std::process::Args`):

| Entry | Exit status |
|---|---|
| `fn main()` | 0 |
| `fn main() -> i32` | the result |
| `fn main() -> Result[T, E]` | what `T` or `E` exits as |
| `fn main() -> Result[(), std::io::Error!]` | 0 for `Ok`; for `Err`, 1, after `error: DESCRIPTION (error ERRNO)` is written to standard error |

A package may give its own types these instances too.

## Output files

A build of `OUTPUT` writes `OUTPUT`, `OUTPUT.c` or what is under `OUTPUT.build`, and stops before it writes anything if one of those is a module's file, a manifest or a C source of the build. In `OUTPUT.build` it removes only files an earlier build listed there as its own.
