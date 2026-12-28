+++
layout = "page.html"
section = "more"
title = "Why kursal"
eyebrow = "Understand"
intro = "What the language rules out, what each idea contributes, and an honest account of what it costs."
description = "Why kursal exists: how few rules it takes to catch resource mistakes, what each idea catches, how they depend on one another, and what you give up."
permalink = "/why/"
+++

## The bug you already know

A handle closed twice. A buffer nobody freed. A pointer used after the callee released it. Two writers on the same structure. None of these is exotic, and code review exists largely to catch them.

C leaves the rules to comments and discipline. That works until a refactor adds an early return and the comment is no longer true. A language can do better by writing the rule into the signature, where the compiler can check every caller.

## How much checker does it take?

You can have no checker, or a large one. Large checkers can enforce a great deal, including things kursal can't. Their cost is a larger set of rules, so when the checker says no, working out why can take real effort.

kursal started from a narrower question: how much of this checking can a person do alone, by reading? A rule makes it into the language only if you can apply it by looking at a function and the signatures it calls. When a feature would make a check depend on far-away code, that is a reason to cut it.

## What each idea catches

Each idea exists to rule out a specific mistake. Here is what those mistakes look like. Every program below is built by the compiler when this site is, and the message shown is what it printed.

A handle that is never closed:

```kursal
struct Handle! { id: u64 }

fn open(id: u64) -> Handle! { Handle!.{ id } }

fn close(h: Handle!) { let { id } = h; }

fn main() {
    let h = open(1);
    let a = open(2);
    close(a);
}
```

```text
lib.kur:11:1: demo::main: linear value 'h' is not consumed before return
  11 | }
     | ^
```

The `!` on `Handle!` is what makes it linear: used exactly once, on every path that returns.

The same value lent twice in one call, once to change and once to read:

```kursal
struct Counter { n: u32 }

fn both(@a: Counter, &b: Counter) -> u32 { a.n = a.n + 1; b.n }

fn main() {
    var c = Counter.{ n: 0 };
    let r = both(@c, &c);
}
```

```text
lib.kur:7:13: demo::main: 'c' overlaps another place the same call lends
  7 |     let r = both(@c, &c);
    |             ^
```

Values that belong together, mixed up. This function returns each input once, so linearity is satisfied. The signature promises `'x` first and supplies `'y`:

```kursal
forall 'k. struct Item! { id: u32 }

forall 'x, 'y.
fn pair(a: Item!['x], b: Item!['y])
    -> (Item!['x], Item!['y]) {
    (b, a)
}
```

```text
lib.kur:5:31: brand mismatch: (Item!['y], Item!['x]) and (Item!['x], Item!['y])
  5 |     -> (Item!['x], Item!['y]) {
    |                               ^
```

The rest of the messages, grouped by the idea that produces them:

| You wrote | The compiler says | Idea |
| --- | --- | --- |
| A handle closed twice | `value 'a' has been moved or is only partially available` | [Linear types](/guide/linear/) |
| A callee that keeps a lent value | `lent value 'h' must be restored before return` | [Places](/guide/places/) |
| Lending a `let`, or a parameter taken by value, with `@` | ``h is not mutable; a place lent @ must be a `var` `` | [Places](/guide/places/) |
| A stale reference after the container changed | `brand mismatch: 'b and 'a; 'b was opened at 19:5, 'a at 15:5` | [Brands](/guide/graph/) |
| A write through a read-only capability | `no instance of Mutate[Tag!['k, 'l] -> _, 'k]` | [Capabilities](/guide/readers/) |
| Closing a resource while readers are out | `value 'exclusive' has been moved or is only partially available` | [Capabilities, through linearity](/guide/resource/) |
| Taking apart a type you don't own | `the shape of std::io::File! is not exposed here` | [Encapsulation](/guide/resource/) |
| A raw operation without `unsafe` | `calling an unsafe function needs unsafe` | [Contracts](/guide/unsafe/) |

The write-through-a-reader message is the least friendly one. It means the call needs something that holds the domain's `Exclusive!`, the root of its tree of tokens, and a reader is not the root. The [guide](/guide/) builds every one of these from scratch.

## How the ideas depend on each other

The ideas aren't a menu. Each one is there because the one before it leaves a gap, and several only work in combination.

**Linear types make places worth having.** Without lending, looking at a linear value means handing it in and getting it back with the answer. `&` lets a function inspect a resource and `@` lets it update one, and either way the caller still has it afterwards, so linear values stay practical.

**Linear types are what make capabilities mean something.** The right to write a memory domain, `Exclusive!`, is itself linear. Splitting it into readers consumes it, and the only way to get it back is to discharge each split's receipt with its two readers. If it were an ordinary copyable value, anyone could keep a spare and the rest of the scheme would fall apart.

**Brands make copying safe.** A `Ref` can be copied freely because it carries a brand and grants nothing. The brand ties it to a capability for the same domain. When a container hands itself back under a new brand, an old `Ref` can still exist, but the capability that could use it is gone, which is how a stale pointer becomes a compile error at the use.

**Encapsulation keeps the brand honest.** A module returns its brand sealed in `exists`, so no caller can name it in advance, and hides the struct shapes, its own and `Tag!`'s, that would let a caller forge a handle or a capability. That is how a resource module makes its guarantees hold for every caller instead of only the careful ones.

**`unsafe` is where the contract is stated.** Under every safe abstraction there is a small amount of raw memory work, marked at each site. The module states its promise once. Capabilities then check how access tokens are used, and the module's constructor is what establishes that the underlying pointer really was uniquely owned.

**KURS checks it again.** Every idea lowers to the same small core, where each block says what is full, empty and lent. The core checker reads each function on its own. A front-end bug that lets a bad program through shows up as a disagreement with the core checker, not as a miscompiled program.

## The test behind all of it

Each rule has to pass one test: can you look at a function and tell whether the checker will accept it? Linearity is visible in type names. A call is judged from the call site and the callee's signature, never the callee's body. A struct's shape can only be built or taken apart in its own module unless it is `exposed`.

The test is about locality, not simplicity. Whether a line is legal can depend on what the code above it moved or lent, and on which trait instances exist elsewhere in the program. It depends on another function's body only for one check: specialization must terminate, so a group of mutually recursive generic functions cannot call each other at ever larger types (the [Book](/book/checking/) has the rule). That is the line the language holds, and it is why features are cut when they would break it.

## What you get

- **Resources you can't forget or reuse.** A type ending in `!` must be used exactly once on every path. On every path that returns, forgetting to close a file, free a buffer or release a lock is a compile error, and so is closing it twice. Letting go of ownership on purpose is explicit, never silent. `exit`, `trap` and endless loops park values instead of releasing them.
- **Lending without lifetimes.** A `&` or `@` parameter lends your value for one call and must be handed back. You can inspect a resource without giving it up, and there is nothing to infer across function boundaries.
- **Sharing you can reason about.** Brands name memory and capabilities grant access. Cyclic graphs and many-readers-then-one-writer are expressible without reference counting, and a stale reference into a structure can no longer be used: the capability that grants access to it is gone.
- **Unsafe code with a stated contract.** Raw memory and C calls carry `unsafe` at the site, with the promise written beside them. A module states its promise once and hides the representation, so safe callers inherit it.
- **A core you can read.** Everything lowers to KURS, a small core where each block states its full contract, and it is checked again there before C is emitted.

## What you give up

kursal makes trades, and some are real costs.

- **Lends can't be stored.** A lend lasts one call. It can't sit in a struct, be returned, or be captured, except by a closure that is itself lent to the call. Structures whose parts point at each other go through branded references, which asks more of you than a pointer does.
- **More ceremony.** `!` in type names, `exists` to open a brand, `var` on whatever you lend exclusively, explicit capabilities. It is visible on purpose, and it is more to write.
- **Contracts aren't checked.** `unsafe` marks where a human must be sure. Nothing verifies that the promise is kept. In safe code the checker guarantees that every linear value is used exactly once on every path that returns, that a lend ends with the call or match arm it was made for, and that the signatures a library writes, including a capability required for shared mutable access, are enforced at every call; the `unsafe` layer underneath, and the C beneath that, rest on contracts the library states.
- **It's young.** Linux and macOS only, no package manager, no 1.0, and breaking changes ahead. The [repository](https://github.com/kursionlabs/kursal) tracks what is supported today.

## Who it's for

C programmers who want resource mistakes caught without learning a lifetime calculus. People curious how far a small set of ideas goes. Compiler and type-system folks, who will find a core language small enough to read.

If that sounds like you, [start with the guide](/guide/). It builds the whole language from a handle that is just a number, one idea at a time.
