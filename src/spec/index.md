+++
title = "The kursal specification"
eyebrow = "Specification"
intro = "What a conforming kursal compiler accepts, rejects and produces, and what its libraries promise. A reference, not a tutorial."
permalink = "/spec/"
draft = true
+++

This is the reference for kursal v0.1. It states the rules; the [Book](/book/) teaches them. Where the two differ, this one is right, and the [reference compiler](https://github.com/kursionlabs/kursal/tree/main/reference-compiler) is the final word: every rule below is one it enforces, and every error message quoted here is one it prints.

<!-- Outline for review. Each line becomes a page under src/spec/. -->

## Part I: The language and the compiler

1. [Source text and tokens](/spec/lexical/): ASCII source, comments, names and the `!` of a linear name, brands, literals and suffixes, escapes, f-strings, keywords.
2. Syntax: the LL(1) grammar, item by item, with what the parser accepts and a later phase rejects.
3. Names and modules: packages and manifests, `use`/`export`, paths, what is always in scope, resolution errors.
4. Types: primitives, tuples, arrays, structs, enums, raw pointers, `Never`, function and closure types, aliases, type formation, layout, `exposed`.
5. Linearity: linear types, the `!` rule, `Copy`, `Dispose`, discharge, what a pattern may drop.
6. Places and lending: `&` and `@`, `var`, the dot lend, place contracts, the checks on `f(@x, @x)`.
7. Brands and capabilities: brand parameters, `exists` and `pack`, `Tag!`, `Exclusive!`, `Split!`, the brands-last order.
8. Traits, premises and instances: coherence, termination, selection, `foreach`.
9. Expressions and evaluation order: operators and precedence, casts, literals' fit, overflow, patterns, `match`, closures.
10. Unsafe and extern: what `unsafe` covers, trusted packages, the C ABI, raw pointers.
11. The pipeline: the rule of each stage, what each stage may look at, the checker's verdict, diagnostics.
12. KURS: the core language, its checker, its serialized form.
13. The C backend: what it assumes, what it promises, the type header.
14. Conformance: what makes an implementation kursal, and how the reference and the self-hosted compiler are compared.

## Part II: The libraries

15. `core`: options, iteration, slices and text, capabilities and brands, atomics, formatting, hashing, sorting, parsing.
16. `alloc`: the heap, `Buffer!`, `Vec!`, `HashMap!`, owned boxes, arenas, running out of memory.
17. `std` and `libc`: files, streams, the environment, processes, threads, locks, time, the C runtime.
18. `toml`.
19. Library contracts: what the classes A, B and C mean, and where the trusted boundary is.
20. API reference: generated from the source by `kursal doc`.

## Not yet specified

A page is listed here until it states its rules in full.
