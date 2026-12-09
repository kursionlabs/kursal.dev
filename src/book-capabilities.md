+++
layout = "page.html"
section = "book"
title = "Capabilities in practice"
eyebrow = "Book · Part 2 · Chapter 14"
intro = "A reference that grants nothing, a linear capability that grants access, and a brand that ties them together."
permalink = "/book/capabilities/"
+++

Most of this chapter is the standard library, and not the language. It shows what the language's pieces add up to. The [quick guide](/guide/graph/) builds the same ideas step by step, and this chapter pins down the vocabulary.

## The pattern

1. A **Copy handle** names something and grants nothing. In std's arena it is `Ref[T, 'k]`, which can be copied freely, stored in other values and put into cycles.
2. A **linear capability** grants access. It is one type, `Tag!['k, 'p]`: a node `'p` of the tree of tokens for domain `'k`. The root, `Tag!['k, 'k]`, is written `Exclusive!['k]`: it is the only one that writes. Every node, the root included, reads.
3. A **brand** `'k` ties the two. A `Ref[T, 'k]` can only be used with a capability for `'k`.

Because the capability is linear and the handle is not, copying handles is free and the question "who may touch this memory right now?" has one answer in the program text: whoever holds the capability.

## One arena, one writer, a tree of readers

`std::arena::Arena!::new(seed)` returns `exists 'k. (Exclusive!['k], Arena!['k])`. `alloc` stores a value and returns a `Ref[T, 'k]`. `copy` reads through any reader, lent shared, and `set` writes through the writer, lent exclusively. These are library functions.

```kursal
use std::io::stdout;
use std::arena::Arena!;
use std::process::hash_seed;

fn main() {
    // An arena and the one Exclusive! capability of its fresh brand 'k.
    let mut exists 'k. (tag, arena) = Arena!::new(hash_seed());
    // A Ref is Copy and grants nothing; each access shows the capability.
    let a = &mut arena.alloc(&mut tag, 10u32);
    let b = &mut arena.alloc(&mut tag, 20u32);
    a.set(&mut tag, a.copy(&tag) + 1u32);   // read with `&tag`, write with `&mut tag`

    // Split the writer into two readers.
    let exists 'l, 'r. (left, right, split) = tag.split();
    let sum = a.copy(&left) + b.copy(&right);  // either reader may read

    // Only the two readers of this split discharge it, and that gives the writer back.
    let tag = split.discharge((left, right));
    arena.dispose(tag);
    f"{sum}\n".write(stdout()).dispose();
}
```

```text
31
```

Read it as a protocol.

- `a.copy(&tag)` lends the writer shared, for reading. `a.set(&mut tag, ..)` lends it exclusively, to one call. Without it there is no way to write.
- `tag.split()` **consumes** the writer and gives back two readers, `left` and `right`, and a receipt, `split`. A receipt names what is outstanding, and `receipt.discharge(owed)` pays it back; it is the one way past a receipt. Either reader may read. Neither may write.
- `split.discharge((left, right))` takes the two readers back and gives the writer again. Only then can `arena.dispose(tag)` run.

While readers are out there is no writer, because the writer was consumed. The checker never reasons about data races. It sees a linear value that was handed over.

Writing needs a context that lends the writer, `Mutate[C -> 'k, R]` in `core::cap`, and only the root `Tag!['k, 'k]` has an instance. A reader's node brand was minted fresh by the `split` that made it, so it is never `'k`, and writing with one finds no instance:

<!-- kursal-prelude
use std::arena::Arena!;
use std::process::hash_seed;
-->
```kursal
fn main() {
    let mut exists 'k. (tag, arena) = Arena!::new(hash_seed());
    let a = &mut arena.alloc(&mut tag, 10u32);
    let mut exists 'l, 'r. (left, right, split) = tag.split();
    a.set(&mut left, 1u32);
    arena.dispose(split.discharge((left, right)));
}
```

```text
lib.kur:7:5: no instance of Mutate[Tag!['k, 'l], 'k, _]
  7 |     a.set(&mut left, 1u32);
    |     ^
```

Discharging with anything but the pair that split made is an ordinary brand mismatch. The receipt names both of its readers, so even swapping them is caught:

<!-- kursal-prelude
use std::arena::Arena!;
use std::process::hash_seed;
-->
```kursal
fn main() {
    let mut exists 'k. (tag, arena) = Arena!::new(hash_seed());
    let exists 'l, 'r. (left, right, split) = tag.split();
    arena.dispose(split.discharge((right, left)));
}
```

```text
lib.kur:6:19: brand mismatch: (Tag!['k, 'l], Tag!['k, 'r]) and (Tag!['k, 'r], Tag!['k, 'l]); 'l was opened at 5:5, 'r at 5:5
  6 |     arena.dispose(split.discharge((right, left)));
    |                   ^
```

There is no special rule for either: `set` asks for an instance that only the root has, and `discharge` asks for the brands its own split minted.

## Code that only reads

A function that only reads a domain asks for any reader of it: `where Read[C -> 'k]`, with the context lent shared. The writer, either reader and an arena holding its capability all qualify, so one function serves every stage of the protocol:

```kursal
use std::io::stdout;
use std::arena::Arena!;
use std::cap::Read;
use std::mem::Ref;
use std::process::hash_seed;

// Reads through any capability of 'k: the writer or a reader.
forall C, 'k where Read[C -> 'k].
fn total(&cx: C, a: Ref[u32, 'k], b: Ref[u32, 'k]) -> u32 {
    a.copy(&cx) + b.copy(&cx)
}

fn main() {
    let mut exists 'k. (tag, arena) = Arena!::new(hash_seed());
    let a = &mut arena.alloc(&mut tag, 1u32);
    let b = &mut arena.alloc(&mut tag, 2u32);
    let before = total(&tag, a, b);
    let exists 'l, 'r. (left, right, split) = tag.split();
    let during = total(&left, a, b) + total(&right, a, b);
    arena.dispose(split.discharge((left, right)));
    f"{before} {during}\n".write(stdout()).dispose();
}
```

```text
3 6
```

`Read` is how the standard library's read-only functions are written: text, hashing, comparing and formatting all take their context `&cx` under it, and `()` reads `'static` text, such as a literal.

## A capability cannot be forged

The capability types hide their shape. Only the module that declares them can build one, and the only safe way to get one comes with a fresh brand. Building one from a brand read off a `Ref` fails:

<!-- kursal-prelude
use std::arena::Arena!;
use std::cap::Tag!;
use std::process::hash_seed;
-->
```kursal
fn main() {
    let mut exists 'k. (tag, arena) = Arena!::new(hash_seed());
    let a = &mut arena.alloc(&mut tag, 10u32);
    let brand = a.into_parts().1;
    arena.dispose(Tag!.{ marker: brand, node: brand });
    tag.dispose();
}
```

```text
lib.kur:8:19: the shape of core::cap::Tag! is not exposed here
  8 |     arena.dispose(Tag!.{ marker: brand, node: brand });
    |                   ^
```

That is the encapsulation of chapter 11 doing the work of a capability system. A brand witness plus a hidden shape is all it takes.

## A bigger example

[`examples/graph`](https://github.com/kursionlabs/kursal/tree/main/examples/graph) builds a cyclic graph in one arena with no `unsafe`, walks the cycle, and edits the graph again. It prints:

```text
from node 0, around the cycle 0 -> 1 -> 2 -> 0 and on to 3: 4 nodes
from node 3: 1 node
from node 0, once 3 -> 4 is added: 5 nodes
```

[`examples/generic_capabilities`](https://github.com/kursionlabs/kursal/tree/main/examples/generic_capabilities) shows a user-written resource over a raw heap pointer, gated by the same capabilities.

## What the language does not do

The types prove how access tokens are used. They do not prove that a pointer or an operating-system object was uniquely owned when it was branded. **A resource's own module must make every safe access path demand the capability.** That is the library author's obligation, and it is checked by hand. A shape visible only inside a package, written `exposed(package)`, is how a library keeps its own capability internals out of reach.

Capabilities are not a runtime mechanism either. They take no space, and nothing is checked when the program runs.

## Check by hand

For a library author: every function that touches the protected memory takes the capability of the right brand, reading under `Read` and writing under `Mutate`, and no function turns a `Brand['k]` into a capability. For a user: read what each call needs, and where the capability goes between uses.

Next: [Unsafe and raw pointers →](/book/unsafe/)
