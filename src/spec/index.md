+++
title = "The kursal specification"
eyebrow = "Specification"
intro = "What a conforming kursal compiler accepts, rejects and produces, and what its libraries promise. A reference, not a tutorial."
permalink = "/spec/"
draft = true
+++

This is the reference for kursal v0.1. It states the rules; the [Book](/book/) teaches them. For now the standard is the [reference compiler](https://github.com/kursionlabs/kursal/tree/main/reference-compiler): where this text and the compiler disagree, the compiler is right and the text has a bug. Every rule below is one the [reference compiler](https://github.com/kursionlabs/kursal/tree/main/reference-compiler) enforces. Quoted error messages are illustrative: the wording changes between releases, and the rule is what counts.

<!-- Outline for review. Each line becomes a page under src/spec/. -->

## Part I: The language and the compiler

1. [Source text and tokens](/spec/lexical/): ASCII source, comments, names and the `!` of a linear name, brands, literals and their fit, escapes, f-strings, keywords.
2. Syntax: the LL(1) grammar, item by item, with what the parser accepts and a later phase rejects; attributes.
3. Packages: manifests, package roots, `[package.heap]`, the runtime, `link_flags` and `c_sources`, trusted dependencies, the program entry (`fn main`).
4. Names and modules: `use`/`export`, paths, what is always in scope, resolution errors.
5. Types: primitives, tuples, arrays, structs, enums, raw pointers, `Never`, function and closure types, aliases, type formation, layout, `exposed`.
6. Linearity: linear types, the `!` rule, `Copy`, `Dispose`, discharge, what a pattern may drop.
7. Places and lending: `&` and `@`, `var`, the dot lend, place contracts, the checks on `f(@x, @x)`.
8. Closures: lent closures, f-strings as lent closures, why a lent closure cannot be called once.
9. Brands and capabilities: brand parameters, `exists` and `pack`, `Tag!`, `Exclusive!`, `Split!`, the brands-last order.
10. Traits, premises and instances: coherence, termination, selection, impl exposure (`exposed`, `exposed(scope)`, bare impls), `foreach`.
11. Expressions and evaluation order: operators and precedence, casts, integer arithmetic (it wraps; the `checked_` and `overflowing_` forms), patterns, `match`.
12. Unsafe and extern: what `unsafe` covers, what unsafe code must uphold, the C ABI, raw pointers; trust is in Packages.
13. Conformance: what makes an implementation kursal, and how the reference and the self-hosted compiler are compared.

The next three pages describe the reference implementation, apart from what any conforming compiler must do.

14. The pipeline: the rule of each stage, what each stage may look at, diagnostics.
15. KURS: the core language, its checker, its serialized form.
16. The C backend: what it assumes, what it promises, the type header.

## Part II: The libraries

17. `core`: options, iteration, slices and text, capabilities and brands, atomics, formatting, hashing, sorting, parsing.
18. `alloc`: the heap, `Buffer!`, `Vec!`, `HashMap!`, owned boxes, arenas, running out of memory.
19. `std` and `libc`: files, streams, the environment, processes, threads, locks, time, the C runtime.
20. `toml`.
21. Library contracts: what the classes A, B and C mean, and where the trusted boundary is.
22. API reference: generated from the source by `kursal doc`.

## Not yet specified

A page is listed here until it states its rules in full.
