+++
title = "Source text and tokens"
eyebrow = "Specification · Part I · 1"
intro = "How a file of source becomes tokens: its character set, comments, names, brands, literals and keywords."
permalink = "/spec/lexical/"
draft = true
+++

## Character set

Source is ASCII outside strings and comments. A letter is an ASCII letter. Whitespace is space, tab, newline, carriage return, vertical tab and form feed.

Two facts about reading source are separate. The scanner takes the longest token that matches, with a lookahead of its own (a name's `!` is not taken before `=`, below). The grammar built on the tokens is LL(1): the current token alone decides each choice (see the [grammar appendix](/book/grammar/)).

## Comments

`//` runs to the end of the line. `/* ... */` does not nest.

## Names

```ebnf
NAME  = ( letter | "_" ) { letter | digit | "_" } [ "!" ] ;
BRAND = "'" ( letter | digit | "_" ) { letter | digit | "_" } ;
```

A name may start with `_`; `_` alone is the keyword. A name followed at once by `!` is one name: the name of a linear type. Three cases keep this from clashing with the operators.

- If the `!` begins `!=`, it is not part of the name: `a!=b` is `a != b`.
- A keyword never takes the `!`: `return!x` is `return !x`.
- `!` on its own is the type `Never`, and as a prefix it is negation.

Only a type's name may end with `!`, and a type's name ends with `!` exactly when it is linear (see [Linearity](/book/linear/)). Resolution reports the spelling that exists when the other one is written.

A brand is a name after an apostrophe: `'k`, `'static`. `'static` is predefined and cannot be a brand parameter.

## Literals

```ebnf
INT       = ( digits | "0x" hexdigits | "0o" octdigits | "0b" bindigits ) [ intsuffix ] ;
intsuffix = "i8" | "i16" | "i32" | "i64" | "isize" | "u8" | "u16" | "u32" | "u64" | "usize" ;
FLOAT     = digits "." digits [ exponent ] [ fsuffix ] | digits exponent [ fsuffix ] | digits fsuffix ;
fsuffix   = "f32" | "f64" ;
BYTE      = "b'" ( char | escape ) "'" ;
STRING    = '"' { char | escape } '"' ;
FSTRING   = 'f"' { char | escape | "{{" | "}}" | "{" expr "}" } '"' ;
```

- `_` separates digits in an integer, and may follow a radix prefix (`0x_ff`). A prefix with only underscores is an error, `integer literal has no digits`, and a value past 64 bits is `integer literal out of range`, reported by the parser before any typing.
- A floating-point literal has digits on both sides of its point.
- A numeric literal ends at a word boundary: a name may not continue it. `123abc`, `0x1g`, `1u32as` and `p.0a` are errors ("a literal ends where a name may not continue it"), so a literal is never read as a number followed by a name.
- The escapes are `\n`, `\t`, `\r`, `\0`, `\\`, `\'`, `\"` and `\xHH`.
- A literal that does not fit its type is an error, not a wrap: `let x: u8 = 300;` is `literal 300 does not fit u8`, and a float that would round to infinity is an error too (`literal 1e39 does not fit f32`). A negated literal is checked with its sign, so `-128i8` is accepted. A minus belongs only to a numeric literal: a minus before a byte literal is a syntax error. Negating a float is IEEE negation, a sign flip that includes NaN, not multiplication by -1. This concerns literals only; arithmetic on integers wraps at run time (see Expressions).
- An f-string `{x}` part is evaluated when the f-string, which is a closure, is called.
- `#[` is one token and starts an attribute. Only `#[inline(never)]` and `#[inline(always)]` exist, and only before a function with a body.
- `.N` after an expression is a tuple index token, and one tuple index never follows another directly: write `(p.0).1`.

## Keywords

These words are reserved everywhere. None can name a variable, field, function, method or type.

```text
use      export   module   struct   tuple    enum     fn       extern   impl
trait    instance const    forall   where    as       exposed  unsafe   closure
exists   foreach  of       in       for      while    break    continue if
else     match    let      var      mut      return   pack     true
false    self     _        type     premise
```

`module` and `mut` are reserved and have no use (`let mut` became `var`). `package`, `Self` and the primitive type names are ordinary names, as are `Copy`, `Exposed`, `Sized` and `Never`, which are always in scope.

Operator precedence is in [Appendix A](/book/keywords/); the [Expressions](/spec/) page will restate it normatively.
