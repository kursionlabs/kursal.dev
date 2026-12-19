+++
layout = "page.html"
section = "book"
title = "Bindings and control flow"
eyebrow = "Book · Part 1 · Chapter 3"
intro = "let and let mut, functions, if as an expression, one kind of loop, and the type of something that never returns."
permalink = "/book/bindings/"
+++

## A tour in one program

```kursal
use std::io::stdout;
use std::process::trap;

const LIMIT: u32 = 100;

fn classify(n: u32) -> u32 {
    if n == 0 {
        0
    } else if n < 10 {
        1
    } else {
        2
    }
}

// The first divisor of n above 1, by an early return from a loop.
fn smallest_factor(n: u32) -> u32 {
    let mut d = 2u32;
    while d * d <= n {
        if n % d == 0 {
            return d;
        }
        d = d + 1;
    }
    n
}

fn checked_half(n: u32) -> u32 {
    if n % 2 == 1 {
        trap()
    } else {
        n / 2
    }
}

fn main() {
    const STEP: u32 = 7;
    let mut total = 0u32;
    let mut i = 0u32;
    while i < LIMIT {
        total = total + classify(i);
        i = i + STEP;
    }
    let label = if total > 20 { "big" } else { "small" };
    let x = 5u32;
    let x = x * 3;      // shadows the first x
    f"{total} {label} {x} {smallest_factor(91)} {checked_half(10)}\n".write(stdout()).dispose().ignore();
}
```

```text
27 big 15 7 5
```

## let and let mut

`let` makes a binding that never changes once it is bound. `let mut` makes one that can. You assign with `=` to a `let mut`, to a field of one (`p.x = 1`), or to a tuple element (`(p.0).1 = 1`). A `let mut` is also what you can **lend exclusively**: writing `@` before a name, as in `@sr` in chapter 1 or `for x in @it` in chapter 10, hands the value to a call that may change it, so the name has to be a `let mut`. A plain `&` lends a place to be read only, and works on any binding (chapter 12).

```kursal
fn main() {
    let count = 0u32;
    count = count + 1;
}
```

```text
lib.kur:3:5: count is not mutable
  3 |     count = count + 1;
    |     ^
```

There is no `+=` or other compound assignment, so write `count = count + 1`. Function parameters are immutable in the same way. What you can do is shadow one: `let n = n * 2;` makes a new `n`, and `let mut n = n;` makes one you can assign to or lend exclusively. The same `let mut x = x;` works for every name that is not mutable: a parameter, a method's `self` (`let mut self = self;`), and the name a `for` binds. Shadowing works for any name and the old binding is simply out of reach afterwards, which is why the program above can have two `x`.

Lending a plain `let` exclusively is an error:

```kursal
use std::io::stdout;
use std::iter::range;

fn main() {
    let r = range(1, 4);
    for i in @r {
        let printed = f"{i} ".write(stdout()).dispose().ignore();
    }
}
```

```text
lib.kur:6:15: r is not mutable; a place lent @ must be a `let mut`
  6 |     for i in @r {
    |               ^
```

Write `let mut r = range(1, 4);` and it prints `1 2 3 `. A parameter lent `@` (`@x: T`, or `@self` in chapter 5) can be lent on as it is. A parameter taken by value, `self` included, cannot, so bind it with `let mut` first.

A `let` can also take a pattern: a name, `_`, a tuple `(a, b)`, an array `[a, b, c]`, or a struct pattern `{ x, y: py, ..rest }`. Chapter 4 covers the last. `let mut` takes the same patterns, and every name it binds is mutable: `let mut (a, b) = pair;`, `let mut [first, second] = xs;`, `let mut { x, ..rest } = p;`.

## Functions

```kursal
fn name(a: T, b: U) -> R { body }
```

The body is a block, and a block's value is its last expression, without a semicolon. A function with no `->` returns `()`. `return value;` leaves early, and it needs its own semicolon. Writing `return n` as the last thing in a block, with no `;`, is rejected: ``a `return` at the end of a block ends with `;` ``.

Every parameter type and the return type are written out. Local bindings and closures can have their types inferred.

## if, else, while

`if` and `match` are expressions. When you use the value, every branch has to produce one, so an `if` with no `else` cannot be the value of a function that returns a `u32`. The condition has to be a `bool`, with no parentheses needed.

```kursal
let label = if total > 20 { "big" } else { "small" };
```

Two keywords leave a loop early. `break` jumps to the loop's exit and `continue` starts its next pass, so the loop's condition is checked again. Both have type `!`, take no label and no value, and apply to the innermost `while` or `for` of the same function. Like `return`, each is written with a `;` when it ends a block, and as the body of a match arm it needs its comma.

```kursal
use std::io::stdout;

// The sum of the odd numbers up to `limit`, stopping at the first multiple of 7 above 10.
fn odd_sum(limit: u32) -> u32 {
    let mut total = 0u32;
    let mut i = 0u32;
    while i < limit {
        i = i + 1;
        if i % 2 == 0 {
            continue;
        }
        if i > 10 && i % 7 == 0 {
            break;
        }
        total = total + i;
    }
    total
}

fn main() {
    let printed = f"{odd_sum(100)}\n".write(stdout()).dispose().ignore();
}
```

```text
100
```

A loop's condition is outside its body, so a `break` written in a condition leaves the enclosing loop. A closure's loops and a `foreach` body's loops are their own: a `break` inside one cannot leave a loop around it. A `break` or `continue` with no loop of its function around it is an error:

```kursal
fn main() {
    break;
}
```

```text
lib.kur:2:5: a `break` is outside the body of any loop of its function
  2 |     break;
    |     ^
```

There is no `loop` keyword. You can also leave a loop early with `return`, as `smallest_factor` does. Chapter 10 adds `for`, which is built on a trait, and Part 2 adds `foreach` for walking a data structure. A `while` always has the type `()`, even one that never ends.

## const

`const NAME: T = expr;` works at module level, inside a block (like `STEP` above) and inside an `impl`. It is evaluated at compile time, with the same results the arithmetic would give at run time (chapter 2).

## Functions that do not return

The type `!`, also spelled `Never`, belongs to an expression that never produces a value. `trap()` stops the program, and so does `std::process::exit(status)`. Because such a call never comes back, it fits anywhere a value of any type is expected, including the `else` branch below:

```kursal
use std::io::{stderr, stdout};
use std::fmt::Write;
use std::process::exit;
use std::str::Str;

fn die(msg: Str['static]) -> ! {
    stderr().put(msg).dispose().ignore();
    exit(2)
}

fn parse_digit(b: u8) -> u32 {
    if b >= b'0' && b <= b'9' {
        (b - b'0') as u32
    } else {
        die("not a digit\n")
    }
}

fn main() {
    f"{parse_digit(b'7')}\n".write(stdout()).dispose().ignore();
    f"{parse_digit(b'x')}\n".write(stdout()).dispose().ignore();
}
```

```text
7
```

The second call writes to standard error, so only `7` is on standard output, and the exit status is 2. `trap` also needs an import: `use std::process::trap;`.

## Check by hand

For each function, every `return` and the block's last expression have the declared result type. Each name you assign to or lend with `@` is a `let mut`, or a parameter that is itself lent `@`.

Next: [Structs, enums and match →](/book/shapes/)
