+++
layout = "page.html"
section = "guide"
title = "unsafe as a stated contract"
eyebrow = "Guide · 6 of 8"
intro = "Call C's malloc and free, read raw memory, and say out loud what you are promising."
permalink = "/guide/unsafe/"
+++

Everything above has to bottom out somewhere. At the bottom there are raw pointers, calls into C and operations the checker cannot reason about. kursal does not hide them. It makes each one carry the word `unsafe` at the place it happens, and asks you to write down what you are promising when you do.

This is adapted from `examples/heap`, with an `unsafe fn` and a `main` added:

```kursal
use std::io::stdout;
use std::option::Option;
use std::ptr::is_null;

extern "C" fn malloc(size: usize) -> *u8;
extern "C" fn free(p: *u8);

// Stores `v` in a fresh heap block and reads it back.
fn round_trip(v: u32) -> Option[u32] {
    let raw = unsafe malloc(4usize);
    if is_null(raw) {
        return Option::None;
    }
    // `raw` is a live block of 4 bytes, aligned for every type.
    let p = unsafe (raw as *u32);
    unsafe *p = v;
    let read = unsafe read_u32(p);
    // Nothing reads `p` again, and `raw` came from `malloc`.
    unsafe free(raw);
    Option::Some.(read)
}

// The caller vouches that `p` points at a live, initialized `u32`.
unsafe fn read_u32(p: *u32) -> u32 {
    unsafe *p
}

fn main() {
    match round_trip(42) {
        Some(v) => f"read back {v}\n".write(stdout()).dispose().ignore(),
        None => f"out of memory\n".write(stdout()).dispose().ignore(),
    };
}
```

It prints `read back 42`.

The comments are part of the idea. Each `unsafe` marks one operation, and the sentence next to it says why this one is fine: the block is live, nothing reads the pointer again, the memory came from `malloc`. Where the promise is made by a caller instead, `unsafe fn read_u32` says so in its signature, and its comment states what the caller vouches for.

## What the checker enforces

That the marker is there. Without it:

```text
lib.kur:17:16: calling an unsafe function needs unsafe
  17 |     let read = read_u32(p);
     |                ^
```

That is for calling `read_u32(p)` bare. Reading `*p` bare in its place gets `reading through a raw pointer needs unsafe` instead, at the same column. Each message names the operation that needs the marker. Calling `free(raw)` without `unsafe` gets the first message again. A store without the marker gets a message showing how it is written, `unsafe *p = v;`, and a pointer cast without it is told that a safe `as` converts only between number types and from a `NonNull` to its pointer. The repository's `examples/bad/close_by_number.kur`, `write_by_number.kur` and `safe_adopt.kur` all report `calling an unsafe function needs unsafe`.

## What it does not

Nothing checks that a contract is kept. [`lib/std/CONTRACTS.md`](https://github.com/kursionlabs/kursal/blob/main/lib/std/CONTRACTS.md) says it itself: a signature classification is not a proof of its implementation. `unsafe` is a way to **find** the places that need a human, and a place to **write down** what that human must be sure of.

- `unsafe` marks one operation. There are no `unsafe { }` blocks.
- Inside an `unsafe fn`, each unsafe operation still carries its own `unsafe`. The `unsafe fn` only says that callers take on an obligation.
- `as` between number types is safe, and so is `as` from a `NonNull` to its pointer. Every other cast reinterprets bits and needs `unsafe`.
- kursal is not memory safe by default. It is a language in which you can *build* a safe abstraction over this, which is the next step.

## Check it in your head

Every operation that can break memory carries `unsafe` at its own site, inside an `unsafe fn` too: a raw read or write, any cast but the two safe kinds, a call of an extern function or an `unsafe fn`, an atomic or volatile access, `alloca`, a fence, a lend of a raw pointer's target (`f(unsafe @*p)`). That list of sites is what a reviewer audits, and it is a list you can read off the page.

## What this leaves open

Every caller of `round_trip` has the contract handed to it by hand, unless someone writes it once. How do you keep a contract once, for every caller?

Next: [wrap it in your own resource →](/guide/resource/)

Examples: [`examples/heap`](https://github.com/kursionlabs/kursal/tree/main/examples/heap), [`examples/atomics`](https://github.com/kursionlabs/kursal/tree/main/examples/atomics) and [`examples/host`](https://github.com/kursionlabs/kursal/tree/main/examples/host).
