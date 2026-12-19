+++
layout = "page.html"
section = "book"
title = "Closures and function values"
eyebrow = "Book · Part 1 · Chapter 9"
intro = "A closure carries the values it captured. If one of them is linear, the closure is too."
permalink = "/book/closures/"
+++

```kursal
use std::io::stdout;

fn double(x: u32) -> u32 { x * 2 }

// A plain function value.
fn apply_fn(f: fn(u32) -> u32, x: u32) -> u32 {
    f(x)
}

// A closure parameter called once: its environment is a hidden type parameter.
fn apply_once(f: closure(u32) -> u32, x: u32) -> u32 {
    f(x)
}

// Called twice, so the environment must be Copy; it is named to say so.
forall Env where Copy[Env].
fn apply_twice(f: closure[Env](u32) -> u32, x: u32) -> u32 {
    f(f(x))
}

fn main() {
    let offset = 10u32;
    let a = apply_fn(double, 4);            // a named fn as a value
    let g = double;
    let b = g(5);
    let c = apply_once(|x| x + offset, 1);   // captures `offset` by copy
    let d = apply_twice(|x| x + offset, 1);
    let e = apply_twice(|x| -> u32 {
        let y = x * 3;
        y + 1
    }, 2);
    f"{a} {b} {c} {d} {e}\n".write(stdout()).dispose().ignore();
}
```

```text
8 10 11 21 22
```

## Writing a closure

- `|x| x + 1` and `|x: u32| x + 1`
- `|| 42`, with no parameters
- `|x| -> u32 { let y = x * 3; y + 1 }`, with a block body and a result type

A closure that captures something is written where it is passed, as an argument of the call it is for. It is not bound with `let`, stored or returned:

<!-- kursal-prelude
fn apply_once(f: closure(u32) -> u32, x: u32) -> u32 { f(x) }
-->
```kursal
fn main() {
    let offset = 10u32;
    let add = |x: u32| x + offset;
    apply_once(add, 1);
}
```

```text
lib.kur:4:15: a closure that captures is written where it is passed, as a call argument; it cannot be bound, stored or returned
  4 |     let add = |x: u32| x + offset;
    |               ^
```

A closure that captures nothing is still an ordinary value you can bind: `let twice = |x: u32| x * 2;`.

A closure captures the local variables it mentions. A value that is Copy is captured by copy, and a linear value is **moved in**. Moving a linear value into a closure makes the closure itself linear, and it then has to be called, or handed on, exactly once.

A closure holds its own value of what it captures, a copy or the value moved in, so it cannot change the original. Assigning to a captured name, or lending it, is rejected, even when the name is a `let mut`:

```kursal
fn main() {
    let mut total = 0u32;
    let add = |x: u32| { total = total + x; };
    add(1);
}
```

```text
lib.kur:3:26: total is captured, and a body cannot assign what it captures; assign it outside, lend the closure to the call, or give a closure a place parameter for it
  3 |     let add = |x: u32| { total = total + x; };
    |                          ^
```

Lending it, as in `|| c.&tick()` with the `Counter` of chapter 5, gives `c is captured, and a body cannot lend what it captures; lend it outside, or give a closure a place parameter for it`. Make the change outside the closure, have the closure return the new value, or give the closure a place parameter (chapter 12).

## Two kinds of function value

A **function value** is written `fn(A) -> R`. A named function used without parentheses is one, as in `apply_fn(double, 4)` and `let g = double;`. It carries nothing with it.

A **closure** carries an environment, the values it captured. Its type is `closure[Env](A) -> R`, where `Env` is a type parameter for that environment. Two closures with the same signature but different captures have different `Env`.

As a parameter, you can leave `Env` unnamed and write `closure(A) -> R`, as `apply_once` does. The environment is then a hidden type parameter, and this form is only allowed for parameters. When a function needs to say something about the environment, it names it, as `apply_twice` does with `where Copy[Env]`.

A closure parameter does not accept a plain function value. To pass `double` to `apply_once`, wrap it: `apply_once(|x| double(x), 4)`.

## Calling more than once

Calling a closure uses it up unless its environment is Copy. That follows from the rule for linear values. A closure that captured a linear ticket is linear:

```kursal
let t = issue(4);
let r = apply_once(|x| x + redeem(t), 1);   // t moves into the closure, which is called once
```

Handing a closure that moved a linear value to a function that calls it twice fails:

(after the three one-line `Ticket!` declarations from chapter 6)

<!-- kursal-prelude
struct Ticket! { seat: u32 }
fn issue(seat: u32) -> Ticket! { Ticket!.{ seat } }
fn redeem(t: Ticket!) -> u32 { let { seat } = t; seat }
forall Env where Copy[Env].
fn apply_twice(f: closure[Env](u32) -> u32, x: u32) -> u32 { f(f(x)) }
-->
```kursal
fn main() {
    let t = issue(4);
    let r = apply_twice(|x| x + redeem(t), 1);
}
```

```text
lib.kur:8:13: type argument must satisfy Copy
  8 |     let r = apply_twice(|x| x + redeem(t), 1);
    |             ^
```

Inside a function, a `closure(...)` parameter that is called twice is rejected for the same reason, since nothing says its environment is Copy:

```kursal
fn apply_twice(f: closure(u32) -> u32, x: u32) -> u32 {
    f(f(x))
}
```

```text
lib.kur:2:7: demo::apply_twice: value 'f' has been moved or is only partially available
  2 |     f(f(x))
    |       ^
```

The fix is to name the environment and say it is Copy, as in the program at the top.

## Lending a closure to a call

A closure passed by value holds its own copy of what it captures, so it cannot change the original. To let a closure change the caller's variables, lend it to the call. `@|x| ...` lends it exclusively and `&|x| ...` lends it to be read, and the parameter says which with the same mark:

```kursal
use std::io::stdout;

fn each(n: u32, @f: closure(u32) -> ()) {
    let mut i = 0u32;
    while i < n {
        f(i);
        i = i + 1;
    }
}

fn main() {
    let mut total = 0u32;
    each(4, @|i| { total = total + i; });
    f"{total}\n".write(stdout()).dispose().ignore();
}
```

```text
6
```

What the closure captures is lent along with it and given back when the call returns. So the callee may call it any number of times, with no `Copy[Env]` to name, and the body may assign what it captures: a capture it changes has to be a `let mut`. Inside `each`, the lent parameter can only be called, lent on to another call, or captured by another lent closure. A lent closure is also written at the call, never bound. The standard library takes lent closures where it makes sense: `update` on a collection, `Mutex::update`, `each` on a map, and `sort_by` take one, while iterator adapters and `fold` still take closures by value.

## What is not here

This chapter covers closures as arguments. Returning a closure from a function is not covered yet, because the way to write its type is still being settled.

## Check by hand

For a closure, list what it mentions from outside. If any of it is linear, the closure is linear and is called once or handed on. A function that calls its closure parameter more than once says `Copy[Env]`.

Next: [for and f-strings →](/book/iteration/)
