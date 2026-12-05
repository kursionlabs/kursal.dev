+++
layout = "page.html"
section = "guide"
title = "Looking without consuming"
eyebrow = "Guide · 3 of 8"
intro = "Ask a handle where it is, or move it along, without closing it."
permalink = "/guide/places/"
+++

A handle with a position needs to be asked where it is, and moved. With only what we have so far, every question hands the handle in and gets it back:

```kursal
fn tell_threaded(h: Handle!) -> (Handle!, u64) {
    let pos = h.pos;
    (h, pos)
}
```

and every call site threads it through, `let (h, before) = tell_threaded(h);`. That is correct, and it gets old quickly. The handle is only on loan, and the call should say so.

## A lend is a parameter mode

Write `&` or `&mut` before a parameter name and the caller lends its own value for the duration of the call. The two modes differ in what the callee may do:

- `&h` lends `h` **shared**. The callee only reads it. Any binding can be lent this way.
- `&mut h` lends `h` **exclusively**. The callee may change it, or take it apart and put another value back. What the caller lends has to be a `let mut`, since a plain `let` never changes once bound, which is why `main` below binds `h` with `let mut`.

The mode written at the call is the mode the parameter declares:

```kursal
use std::io::stdout;

struct Handle! {
    id: u64,
    pos: u64,
}

fn open(id: u64) -> Handle! {
    Handle!.{ id, pos: 0 }
}

fn close(h: Handle!) -> u64 {
    let { id, pos } = h;
    pos
}

// Without places: take the handle, hand it back with the answer.
fn tell_threaded(h: Handle!) -> (Handle!, u64) {
    let pos = h.pos;
    (h, pos)
}

// A shared lend: `&h` lets `tell` read the caller's handle for the call.
fn tell(&h: Handle!) -> u64 {
    h.pos
}

// An exclusive lend: the callee may take the value apart, as long as it
// puts one back.
fn advance(&mut h: Handle!, n: u64) {
    let { id, pos } = h;
    h = Handle!.{ id, pos: pos + n };
}

fn main() {
    let h = open(7);
    let mut (h, before) = tell_threaded(h);
    advance(&mut h, 5);
    advance(&mut h, 2);
    let after = tell(&h);
    let last = close(h);
    f"before {before}, after {after}, closed at {last}\n".write(stdout()).dispose();
}
```

It prints `before 0, after 7, closed at 7`.

`tell` and `advance` never own the handle. `tell` only reads it. `advance` may take it apart, as long as a value is back in the place before the function returns. The reference compiler's test fixture `reference-compiler/tests/fixtures/at_sugar` states the relationship in a comment: `let x = mint(&mut t);` is `let (t, x) = mint(t);`. An exclusive lend is a handing back, written once, in the signature. A shared lend is a look that leaves the value as it was.

## What the checker refuses

A callee that does not restore the value, here a `steal` that takes the handle apart and returns only its position:

```
lib.kur:38:5: demo::steal: lent value 'h' must be restored before return
  38 |     pos
     |     ^
```

The same place lent exclusively twice in one call, as in `swap_pos(&mut h, &mut h)`:

```
lib.kur:45:5: demo::main: 'h' overlaps another place the same call lends
  45 |     swap_pos(&mut h, &mut h);
     |     ^
```

Lending it shared twice, `same(&h, &h)`, is refused too, because `Handle!` is linear and a linear place lent shared is still lent whole. Two shared lends of one place may overlap only when its type is Copy.

Returning a lend is not possible. `-> &Handle!` is a syntax error. And `&x` is allowed only as a call argument, a receiver, or a match scrutinee, so `&x as *u32` is rejected too.

Lending a `let` exclusively is refused, because an exclusive lend may change what it lends. With `let (h, before) = ...` in `main`:

```
lib.kur:38:18: h is not mutable; a place lent &mut must be a `let mut`
  38 |     advance(&mut h, 5);
     |                  ^
```

A shared lend stays read only inside the callee. A `tell` that assigned `h` is rejected with `h is lent shared (&) and cannot be assigned; take it `&mut h` to change it`. And the mode at the call has to match: `tell(&mut h)` is refused with ``an & parameter takes `&place` ``.

Lending a value that was already moved away fails as you would expect. `examples/bad/push_after_finish.kur` reports `value 'builder' has been moved and cannot be lent`.

## What `&` is not

`&` and `&mut` are **parameter modes**, not types. There is no reference type to store in a struct, return from a function, capture in a closure or take the address of. A lend lasts one call. That is why there are no lifetimes to talk about here, and why it is not a Rust-style borrow.

In the generated C, a lend is a pointer to the caller's storage, `const` when it is shared (a zero-size one is passed as nothing). This guide makes no performance claim about it.

## Check it in your head

Read `f(&mut x)` as `x = f(x)`, with the result paired in, and `f(&x)` as a call that reads `x` and leaves it. In the callee, an exclusive place holds a value at every return, and a shared one is never changed. No two lends in one call overlap, unless both are shared at a Copy type. That is all you check per call.

## What this leaves open

A lend cannot outlive its call, so it cannot be stored. A structure whose parts point at each other, a graph, cannot be built out of lends.

Next: [pointers you can copy, and who may use them →](/guide/graph/)

Examples: [`examples/stock`](https://github.com/kursionlabs/kursal/tree/main/examples/stock) and [`examples/shop`](https://github.com/kursionlabs/kursal/tree/main/examples/shop).
