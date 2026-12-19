+++
layout = "page.html"
section = "book"
title = "for and f-strings"
eyebrow = "Book · Part 1 · Chapter 10"
intro = "Two pieces of syntax that are really calls to a trait: for calls Iterate, and an f-string calls Format."
permalink = "/book/iteration/"
+++

## for

```kursal
use std::io::stdout;
use std::iter::{Iterate, fold_by_next, range};
use std::option::Option;

// Counts down from `n` to 1.
struct Countdown { n: u32 }

instance Iterate[Countdown -> u32] {
    fn next(@it: Countdown) -> Option[u32] {
        if it.n == 0 {
            Option::None
        } else {
            let v = it.n;
            it = Countdown.{ n: v - 1 };
            Option::Some.(v)
        }
    }

    forall Acc, Env where Copy[Env].
    fn fold(it: Countdown, acc: Acc, f: closure[Env](Acc, u32) -> Acc) -> (Countdown, Acc) {
        fold_by_next(it, acc, f)
    }
}

fn main() {
    let mut c = Countdown.{ n: 3 };
    for x in @c {
        f"{x}...".write(stdout()).dispose().ignore();
    }
    f"liftoff\n".write(stdout()).dispose().ignore();
    let mut total = 0usize;
    let mut r = range(1, 5);
    for i in @r {
        total = total + i;
    }
    f"sum 1..5 = {total}\n".write(stdout()).dispose().ignore();
}
```

```text
3...2...1...liftoff
sum 1..5 = 10
```

`for x in @it { body }` calls `next` on the iterator again and again, and runs the body for each `Some(x)`, until it gets `None`. It is a `while` loop around a `match` on what `next` returns, written once. The standard library's `Iterate` trait is how it knows what to call: an instance `Iterate[I -> T]` says that iterating an `I` produces items of type `T`, the determined parameter from chapter 7. An instance writes two methods: `next`, and `fold`, which runs a closure over every item. An iterator with no loop of its own hands `fold` to `fold_by_next`, as above, and the standard iterators bring their own loops. `range(1, 5)` is an iterator over `usize` that stops before its end.

The `@` matters. A `for` **lends** its iterator exclusively, because `next` takes it by `@`. The iterator has to be a place you can lend that way, a `let mut`, and when the loop ends it still holds the exhausted iterator. Leave the `@` off and the compiler tells you:

```text
lib.kur:4:5: a for loop lends its iterator: `for x in @it`
  4 |     for i in range(1, 5) {
    |     ^
```

The binder is a single name, with no patterns, and the body has type `()`. The binder is not mutable: to change it or lend it `@` in the body, write `let mut i = i;` first. Leave early with `break`, start the next pass with `continue`, or leave the function with `return`. You only need to import `Iterate` to write an instance of it, and the `for` itself needs no import.

The `@it: Countdown` parameter in `next` is a **lent** parameter: the function may change `it` and the caller gets the change back. Part 2 covers lending in full.

## f-strings

An f-string splices values into text:

```kursal
use std::io::stdout;
use std::buffer::Buffer!;
use std::fmt::{Format, Write};

struct Point { x: i32, y: i32 }

// `{p}` in an f-string calls this instance, for any writer W and any
// context C. `p` is lent shared, and the writer is handed back.
forall W, C where Write[W].
instance Format[Point, W, C] {
    fn format(&cx: C, &p: Point, out: W) -> W {
        let { x, y } = p;
        f"({x}, {y})".write(out)
    }
}

fn main() {
    let p = Point.{ x: 3, y: -4 };
    let name = Buffer!::new().put("Ada");   // a linear, owned string
    let line = f"{&name} is at {p}; braces: {{}}\n";
    name.dispose();
    stdout().put(line).dispose().ignore();
}
```

```text
Ada is at (3, -4); braces: {}
```

- An f-string produces a `Buffer!`, an owned byte buffer. It is linear, so it has to be used: print it, pass it on, or `.dispose()` it.
- Each `{expr}` calls `Format` for the type of the expression, and the expression can be any expression, a call included. `{{` and `}}` are literal braces. There are no width or precision specifiers.
- A placeholder of type `Str['static]` (a string literal) is written directly as text, without `Format`. The library gives `Format` instances for all the integers, `f32`, `f64`, `bool`, `std::io::Error`, and `Buffer!` (written `{&b}`). A branded `Str['k]` formats only inside `f"...".write(&cx, out)`, where `cx` can read it.
- A linear value has to be written `{&name}`, which lends it to the formatter and leaves it for you to consume afterwards. A plain `&` is a shared lend, so it works on any binding. Splicing it in without the `&` would use it up, and the compiler rejects that: `{name} in an f-string drops a linear value; lend it with {&name}`. A linear value that is not a variable or a field, such as a call's result, gets `a value in an f-string is formatted and dropped, and this one is linear; bind it to a let and lend that`.
- `f"...".write(out)` writes into any `Write` instead of making a new buffer. That is how a `Format` instance for your own type writes its text into whichever writer it is given, as above. A form `f"...".write(&cx, out)` also lends the capability `cx` shared for the duration of the f-string, so a placeholder can read branded bytes. `cx` is lent to each placeholder's `format` call, so a placeholder may use `cx` but not consume it.

If a type has no `Format` instance you get the error you would expect:

```text
lib.kur:5:8: no instance of Format[Point, Output!, ()]
  5 |     f"{p}\n".write(stdout()).dispose().ignore();
    |        ^
```

## Check by hand

For a `for`, the type after `in @` is a `let mut` with an `Iterate` instance. For each `{x}` in an f-string, the type of `x` has a `Format` instance, or it is linear and written `{&x}`.

Next: [Modules, packages and encapsulation →](/book/modules/)
