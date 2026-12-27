+++
title = "Modules, packages and encapsulation"
eyebrow = "Book · Part 1 · Chapter 11"
intro = "How code is split across files and packages, and who is allowed to build and take apart a type."
permalink = "/book/modules/"
+++

## Importing

```kursal
use std::io::print;              // one name
use std::io::{eprint, print};    // several
use std::io::*;                  // everything in the module
use std::str::Str as View;   // under another name
use package::text as t;          // a module under another name
```

`package::` is the current package. A dependency is named by its key in the manifest, `std::` or `inventory::`. `export` takes the same forms and also makes the name a member of the module, so that other modules and packages can reach it through yours.

An alias keeps the `!` exactly when the original has one, because the `!` is part of the name:

```kursal
use inventory::stock::Stock! as Store!;    // fine
use inventory::stock::Stock! as Store;     // the alias Store of Stock! must end with !
```

A name that two globs bring in, naming different things, is an error where it is used, not a silent choice of the first: `f is ambiguous: the globs at 1:5 and 2:5 both bring one in; import the one meant by name`. Import the one you mean by name and the clash is gone. Two packages in one build cannot share a name either, and a package may not take the name of the toolchain's own `core`.

## Packages

A manifest is checked when it is read, before its sources or dependencies are. A `[dependencies.NAME]` table has two keys: `path`, the dependency's directory or its `kur.toml`, relative to the manifest, and `trusted`, covered under "Manifests are trusted". Without a `path`, the dependency is found by its name, as the next section describes. An executable needs an `entry`, and a library may not have one. Any other key is rejected:

```text
.../kur.toml: unknown manifest key version
```

Here is a library and an executable that uses it:

```toml
# inventory/kur.toml
[package]
name = "inventory"
kind = "library"
```

```kursal
// inventory/src/lib.kur
//! The root module re-exports what users of the package need.
export package::item::Item;
export package::stock;
```

```kursal
// inventory/src/item.kur
// `exposed`: any module may build an Item and read its fields.
exposed struct Item {
    id: u32,
    qty: u32,
}
```

```kursal
// inventory/src/stock/lib.kur
// A directory module: `stock/lib.kur` is module `stock`, and
// `stock/audit.kur` is its child `stock::audit`.
use package::item::Item;
use package::stock::audit::Record;

// No `exposed`: only this module sees the fields of a Stock!.
struct Stock! {
    total: u32,
    log: Record,
}

exposed impl Stock! {
    fn new() -> Stock! {
        Stock!.{ total: 0, log: Record.{ entries: 0 } }
    }

    fn add(self, item: Item) -> Stock! {
        let { total, log } = self;
        Stock!.{ total: total + item.qty, log: Record.{ entries: log.entries + 1 } }
    }

    fn total(@self) -> u32 {
        self.total
    }

    fn close(self) -> u32 {
        let { total, log } = self;
        log.entries
    }
}
```

```kursal
// inventory/src/stock/audit.kur
// Exposed within `stock` and its children, and nowhere else.
exposed(package::stock) struct Record {
    entries: u32,
}
```

```toml
# app/kur.toml
[package]
name = "app"
kind = "executable"
entry = "main"
source_root = "src"

[dependencies.std]

[dependencies.inventory]
path = "../inventory"
```

<!-- kursal-skip -->
```kursal
// app/src/lib.kur
use std::io::printf;
use inventory::Item;
use inventory::stock::Stock! as Store!;   // an alias of a linear type keeps the `!`

fn main() {
    var s = Store!::new();
    s = s.add(Item.{ id: 1, qty: 5 });
    s = s.add(Item.{ id: 2, qty: 7 });
    let total = s.@total();
    let entries = s.close();
    printf(f"{total} units in {entries} entries\n");
}
```

```text
12 units in 2 entries
```

Dependencies may form a cycle: two packages may depend on each other. A build reads the manifests it reaches from the package it is given, each directory once, and compiles every package it reaches into one program, so a call from one package of a cycle to another is an ordinary direct call. Each package keeps its own namespace: it sees another's items only through that package's exports, and a module the other keeps private stays private. Rules that cross packages apply as they do within one: two structs that hold each other by value are an infinite layout, and constants that refer to each other are rejected.

### Dependencies by name

A dependency without a `path` is the package of its name. `core`, `alloc`, `libc` and `std` are the toolchain's library, found beside the compiler (or in `$KURSAL_LIB`), and no other package may take those names. Any other name `NAME` is the directory `ROOT/NAME` that holds a `kur.toml`. It is looked for first in the directories of `$KURSAL_PATH`, separated by `:`, and then in the `roots` of the manifest the build is given:

```toml
[packages]
roots = ["../vendor"]
```

So `KURSAL_PATH=$HOME/src kursal build app` builds `app` against a checkout of `util` in `$HOME/src/util`, without editing a manifest. Every package of a build finds names in the same roots, those of the build's own manifest, so a name means one package throughout a build. A name that two roots both have is an error, `package util is in both A and B; give its path`, and so are a name found nowhere, `no package NAME in KURSAL_PATH, the package roots or the toolchain's library`, and a package whose name is not the one it was found by, `package y was found as x; name its directory y, or give its path`. There are no versions, fetching or lockfile yet, and `version` is still an unknown manifest key.

## Who can see what



There are two separate questions, and they have separate answers.

**Which names can you reach?** Free functions, structs, traits and constants are always members of their module. You cannot mark one private. The members of an `impl` block are the exception, and are covered below.

- Inside one package, every module, its child modules and everything it imports can be reached by path.
- From another package, you can reach only a module's own declarations and what it `export`s. A child module has to be exported to be reachable, as `inventory` exports `stock` above. `stock` does not export `audit` in turn, so `use inventory::stock::audit::Record;` fails with `unknown or private member audit of stock`. Without the `export package::stock;` line, even `use inventory::stock::Stock!;` fails, with `unknown or private member stock of inventory`.

**Which modules can build and take apart a type?** That is its **shape**: constructing a value, reading its fields, destructuring it, and matching on it. It is decided by a modifier on the declaration:

- With no modifier, only the declaring module sees the shape.
- With `exposed`, every module does.
- With `exposed(path)`, the module `path` and everything below it do. The path has to be an enclosing module.

The type's name and its functions are usable wherever they are reachable, whatever the shape. `Stock!` has no modifier, so only the `stock` module can write `Stock!.{ .. }` or read `s.total`. A caller in another package has to go through the functions:

<!-- kursal-skip -->
```kursal
use inventory::stock::Stock!;
fn main() {
    let s = Stock!::new();
    let t = s.total;
    let n = s.close();
}
```

```text
src/lib.kur:4:13: the shape of inventory::stock::Stock! is not exposed here
  4 |     let t = s.total;
    |             ^
```

**Which modules can name an impl's methods?** An `impl` block is exposed the way a type is, and the block's module decides, not the type's:

- A bare `impl T { ... }` gives its methods and constants to its own module alone, not even the modules inside it.
- `exposed(path) impl T { ... }` gives them to `path` and the modules inside it. The path has to enclose the block's module.
- `exposed impl T { ... }` gives them to every module of every package.

Every way of naming a member is checked where it is written: a dot call, `T::method`, a method value, an associated constant. A bare `impl` in another module's way gives:

```text
src/lib.kur:4:13: Counter::new is exposed only to demo::counter
  4 |     let c = Counter::new();
    |             ^
```

A call with a dot passes over a method its module may not name, so adding a private helper never breaks a caller. A trait's methods have no exposure of their own, and an `instance` takes none: its methods are the trait's.

This is what makes a linear type a real guarantee. Nobody outside `stock` can build a `Stock!` that skips `new`, and nobody can take one apart and keep the pieces, so the only things that can happen to a `Stock!` are the things `stock` offers. You can see that from the declaration's modifier and the `impl` block's, without looking at the callers.

The same rule applies inside a package. Here `Gear` is exposed only under `engine`:

```kursal
// engine/part.kur
exposed(package::engine) struct Gear {
    teeth: u32,
}
```

<!-- kursal-skip -->
```kursal
// lib.kur, outside engine
let g = Gear.{ teeth: 12 };
```

```text
lib.kur:5:13: the shape of demo::engine::part::Gear is not exposed here
  5 |     let g = Gear.{ teeth: 12 };
    |             ^
```

The fix is to call a function that `engine` provides (`package::engine::spin(12)`), which builds the gear where it is allowed to.

## Calling C

A package can bring C into the build. `c_sources` lists C files that are compiled into every executable that depends on the package, and `link_flags` are given to the C compiler after the generated code:

```toml
[package]
name = "cffi"
kind = "executable"
entry = "main"
source_root = "."
c_sources = ["triple.c"]
link_flags = ["-lm"]

[dependencies.std]
```

<!-- kursal-skip -->
```kursal
use std::io::printf;

extern "C" fn triple(x: u32) -> u32;
extern "C" fn root(x: f64) -> f64;

fn main() {
    // A call of a foreign function is an unsafe operation.
    let t = unsafe triple(14);
    let r = unsafe root(2.25);
    printf(f"{t} {r}\n");
}
```

```text
42 1.5
```

The compiler cannot see into C, so a call has to say `unsafe`. Without it you get `calling an unsafe function needs unsafe`. Part 2 explains what `unsafe` promises and how the standard library wraps it once so callers do not have to.

### The runtime an executable starts with

An executable's C `main` can call into a package's C. A manifest table `[package.runtime]` names those C functions, each one optional: `start`, called first; `exit`, which gets the exit status instead of `main` returning it; and `trap`, called with the function's name when a check fails, instead of the bare trap instruction. At most one package in a build may have one. The toolchain's `libc` does, so a program on `std` gets its start-up and its `trap in ...` report. A program on `core` alone gets none: `main` returns its status, and a trap is the bare instruction. `libc` also lists its own C files and `-lpthread` in its manifest, with `c_sources` and `link_flags`, so the compiler no longer adds them to every build.

### The heap a build allocates with

Allocation is the same kind of choice. A manifest table `[package.heap]` names the three C functions that `alloc` allocates, resizes and frees with: `allocate`, `reallocate` and `free`, all required, called as C's `malloc`, `realloc` and `free` are. `allocate` takes a size, never 0, and returns a block aligned for any type, or null. `reallocate` takes such a block and a new size, never 0, and returns the block moved or not, or null with the block left as it was. `free` takes such a block. At most one package in a build may have one. The toolchain's `libc` names C's own, so a program on `std` allocates with them and needs nothing more. A freestanding program that uses `alloc` names its own.

### Trust

A package is trusted or untrusted. Only a trusted package may contain the `unsafe` or `extern` token, or use a manifest's C hooks. `[package.runtime]` and `[package.heap]` name C functions that the generated C calls with the hooks' and the heap's signatures, whatever the functions are. `link_flags` and `c_sources` go to the C compiler of every executable that depends on the package, after the flags the compiler itself passes, so they can override them. The checker sees none of it, so a reviewer of a trusted package reads what it says.

A build trusts the package it is given (unless its manifest says `trusted = false`), the toolchain's `core`, `alloc`, `libc` and `std`, and each dependency that a trusted package's manifest trusts:

```toml
[dependencies.fastmap]
path = "../fastmap"
trusted = true
```

The first `unsafe` in an untrusted package is an error that names the manifest that would trust it:

```text
fastmap/lib.kur:3:9: package fastmap is not trusted, so it cannot use `unsafe`; set trusted = true under [dependencies.fastmap] in app/kur.toml
```

`kursal trust PATH` prints a build's packages as a tree, with why each is trusted and what in it needs trust. Trust is a boundary of memory safety, not a sandbox: an untrusted package cannot break what the checker guarantees, but it can still read files and start processes through safe APIs, as far as the capabilities they ask for allow.

Every `.kur` file under the source root is a module, except in a directory reached through a symbolic link, which is not followed. A build stays off its inputs. A build of `OUTPUT` writes only `OUTPUT`, `OUTPUT.c` and what is under `OUTPUT.build`, stops before it writes anything if one of those is a module file, a manifest or a C source of the build, and cleans only the files an earlier build listed there as its own.

## Check by hand

Every literal, field access, destructuring and `match` of a type sits in a module where that type's shape is exposed. Every path that crosses a package boundary goes through an `export`.

Next: [Places and lending →](/book/places/)
