+++
title = "Source text and tokens"
eyebrow = "Specification · Part I · 1"
intro = "How a file of source becomes tokens: its character set, comments, names, brands, literals and keywords."
permalink = "/spec/lexical/"
draft = true
+++

## Character set

Source is ASCII outside strings and comments. A letter is an ASCII letter. A kursal source file is read one token at a time with no further lookahead than the token itself, so the grammar that sits on top of these tokens is LL(1) (see the [grammar appendix](/book/grammar/)).

## Comments

`//` runs to the end of the line. `/* ... */` does not nest.

## Names

```ebnf
NAME  = letter { letter | digit | "_" } [ "!" ] ;
BRAND = "'" ( letter | digit | "_" ) { letter | digit | "_" } ;
```

A name followed at once by `!` is one name: the name of a linear type. Three cases keep this from clashing with the operators.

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

- `_` separates digits in an integer.
- A floating-point literal has digits on both sides of its point.
- The escapes are `\n`, `\t`, `\r`, `\0`, `\\`, `\'`, `\"` and `\xHH`.
- A literal that does not fit its type is an error, not a wrap.
- An f-string `{x}` part is evaluated when the f-string, which is a closure, is called.
- `#[` is one token and starts an attribute. Only `#[inline(never)]` and `#[inline(always)]` exist, and only before a function with a body.
- `.N` after an expression is a tuple index token, and one tuple index never follows another directly: write `(p.0).1`.

## Keywords

These words are reserved everywhere. None can name a variable, field, function, method or type.

```text
use      export   module   struct   tuple    enum     fn       extern   impl
trait    instance const    forall   where    as       exposed  unsafe   closure
exists   foreach  of       in       for      while    break    continue if
else     match    let      var      return   pack     true     false    self
_        type     premise
```

`module` is reserved and has no use. `package`, `Self` and the primitive type names are ordinary names, as are `Copy`, `Exposed`, `Sized` and `Never`, which are always in scope.

Operator precedence is in [Appendix A](/book/keywords/); the [Expressions](/spec/) page will restate it normatively.
