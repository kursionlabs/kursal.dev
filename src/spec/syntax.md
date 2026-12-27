+++
title = "Syntax"
eyebrow = "Specification · Part I · 2"
intro = "The shape of a kursal file: how the grammar is built, and the rules it states that a list of productions does not."
permalink = "/spec/syntax/"
draft = true
+++

The productions themselves are in the [grammar summary](/book/grammar/). This page states the rules that govern them.

## The parser

The grammar is LL(1): the current token alone decides every choice, and the parser never backtracks. Where two forms share a beginning, the grammar is left-factored and the choice is made by the token after the shared part. `(` begins unit, grouping and tuples; the token after it decides which.

`.{` and `.(` are single tokens that start a struct literal or a construction. They are what keep `if x { ... }` and `match x { ... }` unambiguous, since a block never follows a name directly with a dot.

## Items

A file is a sequence of items, each with any attributes before it. An item is a `use` or `export`, a `const`, or a declaration: `struct`, `tuple`, `enum`, `type`, `premise`, `fn`, `extern`, `impl`, `trait` or `instance`.

- **`forall`** comes before the declaration it binds. It binds type parameters and brands, then optional premises after `where`, ended by a `.`. It comes before a struct, tuple, enum, type alias, premise, function, impl, trait or instance, not before a `use` or a `const`. In an impl it comes before a method.
- **Attributes.** `#[` starts one. Only `#[inline(never)]` and `#[inline(always)]` exist, only before a function with a body, and at most one of them. Any other name is `unknown attribute`.
- **A function** has a body, except a method in a trait and a function in an `extern` block, which end with `;`. A trait method is a signature, and its body belongs in each instance.
- **`self`** is a function's first parameter only, as `self`, `&self`, `@self` or `self: T`. In a trait or an instance it is written with its type.
- **`exposed`** before an aggregate makes its layout visible to C (see Types).
- **`extern`** declares a C function, and the only ABI is `"C"`.

## Statements and blocks

A block is `{ statement* expr? }`. A bare expression last in a block is the block's value. A block-like statement (`if`, `match`, `while`, `for`, `foreach`, a block) needs no `;`, and without one right before `}` it is the tail, except `while` and `for`. A `return`, `break` or `continue` at the end of a block ends with `;`.

A `let` or `var` binds a pattern. An assignment's left side is a place, a name or `self` followed by fields and tuple indexes, and anything else on the left is a syntax error. A store through a raw pointer is written `unsafe *p = v;`.

## Lending in syntax

`&` lends a place shared and `@` lends it exclusively. Each is written in only two positions: as a call argument (`f(&x)`, `f(@x)`) or as a `match` scrutinee (`match &x`, `match @x`). A method's receiver is lent on the dot: `x.&peek()`, `x.@tick()`. Everything else that looks like a lend is an error, with a message that names the form that is allowed. `&mut` is not syntax.

## Expressions

The binary operators and their levels are in [Appendix A](/book/keywords/). Comparisons do not chain. A tuple index cannot follow another directly (`(p.0).1`, not `p.0.1`). A `match` arm's `,` may be left out after a block-like body, or before the closing `}` unless the body is a `return`, `break` or `continue`.

## What the grammar accepts and a later phase rejects

Some forms parse and are rejected afterwards, with a message from the phase that rejects them. The grammar summary lists them. They are part of the language's rules, not of its syntax: a program that parses is not thereby valid.
