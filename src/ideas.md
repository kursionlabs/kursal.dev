+++
layout = "page.html"
section = "more"
title = "What each idea catches"
eyebrow = "Understand"
intro = "The compiler's actual messages, grouped by the idea that produces them, and how the ideas depend on one another."
description = "What kursal's linear types, places, brands, capabilities, encapsulation, and unsafe contracts each catch, and how they fit together."
permalink = "/ideas/"
+++

Each idea in kursal exists to rule out a specific mistake. Here is what the mistakes look like in practice. Messages are copied from the compiler, with long paths shortened. The [guide](/guide/) builds every one of them from scratch.

| You wrote | The compiler says | Idea |
| --- | --- | --- |
| A handle that is never closed | `linear value 'h' is not consumed before return` | [Linear types](/guide/linear/) |
| A handle closed twice | `value 'a' has been moved or is only partially available` | [Linear types](/guide/linear/) |
| A branch that closes it on one side only | `linear value 'h' remains live on some paths to …` | [Linear types](/guide/linear/) |
| A callee that keeps a lent value | `lent value 'h' must be restored before return` | [Places](/guide/places/) |
| The same place lent twice in one call | `'h' overlaps another place the same call lends` | [Places](/guide/places/) |
| Lending a `let`, or a parameter taken by value, with `@` | ``a is not mutable; a place lent @ must be a `var` `` | [Places](/guide/places/) |
| Lending or assigning, inside a closure, a name it captured | `a is captured, and a body cannot lend what it captures; …` | [Places](/guide/places/) |
| A stale reference after the container changed | `brand mismatch: 'b and 'a; 'b was opened at 14:5, 'a at 12:5` | [Brands](/guide/graph/) |
| A write through a read-only capability | `no instance of Mutate[Tag!['k, 'l] -> _, 'k]` | [Capabilities](/guide/readers/) |
| Closing a resource while readers are out | `value 'exclusive' has been moved or is only partially available` | [Capabilities, through linearity](/guide/resource/) |
| Taking apart a type you don't own | `the shape of std::io::File! is not exposed here` | [Encapsulation](/guide/resource/) |
| A raw operation without `unsafe` | `calling an unsafe function needs unsafe` | [Contracts](/guide/unsafe/) |

The write-through-a-reader message is the least friendly one. It means the call needs something that holds the domain's `Exclusive!`, the root of its tree of tokens, and a reader is not the root.

## How the ideas depend on each other

The ideas aren't a menu. Each one is there because the one before it leaves a gap, and several only work in combination.

**Linear types make places worth having.** Without lending, looking at a linear value means handing it in and getting it back with the answer. `&` lets a function inspect a resource and `@` lets it update one, and either way the caller still has it afterwards, so linear values stay practical.

**Linear types are what make capabilities mean something.** The right to write a memory domain, `Exclusive!`, is itself linear. Splitting it into readers consumes it, and the only way to get it back is to discharge each split's receipt with its two readers. If it were an ordinary copyable value, anyone could keep a spare and the rest of the scheme would fall apart.

**Brands make copying safe.** A `Ref` can be copied freely because it carries a brand and grants nothing. The brand ties it to a capability for the same domain. When a container hands itself back under a new brand, an old `Ref` can still exist, but the capability that could use it is gone, which is how a stale pointer becomes a compile error at the use.

**Encapsulation keeps the brand honest.** A module returns its brand sealed in `exists`, so no caller can name it in advance, and hides the struct shapes, its own and `Tag!`’s, that would let a caller forge a handle or a capability. That is how a resource module makes its guarantees hold for every caller instead of only the careful ones.

**`unsafe` is where the contract is stated.** Under every safe abstraction there is a small amount of raw memory work, marked at each site. The module states its promise once. Capabilities then check how access tokens are used, and the module's constructor is what establishes that the underlying pointer really was uniquely owned.

**KURS checks all of it again.** Every idea lowers to the same small core, where each block says what is full, empty and lent. A front-end bug that lets a bad program through shows up as a disagreement with the core checker, not as a miscompiled program.

## The test behind all of it

Each rule has to pass one test: can you look at a function and tell whether the checker will accept it? Linearity is visible in type names. A call is judged from the call site and the callee's signature, never the callee's body. A struct's shape can only be built or taken apart in its own module unless it is `exposed`.

The test is about locality, not simplicity. Whether a line is legal can depend on what the code above it moved or lent, and on which trait instances exist elsewhere in the program. It depends on another function's body only for one check: specialization must terminate, so a group of mutually recursive generic functions cannot call each other at ever larger types (the [Book](/book/checking/) has the rule). That is the line the language holds, and it is why features are cut when they would break it.
