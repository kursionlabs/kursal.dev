+++
layout = "page.html"
section = "book"
title = "Places and lending"
eyebrow = "Book · Part 2 · Chapter 12"
intro = "A function can read or change the caller's own variable without owning it and without a reference type. Lending is a mode of a parameter: shared with &, exclusive with &mut."
permalink = "/book/places/"
+++

Part 1 used `&` and `&mut` without the whole story: `&mut a.tick()` in chapter 5, and `for x in &mut it` in chapter 10. This chapter is the whole story. A **place** is a variable, a field of one, or a parameter. To **lend** a place is to let a callee use it for the length of one call. The callee does not get a pointer it can keep. When the call returns, the place is the caller's again.

A lend has one of two modes:

- `&x` lends `x` **shared**. The callee only reads it. Any binding can be lent this way.
- `&mut x` lends `x` **exclusively**. The callee may read it, change it, or move a value out of it and put another back. Its root has to be a `let mut`.

Neither is a type. There is no `&T` to store, return or put in a struct. The mode appears in a signature, to say how a parameter is lent, and at a call, to say what is being lent; the two must agree.

The structs in this chapter are `exposed` (chapter 11) so that every example can be one file.

## The forms

```kursal
use std::io::stdout;

exposed struct Counter {
    n: u32,
}

impl Counter {
    // `&self`: the method only reads the caller's counter.
    fn value(&self) -> u32 {
        self.n
    }

    // `&mut self`: the method changes the caller's counter in place.
    fn tick(&mut self) -> u32 {
        self.n = self.n + 1;
        self.n
    }
}

exposed struct Pair {
    left: Counter,
    right: Counter,
}

// A shared place parameter: `c` is the caller's counter, read only.
fn doubled(&c: Counter) -> u32 {
    c.n * 2
}

// An exclusive place parameter: the callee's changes to `c` are the caller's.
fn bump_twice(&mut c: Counter) -> u32 {
    &mut c.tick();
    &mut c.tick()
}

fn main() {
    let mut a = Counter.{ n: 0 };
    let one = &mut a.tick();          // lend `a` exclusively to a `&mut self` method
    let three = bump_twice(&mut a);   // ... and to an exclusive place parameter
    let six = doubled(&a);            // lend `a` shared
    let seen = &a.value();            // ... and to a `&self` method
    let mut p = Pair.{ left: Counter.{ n: 10 }, right: Counter.{ n: 20 } };
    let l = &mut p.left.tick();       // lend a field of a `let mut`
    let r = &mut p.right.tick();
    f"{one} {three} {six} {seen} {l} {r}\n".write(stdout()).dispose();
}
```

```text
1 3 6 3 11 21
```

- `fn f(&c: Counter)` declares a **shared place parameter**: inside the function, `c` is the caller's variable, read only. `fn f(&mut c: Counter)` declares an **exclusive** one: assigning to `c` or its fields changes the caller's.
- `&self` and `&mut self` are the same two modes for a method's receiver.
- At a call, `f(&a)` and `f(&mut a)` lend `a`, and `&a.value()` and `&mut a.tick()` lend `a` as the receiver. The mode written at the call is the mode the callee declares.

## What each mode allows

A shared lend needs nothing of the place: a `let`, a by-value parameter and a field of either can all be lent `&`. An exclusive lend needs a place that may change, a `let mut`, an exclusive place parameter, or the binder of a match that lends exclusively (below):

<!-- kursal-prelude
exposed struct Counter { n: u32 }
impl Counter { fn tick(&mut self) -> u32 { self.n = self.n + 1; self.n } }
-->
```kursal
fn main() -> i32 {
    let a = Counter.{ n: 0 };
    (&mut a.tick() as i32)
}
```

```text
lib.kur:5:11: a is not mutable; a place lent &mut must be a `let mut`
  5 |     (&mut a.tick() as i32)
    |           ^
```

The line numbers in the failing examples count the declarations each one needs first, `Counter` and its `tick` for most of them, written on one line each. The fix is `let mut a`. A by-value parameter cannot be lent `&mut` either; ask for `&mut c: Counter` if the function has to change the caller's value.

Inside the callee, a shared place parameter stays read only. It cannot be assigned, lent `&mut` or moved out of:

<!-- kursal-prelude
exposed struct Counter { n: u32 }
-->
```kursal
fn reset(&c: Counter) {
    c.n = 0;
}

fn main() {
    let a = Counter.{ n: 5 };
    reset(&a);
}
```

```text
lib.kur:3:5: c is lent shared (&) and cannot be assigned; take it `&mut c` to change it
  3 |     c.n = 0;
    |     ^
```

The mode at the call has to be the callee's. Lending `&mut a` to a shared parameter, or `&a` to an exclusive one, is an error at the argument, because what the call promises the caller differs:

<!-- kursal-prelude
exposed struct Counter { n: u32 }
fn doubled(&c: Counter) -> u32 { c.n * 2 }
-->
```kursal
fn main() -> i32 {
    let mut a = Counter.{ n: 1 };
    (doubled(&mut a) as i32)
}
```

```text
lib.kur:5:6: an & parameter takes `&place`
  5 |     (doubled(&mut a) as i32)
    |      ^
```

## Lending a value that is not in a place

A shared parameter can be handed a value that has no place of its own: `&(e)` lends a temporary holding the value of `e`, for the length of the call. It works for a literal, `&7u32` or `&"text"`, and for any parenthesized expression. The temporary is lent shared only and holds a Copy value; bind a linear value first and lend its place.

```kursal
use std::io::stdout;

exposed struct Counter {
    n: u32,
}

fn doubled(&c: Counter) -> u32 {
    c.n * 2
}

fn twice(&x: u32) -> u32 {
    x + x
}

fn main() {
    let a = twice(&21u32);
    let b = twice(&(a + 1u32));
    let c = doubled(&(Counter.{ n: 4 }));
    f"{a} {b} {c}\n".write(stdout()).dispose();
}
```

```text
42 86 8
```

`&x.m()` still lends `x` to `m`, as a receiver; `&(x.m())` lends the result of `m` instead.

## Lending is not storing

A lend lasts for one call. It cannot be kept, returned or captured:

<!-- kursal-prelude
exposed struct Counter { n: u32 }
-->
```kursal
fn main() -> i32 {
    let a = Counter.{ n: 0 };
    let r = &a;
    0
}
```

```text
lib.kur:4:13: & lends a place only as a call argument `f(&x)`, a receiver `&x.m()` or a match scrutinee `match &x`
  4 |     let r = &a;
    |             ^
```

Writing `&Counter` as a return type is a syntax error. Those are the same fact seen twice: `&` and `&mut` are argument modes, not types, so there is nothing for a lifetime to describe.

A closure holds its own value of what it mentions, a copy or the value moved in (chapter 9), so it cannot lend or assign them either. A closure that has to change something takes it as a place parameter instead, which is the last example below.

<!-- kursal-prelude
exposed struct Counter { n: u32 }
impl Counter { fn tick(&mut self) -> u32 { self.n = self.n + 1; self.n } }
-->
```kursal
fn main() -> i32 {
    let mut a = Counter.{ n: 0 };
    let next = || &mut a.tick();
    (next() as i32)
}
```

```text
lib.kur:5:24: a is captured, and a body cannot lend what it captures; lend it outside, or give a closure a place parameter for it
  5 |     let next = || &mut a.tick();
    |                        ^
```

## Taking a place apart and putting it back

A callee may move a value out of an exclusive place parameter, as long as a value is back in it before the function returns:

```kursal
use std::io::stdout;

exposed struct Token! {
    id: u32,
}

exposed struct Slot! {
    token: Token!,
    uses: u32,
}

// Takes the token out of the slot, hands back a new one, and returns the old
// id. `s` is moved out whole and put back before the function returns.
fn swap_token(&mut s: Slot!, fresh: Token!) -> u32 {
    let { token, uses } = s;          // `s` is now moved out
    let { id } = token;
    s = Slot!.{ token: fresh, uses: uses + 1 };   // ... and restored
    id
}

fn main() {
    let mut slot = Slot!.{ token: Token!.{ id: 1 }, uses: 0 };
    let old = swap_token(&mut slot, Token!.{ id: 2 });
    let { token, uses } = slot;
    let { id } = token;
    f"old {old}, new {id}, uses {uses}\n".write(stdout()).dispose();
}
```

```text
old 1, new 2, uses 1
```

This is how a linear value can be looked at and changed without being handed over. The caller sees the place full again after the call. Leave the place empty and the function is rejected:

<!-- kursal-prelude
exposed struct Token! { id: u32 }
exposed struct Slot! { token: Token!, uses: u32 }
-->
```kursal
// Moves the slot out and never puts it back.
fn take_token(&mut s: Slot!) -> Token! {
    let { token, uses } = s;
    token
}

fn main() {
    let mut slot = Slot!.{ token: Token!.{ id: 1 }, uses: 0 };
    let t = take_token(&mut slot);
    let { id } = t;
    let { token, uses } = slot;
    let { id } = token;
}
```

```text
lib.kur:6:5: demo::take_token: lent value 's' must be restored before return
  6 |     token
    |     ^
```

A linear value can be read without any of this: lend it shared. `fn id_of(&s: Slot!) -> u32 { s.token.id }` reads the slot and leaves it the caller's, untouched.

## Lending on every path

Branches may each lend a place, and both sides of `&&` may too. A match can lend what it looks at, and the case's binder is then a place whose changes land in the original:

```kursal
use std::io::stdout;
use std::option::Option;

exposed struct Counter {
    n: u32,
}

impl Counter {
    fn tick(&mut self) -> u32 {
        self.n = self.n + 1;
        self.n
    }

    fn below(&self, limit: u32) -> bool {
        self.n < limit
    }
}

fn main() {
    let mut a = Counter.{ n: 0 };
    // Each branch of an `if` may lend `a`.
    let x = if a.n == 0 { &mut a.tick() } else { &mut a.tick() + 100 };
    // So may both sides of `&&`; the right side lends only when the left is true.
    let both = &a.below(5) && &a.below(3);
    // A match on a lent place: a case's binder is a place too.
    let mut slot = Option::Some.(Counter.{ n: 7 });
    let y = match &mut slot {
        Some(c) => &mut c.tick(),
        None => 0,
    };
    let z = match slot {
        Some(c) => c.n,
        None => 0,
    };
    f"{x} {both} {y} {z} {a.n}\n".write(stdout()).dispose();
}
```

```text
1 true 8 8 1
```

`match &mut slot` lends `slot`, so `&mut c.tick()` inside the case changed the counter stored in `slot`, and the later by-value match reads 8.

The arms of a shared `match &x` only read `x`, as a function reads an `&` parameter. An arm may not move a linear value out of `x` or its payload (binders and closure captures included), assign `x`, or lend it `&mut`. Each is an error, for example `'e' is lent shared (&) by the match at 4:5 and cannot be assigned`, and `'e' is lent shared (&) by the match at 5:5 and cannot be lent &mut`. A Copy payload is read as before.

## Patterns, disjoint parts, closures

`let mut` takes the same patterns as `let`, and every name it binds may change. Disjoint parts of one place can be lent in the same call, any number of them. A closure that must change something takes it as a place parameter, written `closure[Env](&mut _: Counter) -> u32`, and the closure itself is written `|&mut k| &mut k.tick()`.

```kursal
use std::io::stdout;

exposed struct Counter {
    n: u32,
}

impl Counter {
    fn tick(&mut self) -> u32 {
        self.n = self.n + 1;
        self.n
    }
}

exposed struct Trio {
    left: Counter,
    middle: Counter,
    right: Counter,
}

fn add3(&mut x: Counter, &mut y: Counter, &mut z: Counter) -> u32 {
    &mut x.tick() + &mut y.tick() + &mut z.tick()
}

// A closure that changes something takes it as a place parameter.
forall Env where Copy[Env].
fn twice(&mut c: Counter, step: closure[Env](&mut _: Counter) -> u32) -> u32 {
    step(&mut c) + step(&mut c)
}

fn main() {
    // `let mut` takes `let`'s patterns, and every name it binds may change.
    let mut (a, b) = (Counter.{ n: 0 }, Counter.{ n: 100 });
    let mut [c, d] = [Counter.{ n: 5 }, Counter.{ n: 6 }];
    &mut a.tick();
    &mut b.tick();
    &mut c.tick();
    &mut d.tick();
    // Disjoint fields of one place may be lent in the same call.
    let mut t = Trio.{ left: Counter.{ n: 1 }, middle: Counter.{ n: 2 }, right: Counter.{ n: 3 } };
    let s = add3(&mut t.left, &mut t.middle, &mut t.right);
    let w = twice(&mut a, |&mut k| &mut k.tick());
    f"{a.n} {b.n} {c.n} {d.n} {s} {w}\n".write(stdout()).dispose();
}
```

```text
3 101 6 7 9 5
```

`twice` calls its closure twice, so the environment has to be `Copy`, as in chapter 9.

## Two lends must not overlap

One call cannot lend the same place exclusively twice, or a place together with one of its own parts:

<!-- kursal-prelude
exposed struct Counter { n: u32 }
impl Counter { fn tick(&mut self) -> u32 { self.n = self.n + 1; self.n } }
-->
```kursal
fn add(&mut x: Counter, &mut y: Counter) -> u32 {
    &mut x.tick() + &mut y.tick()
}

fn main() -> i32 {
    let mut a = Counter.{ n: 0 };
    (add(&mut a, &mut a) as i32)
}
```

```text
lib.kur:9:6: demo::main: 'a' overlaps another place the same call lends
  9 |     (add(&mut a, &mut a) as i32)
    |      ^
```

Two shared lends of the same place may overlap when its type is Copy, since neither callee changes it: `same(&a, &a)` is fine for a `Counter`. A linear place lent shared is still lent whole, so it overlaps every other lend of itself. What is always allowed is a call that lends a place again inside its own arguments, because the inner call finishes before the outer one lends: `&mut a.add(&mut a.tick())` is fine.

This is the rule the fuzzing story on the [compiler page](/compiler/) mentions. It is what lets a callee change an exclusive place parameter without anything else in the call being able to see the same memory, and what lets the C compiler be told so (`restrict`).

## Check by hand

Every `&mut x` has a `let mut`, an exclusive place parameter, `&mut self` or the binder of an exclusive match at its root. Every `&x` lends to a parameter declared `&`. A shared place parameter is only read. Every function that moves an exclusive place parameter out writes it back on every path. No call lends overlapping places unless both lends are shared at a Copy type.

Next: [Brands and existentials →](/book/brands/)
