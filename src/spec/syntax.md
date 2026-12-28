+++
title = "Syntax"
eyebrow = "Specification · Part I · 2"
intro = "The shape of a kursal file: how the grammar is built, and the rules it states that a list of productions does not."
permalink = "/spec/syntax/"
draft = true
+++

The productions themselves are in the [grammar summary](/book/grammar/). This page states the rules that govern them.

## The parser

The grammar is LL(1): the current token alone decides every choice, and the parser never backtracks. Where two forms share a beginning, the grammar is left-factored and the choice is made by the token after the shared part. `(` begins unit, grouping and tuples; the token after it decides which. Parentheses only group, in expressions and in patterns: `let (x) = e;` is `let x = e;`.

A struct literal is `P.{ fields }` and a construction is `P.(args)`; `.{` and `.(` are single tokens. Because a struct literal never begins with a bare `{`, the `{` after `if x` or `match x` always opens a block. A construction is told from a call by its token, not by what `P` names.

## Items

A file is a sequence of items, each with any attributes before it. An item is a `use` or `export`, a `const`, or a declaration: `struct`, `tuple`, `enum`, `type`, `premise`, `fn`, `extern`, `impl`, `trait` or `instance`.

- **`forall`** comes before the declaration it binds. It binds type parameters and brands, then optional premises after `where`, ended by a `.`. It comes before a struct, tuple, enum, type alias, premise, function, impl, trait or instance. Before a `use`, `export` or `const` it is an error: ``` `forall` comes before a struct, tuple, enum, type alias, premise, function, impl, trait or instance ```. In an impl it comes before a method.
- **Attributes.** `#[` starts one. Today only `#[inline(never)]` and `#[inline(always)]` exist. They go before a function with a body, including a method in an impl, a trait or an instance. The rules are per name: an attribute written twice is ``the attribute `inline` is written twice``; a wrong argument is ``the attribute `inline` is written `#[inline(never)]` or `#[inline(always)]` ``; an attribute anywhere else is ``` `#[inline(never)]` goes before a function with a body ```; any other name is ``unknown attribute``.
- **A function** has a body, except a method in a trait and a function in an `extern` block, which end with `;`. A trait method is a signature, and its body belongs in each instance.
- **`self`** is a function's first parameter only, as `self`, `&self`, `@self` or `self: T`. In a trait or an instance it is written with its type.
- **`exposed`** before a struct, tuple or enum makes its shape (its fields or variants: construction, field access, patterns) visible to every module; `exposed(path)` makes it visible to that module and those below it. Without it only the declaring module sees the shape, and elsewhere it is an error, `the shape of X is not exposed here`. `exposed` also goes on impls (see [Traits](/spec/)). A type given to the C type header must be exposed, as a consequence.
- **`extern`** declares a C function, and the only ABI is `"C"`.

## Lists and commas

Every comma-separated list accepts an optional trailing comma, and only right before its closing token. That covers parameters, arguments, tuple elements, struct fields and variants, attribute arguments, positioned brands, and the parameters and premises of a `forall`. A comma anywhere else, or a second one, is a syntax error.

## Patterns and binders

A variant without a payload is matched by its name alone: `A`. Writing `A()` in a case is a syntax error. `_` is accepted wherever a value binder is: a function or closure parameter, a `for` or `foreach` binder, and a `let`. It binds nothing. Binding a linear (non-Copy) value to `_` is an error, because the value would be dropped unused; take it by name and consume it.

## Statements and blocks

A block is `{ statement* expr? }`. A bare expression last in a block is the block's value. A block-like statement (`if`, `match`, `while`, `for`, `foreach`, a block) needs no `;`, and without one right before `}` it is the tail, except `while` and `for`. A `return`, `break` or `continue` at the end of a block ends with `;`.

A `let` or `var` binds a pattern. An assignment's left side is a place, a name or `self` followed by fields and tuple indexes, and anything else on the left is a syntax error. A store through a raw pointer is written `unsafe *p = v;`.

## Lending in syntax

`&` lends a place shared and `@` lends it exclusively. Each is written in only two positions: as a call argument (`f(&x)`, `f(@x)`) or as a `match` scrutinee (`match &x`, `match @x`). A method's receiver is lent on the dot: `x.&peek()`, `x.@tick()`. `&` also lends a temporary, shared only: `&f(x)` and `&x.m()` lend the result of the call for the duration of the enclosing call. `@` of a temporary is an error. Everything else that looks like a lend is an error, with a message that names the form that is allowed. `&mut` is not syntax.

## Expressions

The binary operators and their levels are in [Appendix A](/book/keywords/). Comparisons do not chain. A tuple index cannot follow another directly (`(p.0).1`, not `p.0.1`). A `match` arm's `,` may be left out after a block-like body, or before the closing `}` unless the body is a `return`, `break` or `continue`.

## Never and divergence

The type `!` (`Never`) is admissible wherever a value is expected, including as the value of an assignment. A statement diverges exactly when its value's type is `!`; the test is on the type alone, so `let t = (1u32, return 3u32);` does not diverge, because the tuple's type is not `!`. A block with a diverging statement has type `!` whatever its tail, and the tail is still type-checked, without an expected type: in `{ return 1u32; 0 }` the `0` is rejected (`an integer literal's type is not determined; write a suffix`) while `{ return 1u32; 0u32 }` is accepted. A `while` has type `()` whatever its condition, so `fn f() -> u32 { while true { } }` is rejected.

## Type arguments

A generic path written in an expression (a function, a constructor, a trait path, or the type before a method) takes no type arguments or all of them. `_` stands for one that inference fills in: `mk[_, u8](a, b)`, `Pair[u32, _].{ a, b }`, `Duo[_, u32]::new(x, y)`. A count that is neither none nor all is an error, as in ``mk takes 2 type arguments``.

- A trait path's arguments are all of the trait's inputs, optionally followed by `->` and all of its outputs. A partial list of inputs is rejected, and a `->` appears only on the trait's own name.
- `_` is the only placeholder, for a type or a brand. `'_` is an ordinary brand name and is never inferred.
- In a type, nothing is inferred: every argument is written, and `_` is an error (``_ stands for a type argument only in an expression, where inference fills it in``).
- A local value takes no type arguments, wherever it is used: ``explicit type arguments on local values are not supported; specialize the named function before binding``.

## What the grammar accepts and a later phase rejects

Some forms parse and are rejected afterwards, with a message from the phase that rejects them. The grammar summary lists them. They are part of the language's rules, not of its syntax: a program that parses is not thereby valid.
