+++
title = "Unsafe and raw pointers"
eyebrow = "Book · Part 2 · Chapter 15"
intro = "unsafe marks one operation at a time, and each one carries an obligation you state yourself."
permalink = "/book/unsafe/"
+++

Everything so far has been checked. A library like the arena in chapter 14 sits on top of memory the checker cannot reason about, and that memory has to be reached somehow. `unsafe` is how. It does not turn checking off. Linearity, places and brands are still checked inside it. It marks the specific operations whose correctness the compiler cannot see.

## One operation at a time

Only a trusted package may use `unsafe` at all: the toolchain's packages, the package a build is given, and dependencies a trusted manifest trusts with `trusted = true`. In any other package the first `unsafe` is an error naming the manifest that would trust it (the modules chapter's Trust section has the rules, and `kursal trust` shows them for a build).

There are no unsafe blocks. `unsafe` prefixes a single operation:

```kursal
use std::io::printf;
use std::mem::alloca;

exposed struct Counter {
    n: u32,
}

fn tick(@c: Counter) -> u32 {
    c.n = c.n + 1;
    c.n
}

// Caller: `p` points at a live, initialized u32 that nothing else is
// using for the duration of the call.
unsafe fn double_at(p: *u32) {
    let v = unsafe *p;          // a read through a pointer is one unsafe operation
    unsafe *p = v * 2;          // so is a write
}

fn main() {
    // Room for a u32 in this function's frame; its contents start undefined.
    let p = unsafe alloca[u32]();
    unsafe *p = 21;
    unsafe double_at(p);        // calling an unsafe fn is an unsafe operation
    let x = unsafe *p;

    // A pointer's target can be lent to a place parameter.
    let c = unsafe alloca[Counter]();
    unsafe *c = Counter.{ n: 0 };
    let t = tick(unsafe @*c);
    let addr = unsafe (p as usize);   // a pointer cast is unsafe too
    let nonzero = addr != 0;
    printf(f"{x} {t} {nonzero}\n");
}
```

```text
42 1 true
```

`*T` is a raw pointer. `*p` reads through it and `*p = v` writes through it, and each is an unsafe operation. These are unsafe operations:

- calling an `unsafe fn` or an `extern` function (chapter 16)
- reading or writing through `*T`
- `alloca`, which makes room in the current function's frame
- a cast to or from a pointer (except `NonNull` to `*T`), or any cast that reinterprets bits
- `unsafe static_brand()`
- atomic operations, volatile accesses and fences
- lending a pointer's target, `f(unsafe &*p)`

A safe function may contain unsafe operations. Nothing in its signature says so, and that is the point of wrapping them once, as in chapter 14. Leave `unsafe` off an operation that needs it and the compiler stops you, naming the operation: calling an `unsafe fn` plainly gives `calling an unsafe function needs unsafe`, a bare `*p` gives `reading through a raw pointer needs unsafe`, and a bare `alloca[u32]()` gives `calling alloca needs unsafe`. This holds inside an `unsafe fn` too: its body is not an unsafe context, and every unsafe operation in it carries its own `unsafe`, so `let v = *p;` there is rejected with the same `reading through a raw pointer needs unsafe`. `unsafe fn` only says that callers take on an obligation. A store has no bare form: `*p = v;` gives ``a store through a raw pointer is written `unsafe *p = v;` ``.

A pointer's target can be lent to a place parameter, as `tick(unsafe &*c)` does, or to a `&self` method through the path form `Counter::tick(unsafe &*c)`. The dotted form, `(unsafe &*c).tick()`, is rejected:

```text
lib.kur:17:14: a lend in parentheses is no receiver: a local's or a field's is lent as `&x.m()`, and a raw pointer's target as an argument, `T::m(unsafe &*p)`
  17 |     let t = (unsafe &*c).tick();
     |              ^
```

Use the path form.

## unsafe fn

`unsafe fn` says "the caller has an obligation", and calling it is itself an unsafe operation. The compiler checks that each call is marked. It does not check the obligation. Write it as a comment beside the function, the way std does with a `// Caller:` line, so the reader of the call site knows what they are promising.

An `unsafe fn` is a value too. Naming one is safe and calling it is not:

```kursal
use std::io::printf;

unsafe fn halve(x: u32) -> u32 {
    x / 2
}

// A value of an unsafe fn type; calling it is an unsafe operation.
fn apply(f: unsafe fn(u32) -> u32, x: u32) -> u32 {
    unsafe f(x)
}

fn main() {
    let a = apply(halve, 10);
    printf(f"{a}\n");
}
```

```text
5
```

`fn(..)` and `unsafe fn(..)` are different types, and neither converts into the other. Passing `halve` where a safe `fn(u32) -> u32` is expected is rejected:

```text
lib.kur:13:13: type mismatch: unsafe fn(u32) -> u32 and fn(u32) -> u32
  13 |     let a = apply(halve, 10);
     |             ^
```

and so is passing a safe function where an `unsafe fn` type is expected.

## unsafe trait and unsafe instance

A trait can be written `unsafe trait` when unsafe code relies on what its instances do (the standard library's `MemorySource` and `Park` are two). An instance of an unsafe trait has to be written `unsafe instance`, which takes on the trait's obligations the way calling an `unsafe fn` takes on the function's. The compiler rejects an instance of an unsafe trait written without `unsafe`, and an `unsafe instance` of a safe trait. Under a safe trait unsafe code stays sound whatever an instance does.

## Sizes, zero-size types and NonNull

```kursal
use std::io::printf;
use std::mem::{alloca, sizeof};
use std::ptr::NonNull;
use std::option::Option;
use std::cap::Brand;

exposed struct Marker {}

forall 'k.
exposed struct Tagged {
    value: u32,
    marker: Brand['k],
    unit: (),
    nothing: Marker,
}

fn main() {
    // Zero-size types take no bytes, and neither do they in a struct.
    let a = sizeof[()]();
    let b = sizeof[Marker]();
    let c = sizeof[Tagged['static]]();
    // NonNull is never null, so Option of one needs no extra word.
    let d = sizeof[*u64]();
    let e = sizeof[Option[NonNull[u64]]]();

    let p = unsafe alloca[u64]();
    unsafe *p = 9;
    let n = match NonNull::new(p) {      // checked: None for a null pointer
        Some(nn) => {
            let raw = nn.as_ptr();       // back to *T is safe
            unsafe *raw
        },
        None => 0,
    };
    printf(f"{a} {b} {c} {d} {e} {n}\n");
}
```

```text
0 0 4 8 8 9
```

`()`, an empty struct and a `Brand` take no bytes, and `Tagged['static]` is the size of its one `u32`. A `NonNull[T]` is a pointer that is never null, so `Option[NonNull[u64]]` is one pointer wide.

A two-variant enum like this is stored as its `NonNull` payload alone, with null standing for the other variant. So one whose payload points back to itself is rejected, and you hold the pointer in a struct instead:

```kursal
use std::ptr::NonNull;

enum Link {
    End,
    Next(NonNull[Link]),
}

fn main() {}
```

```text
lib.kur:3:6: type demo::Link: an enum in the niche layout is its NonNull payload, so this one is a pointer to itself; hold the pointer in a struct
  3 | enum Link {
    |      ^
```

A raw read, write or `alloca` at a zero-size type is rejected, because there are no bytes to read. In generic code, a raw access at a type parameter needs the premise `Sized[T]`:

```kursal
forall T.
unsafe fn put(p: *T, v: T) {
    unsafe *p = v;
}
```

```text
lib.kur:3:5: a raw read, write or alloca at T needs Sized[T]
  3 |     unsafe *p = v;
    |     ^
```

## Casts

`as` between numbers is always safe and never needs `unsafe` (chapter 2). The other casts, which reinterpret bits, need it:

- a pointer to or from a pointer or an integer, or a pointer to a `NonNull` (a `NonNull` back to `*T`, `n as *T`, needs no `unsafe`)
- an *integer* to a plain struct of the same size: `unsafe (5u64 as Pair)` for a `Pair` of two `u32` fields compiles and gives a `Pair` whose first field is 5.

A pointer does not cast straight to a struct. The compiler says an unsafe cast converts a pointer only to or from a pointer or an integer.

What no cast can do is produce or take apart a package, a brand witness, a function value, a transform, a value of a type parameter or `Never`, nor a value whose layout holds an enum or `NonNull`. So casts cannot conjure a brand witness:

```kursal
use std::cap::Brand;

forall 'k.
exposed struct Key {
    marker: Brand['k],
}

forall 'k.
fn forge(n: u8) -> Key['k] {
    unsafe (n as Key['k])
}
```

```text
lib.kur:10:13: an unsafe cast cannot produce or take apart a package, a brand witness, a function value, a transform, a value of a type parameter or Never
  10 |     unsafe (n as Key['k])
     |             ^
```

Everything else about a cast is up to you: it reinterprets bytes, and you promise that the result is a valid value of the new type.

## Atomics, fences and volatile

Atomic operations are methods on `*T`, each one an unsafe operation. (For shared counters, [`AtomicRef`](/book/concurrency/) does the same without `unsafe`.) The ordering is written as a literal `Ordering::` variant. It cannot be passed in a variable:

```kursal
use std::io::printf;
use std::mem::alloca;
use std::atomic::{Ordering, fence};

fn main() {
    let w = unsafe alloca[u32]();
    unsafe *w = 0;
    // Atomic operations are methods of *T; each is one unsafe operation,
    // and its ordering is written out as a literal variant.
    let before = unsafe w.fetch_add(5u32, Ordering::Relaxed);
    let (seen, won) = unsafe w.compare_exchange(5u32, 7u32, Ordering::AcqRel, Ordering::Acquire);
    let set = unsafe w.atomic_store(8u32, Ordering::Release);
    unsafe fence(Ordering::SeqCst);
    let now = unsafe w.atomic_load(Ordering::Acquire);
    // Volatile access: never removed or merged by the C compiler.
    let stored = unsafe w.store_volatile(9u32);
    let v = unsafe w.load_volatile();
    printf(f"{before} {seen} {won} {now} {v}\n");
}
```

```text
0 5 true 8 9
```

This program runs on one thread on purpose, to show the operations. The repository's [`examples/atomics`](https://github.com/kursionlabs/kursal/tree/main/examples/atomics) is the two-thread program, with its reasoning. An ordering has to fit the operation: a load rejects `Release`, with `atomic load does not support ordering release`. Volatile is for memory the C compiler must not remove or merge accesses to, and not a way to share data between threads.

## A value in the frame, without `alloca`

When all you want is a value that lives for one call, `alloca` plus a raw reference is more than you need. `FrameAllocator::with` puts the value in its own stack frame and lends your closure the root `@` and a `Ref` to it. When the closure returns, it moves the value out and ends the root. The caller mints the brand, and the value may be linear. It needs no allocator and no `unsafe`:

```kursal
use std::cap::Tag!;
use std::fmt::Write;
use std::frame::FrameAllocator;
use std::io::printf;

fn main() {
    let exists 'k. (brand, owner) = Tag!::fresh();
    let (total, steps) = FrameAllocator::with(0u32, brand, owner, @|@tag, at| -> u32 {
        var n = 1u32;
        while n <= 10u32 {
            at.set(@tag, at.copy(&tag) + n);
            n = n + 1u32;
        }
        n - 1u32
    });
    printf(f"{total} {steps}\n");
}
```

```text
55 10
```

`total` is the value taken back out of the frame, and `steps` is what the closure returned.

## Memory has types

Memory is typed, as in C. An access through a `*T` has to address an object of type `T`, or a field of exactly that type inside one. You do not read a `u64` through an `*f64`. The C backend relies on it, because it compiles with C's type-based alias analysis, so a mismatched access can read a stale value or lose a write. Heap memory follows the same rule: once part of a block holds a `T`, it is accessed as a `T`, or as bytes, until the block is freed.

Bytes are the exception. A `*u8` or `*i8` may read or write any byte of any live object, as a C character type may, and with these obligations:

- Bytes written into an object have to form a valid value of its type before it is next read as that type. For a type that is not `Copy`, they have to do so before its storage is freed.
- Reading the bytes of an object that holds a linear value moves the value out. Those bytes must be written exactly once into a vacant object of the same type, since copying them twice duplicates the value and dropping them loses it.

No new check enforces this. It is part of what you promise at an `unsafe` operation, and the [contract](#the-contract) below lists the rest.

Two smaller things belong here. `unsafe p.offset(n)` is C's `p + n`, and the result has to stay inside the block or one past its end. And `f64::sqrt` and `f32::sqrt` are correctly rounded and need no `extern`.

## The contract

The standard library writes down what each unsafe operation promises in [`lib/std/CONTRACTS.md`](https://github.com/kursionlabs/kursal/blob/main/lib/std/CONTRACTS.md). In short:

- A pointer you read or write is not null, is aligned for its type, and points into a live allocation big enough for it, which no live `Ref`, `Slice` or capability covers in a way the access would break. A read also needs an initialized value of that type there. A write never targets a string constant's bytes.
- Nothing frees memory that another owner still holds. No capability (an `Exclusive!`) is minted, and no `Ref` built, over memory something else owns.
- `f(unsafe &*p)` also needs exclusivity: from the call until it returns, nothing reaches that memory except through the lent place. That means no other pointer, no `Ref`, no capability and no thread.
- A value holding a brand witness is read only from memory that a value of that type was moved into and not since moved out of.
- A `NonNull` is never null.
- An extern function returns normally: no `longjmp`, and no exception unwinding through kursal frames. This is stated and not checked.

## What this does and does not give you

kursal gives you tools, namely linearity, places, brands and capabilities, for building abstractions that are safe to use. The checker holds safe code to the rules in this book. Unsafe code carries obligations that are stated and not checked, and a mistake in one is not caught by anything. The Lean proof mentioned in the [guide](/guide/kurs/) covers a restricted, single-threaded, value-only core, with no place parameters, no atomics, no volatile, no `NonNull` and no extern callbacks. So lending a pointer's target, `f(unsafe &*p)`, is outside it, and so are every cast except a pointer to a pointer, `usize` or `isize`, and everything in the atomics section. The compilers and the checker are not proven either.

The discipline is to put each obligation in one place: next to the `unsafe` operation, in a comment a reviewer can hold the code to. Then wrap it, so that safe callers cannot get it wrong.

## Check by hand

Each `unsafe` site has its obligation written beside it. Each `unsafe fn` has a `Caller:` comment. Each atomic ordering pairs up, with `Release` on the writing side and `Acquire` on the reading side.

Next: [Calling C with extern →](/book/extern/)
