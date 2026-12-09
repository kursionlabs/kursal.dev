+++
layout = "page.html"
section = "guide"
title = "Many readers"
eyebrow = "Guide · 5 of 8"
intro = "Two walks read the shared graph, then the program writes to it again."
permalink = "/guide/readers/"
+++

Reading a graph does not need exclusive rights. Many readers at once is fine, as long as nobody writes while they do. kursal expresses that with a **tree of tokens**.

Every capability for domain `'k` has one type, `Tag!['k, 'p]`: the token at node `'p` of the domain's tree. The writer, `Exclusive!['k]`, is the root, `Tag!['k, 'k]`. Any node can be split into two children, each of which can read, and each split hands back a **receipt** for putting the children back together. Only the root writes. Discharging the root's receipt with its two children gives the writer back.

The imports and `Node` are as in step 4, plus `Tag!`:

<!-- kursal-prelude
use std::arena::Arena!;
use std::cap::{Exclusive!, Tag!};
use std::mem::Ref;
use std::io::stdout;
use std::option::Option;
use std::process::hash_seed;
forall 'k. exposed struct Node { id: u64, next: Option[Ref[Node['k], 'k]] }
-->
```kursal
// Any node of the tree, the root included, lets `walk` read; only the root writes.
forall 'k, 'q.
fn walk(&view: Tag!['k, 'q], at: Ref[Node['k], 'k], steps: u32) -> u64 {
    let mut here = at;
    let mut sum = 0u64;
    let mut i = 0u32;
    while i < steps {
        let node = here.copy(&view);
        sum = sum + node.id;
        match node.next {
            Some(n) => { here = n; },
            None => { i = steps; },
        };
        i = i + 1;
    }
    sum
}

fn main() {
    let mut exists 'k. (tag, arena) = Arena!::new(hash_seed());
    let a = &mut arena.alloc(&mut tag, Node.{ id: 1, next: Option::None });
    let b = &mut arena.alloc(&mut tag, Node.{ id: 2, next: Option::Some.(a) });
    a.set(&mut tag, Node.{ id: 1, next: Option::Some.(b) });

    // Split: the writer is consumed, and two readers and a receipt come back.
    let exists 'l, 'r. (left, right, split) = tag.split();
    let from_a = walk(&left, a, 3);
    let from_b = walk(&right, b, 3);

    // Join: both readers go back through the receipt, and the writer is back.
    let mut tag = split.discharge((left, right));
    a.set(&mut tag, Node.{ id: 10, next: Option::Some.(b) });
    let after = walk(&tag, a, 1);
    arena.dispose(tag);
    f"from a: {from_a}, from b: {from_b}, a after the write: {after}\n".write(stdout()).dispose();
}
```

It prints `from a: 4, from b: 5, a after the write: 10`.

The writer is a node of the tree too, `Tag!['k, 'k]`, so the same `walk` reads through it after the discharge.

## What the checker refuses

Writing through a reader has no way to type-check. With the split bound by `let mut exists` and a write `a.set(&mut left, ...)` between the walks:

```
lib.kur:35:5: no instance of Mutate[Tag!['k, 'l], 'k, _]
  35 |     a.set(&mut left, Node.{ id: 5, next: Option::None });
     |     ^
```

In plain words: writing needs a context that lends the domain's `Exclusive!['k]`; that is what the trait `Mutate` describes, and only the root `Tag!['k, 'k]` has an instance. A reader's node brand `'l` was minted fresh by the `split`, so it is never `'k`, and the call cannot type-check.

Getting the writer back from only one reader is also rejected, because the root's brand and the reader's are different. Disposing of the arena with `left` right after the walks, instead of discharging the split:

```
lib.kur:37:5: brand mismatch: Tag!['k, 'l] and Tag!['k, 'k]; 'l was opened at 33:5, 'k at 27:5
  37 |     arena.dispose(left);
     |     ^
```

Discharging with the wrong pair fails the same way: the receipt names both readers of its own split, so even `split.discharge((right, left))` is a brand mismatch.

## Fine print

- A tree of tokens is a type-level permission. It is not a lock, and nothing about it happens at run time. A reader can be moved into a thread like any other value, and the [concurrency chapter](/book/concurrency/) does exactly that, but it is the tree that makes this safe, not a rule about threads.
- There is no scoped "with readers" form. The protocol is flat: split, read, discharge.

## Check it in your head

Every `split` consumes its node and returns a `Split!` receipt that names the parent and both children, and only the root, whose node brand is `'k`, can write. So the writer can come back only after every reader has been handed back, and you can see that by following the receipts.

## What this leaves open

All of this so far is library code. The arena, the capabilities and the tree of tokens are written in kursal on top of something. How does that code touch raw memory and C?

Next: [`unsafe`, as a stated contract →](/guide/unsafe/)

Examples: [`examples/mem_shared_view`](https://github.com/kursionlabs/kursal/tree/main/examples/mem_shared_view), [`examples/generic_capabilities`](https://github.com/kursionlabs/kursal/tree/main/examples/generic_capabilities) and [`examples/graph`](https://github.com/kursionlabs/kursal/tree/main/examples/graph). The doc comments in [`lib/core/cap.kur`](https://github.com/kursionlabs/kursal/blob/main/lib/core/cap.kur) explain the two brands of a token and the split receipts.
