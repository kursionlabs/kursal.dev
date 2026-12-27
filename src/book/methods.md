+++
title = "Methods"
eyebrow = "Book · Part 1 · Chapter 5"
intro = "An impl block attaches functions to a type. Whether a call reads the value or changes it is visible at the call site."
permalink = "/book/methods/"
+++

```kursal
use std::io::printf;

struct Counter {
    count: u32,
    step: u32,
}

impl Counter {
    const DEFAULT_STEP: u32 = 1;

    fn new() -> Counter {
        Counter.{ count: 0, step: Counter::DEFAULT_STEP }
    }

    fn with_step(step: u32) -> Counter {
        Counter.{ count: 0, step }
    }

    // `self` by value: reads a copy.
    fn get(self) -> u32 {
        self.count
    }

    // `@self`: the caller's counter is changed in place.
    fn tick(@self) {
        self.count = self.count + self.step;
    }
}

fn main() {
    var a = Counter::new();
    var b = Counter::with_step(5);
    a.@tick();
    a.@tick();
    b.@tick();
    printf(f"{a.get()} {Counter::get(b)} {Counter::DEFAULT_STEP}\n");
}
```

```text
2 5 1
```

## impl

`impl Counter { ... }` holds functions and constants belonging to `Counter`. You call a function with a path, `Counter::new()`, and a constant the same way, `Counter::DEFAULT_STEP`. Any function in the block can be called this way, including one that takes a receiver: `Counter::get(b)` is the same call as `b.get()`.

A function whose first parameter is `self` is a **method**, and can also be called with a dot, `a.get()`.

## self, &self and @self

There are three receivers, and they say different things about the call.

- `self` takes the value. The method gets its own copy, or, for a value that must be used once, it consumes it. `get` above reads a copy of the counter.
- `&self` lends the value to be read. The method may look at the caller's counter but not change it, and the caller still has it afterwards.
- `@self` lends the value exclusively. The method works on the caller's own counter, in place, and the caller still has it afterwards.

At the call site, a lending method is called with the same mark in front: `a.&peek()` for a `&self` method and `a.@tick()` for a `@self` one. The mark at the call has to equal the method's. Leave it off and the compiler stops you:

<!-- kursal-prelude
struct Counter { count: u32, step: u32 }
impl Counter {
    fn new() -> Counter { Counter.{ count: 0, step: 1 } }
    fn tick(@self) { self.count = self.count + self.step; }
    fn peek(&self) -> u32 { self.count }
}
-->
```kursal
fn main() {
    var a = Counter::new();
    a.tick();
}
```

```text
lib.kur:9:5: tick takes its receiver by @
  9 |     a.tick();
    |     ^
```

That mark is the point. When you read `a.tick()` you cannot tell whether `a` will change, so the language makes you write `a.@tick()` when it will. The call and the method's signature are all you need to judge it.

Lending with `@` requires a `var`. `a.@tick()` is accepted only because `a` is a `var`. With `let a = Counter::new();` the compiler stops at the lend:

<!-- kursal-prelude
struct Counter { count: u32, step: u32 }
impl Counter {
    fn new() -> Counter { Counter.{ count: 0, step: 1 } }
    fn tick(@self) { self.count = self.count + self.step; }
    fn peek(&self) -> u32 { self.count }
}
-->
```kursal
fn main() {
    let a = Counter::new();
    a.@tick();
}
```

```text
lib.kur:9:5: a is not mutable; a place lent @ must be a `var`
  9 |     a.@tick();
    |     ^
```

A shared `a.&peek()` works on any binding, a plain `let` included. A `let` never changes once it is bound. Neither does a receiver taken by value: inside a method that takes `self`, calling a `@self` method on it needs a `var` first. `var self = self;` makes one, as `var x = x;` does for any parameter, and then `self.@tick();` lends it.

There is no reference type. `&` and `@` appear at a call to say "lend this", and in a signature to say "this parameter is lent". Chapter 12 returns to it.

An `impl` for a named type has to be in the same package as the type, so you cannot add inherent methods to another package's type: `impl Buffer! { ... }` in your package gives `an inherent impl of Buffer! belongs in the package that declares it`. (Impls over a type parameter work differently, and chapter 7 covers them.) The primitive types get theirs from the core library, and `impl u32` gives `an inherent impl of u32 belongs in core`. To give someone else's type new behaviour, write a trait (chapter 7).

`self` can only be the first parameter. A generic type's methods are written in an `impl` with a `forall` in front, and chapter 7 shows that. A bare `impl` gives its functions only to its own module; `exposed(path) impl` gives them to that module and those below it, and `exposed impl` to every module (the [modules chapter](/book/modules/) covers it). Examples here are in one module, so they use bare blocks.

## Check by hand

For each call of a method, read the method's first parameter. `self` consumes or copies, `&self` needs `&` at the call and only reads the receiver, and `@self` needs `@` at the call and changes the receiver in place.

Next: [Linear types →](/book/linear/)
